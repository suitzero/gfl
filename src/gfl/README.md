# src/gfl/

**Ownership**: WS-A (gfl-compiler)

This module contains the core GFL (Geometric Function Language) compiler, including the S-expression parser, AST types, GFL→GLSL compiler, and the programmatic cost model. It implements the foundational language and compilation steps necessary to translate budget-aware programmatic abstractions into executable SDF fragment shaders (steps 2, 3, 4, 6, 7, 10).

## Schema and validation

`schema.ts` is the single definition of the language: nodes, parameters, types, defaults and limits. To add a node or a parameter, start there; the parser, the compiler defaults, `makeNode` and the VLM prompt (`grammarSummary()`) follow it.

`parseGFL` rejects anything the schema does not know (`:r`, `sphree`, `noise`), wrong types, out-of-range values and wrong child counts. Each problem is a `ParseError` with a line and column. ASTs that do not come from source text go through `validateAST`, which reports the path of the bad node instead; `compileToGLSL` and `deserializeGFL` call it.

`light` and `material :roughness` are accepted but marked `inert`: they do not affect the render yet, so the prompt does not mention them.

`formatGFL(ast)` prints an AST back to source.

## Reference interpreter

`interpreter.ts` evaluates the distance field on the CPU and defines what a program means. `cpuRender.ts` raymarches it into color, depth, normal and material buffers. `differential.gltest.ts` checks that the GLSL compiler agrees with it, within the `TOLERANCE` in `browserGL.ts` (at most 1% of pixels off by more than 8/255, mean difference at most 0.5/255).

Changing how a node behaves means changing both `interpreter.ts` and `compiler.ts`. After an intended change to the look, regenerate the reference images with `UPDATE_GOLDEN=1 npm test`.

## Compiler API

The GFL compiler provides a function to compile the parsed GFL AST to a complete fragment shader written in GLSL (WebGL 2.0 / GLSL ES 3.00).

```typescript
import { compileToGLSL } from './compiler';
import { parseGFL } from './parser';

const ast = parseGFL(`(sphere :radius 5.0)`);
const glslSource = compileToGLSL(ast);
```

### AST to GLSL Mapping

The `compileToGLSL(ast: ASTNode): string` function maps AST nodes to SDF functions within a generated `map(vec3 p)` function.
`map` returns a `vec2`: the distance and the material number (an index into `palette.ts`). The generated shader includes boilerplate, standard SDF functions, Normal estimation, and basic lighting in `main()`.

- **Primitives**: `sphere`, `box`, `plane` translate to `sdSphere`, `sdBox`, `sdPlane`.
- **Transforms**: `translate`, `rotate`, `scale` adjust the input point `p` and apply the operation before querying child nodes.
- **CSG**: `union`, `subtract`, `intersect`, `smooth-union` map to `opUnion`, `opSubtract`, `opIntersect`, `opSmoothUnion`. Note that for `subtract`, child[1..n] are subtracted from child[0].
- **Scene Params**: The root `scene` node searches its children for a `camera` node to set the viewpoint.

The generator guarantees deterministic output for the same AST input.