# src/gfl/

**Ownership**: WS-A (gfl-compiler)

This module contains the core GFL (Geometric Function Language) compiler, including the S-expression parser, AST types, GFL→GLSL compiler, and the programmatic cost model. It implements the foundational language and compilation steps necessary to translate budget-aware programmatic abstractions into executable SDF fragment shaders (steps 2, 3, 4, 6, 7, 10).

## Schema and validation

`schema.ts` is the single definition of the language: nodes, parameters, types, defaults and limits. To add a node or a parameter, start there; the parser, the compiler defaults, `makeNode` and the VLM prompt (`grammarSummary()`) follow it.

`parseGFL` rejects anything the schema does not know (`:r`, `sphree`, `noise`), wrong types, out-of-range values and wrong child counts. Each problem is a `ParseError` with a line and column. ASTs that do not come from source text go through `validateAST`, which reports the path of the bad node instead; `compileToGLSL` and `deserializeGFL` call it.

`light` and `material :roughness` are accepted but marked `inert`: they do not affect the render yet, so the prompt does not mention them.

`formatGFL(ast)` prints an AST back to source.

## Expressions, time and functions

```lisp
(define turn (* 0.5 time))
(define (blade angle color)
  (rotate :axis [0 0 1] :angle angle
    (translate :offset [0.9 0 0] (material :color color (box :size [0.8 0.2 0.05])))))
(let ((third (/ tau 3)))
  (union (blade turn "red") (blade (+ turn third) "yellow")))
```

- Operators are listed in `expr.ts`: `+ - * / mod min max sin cos tan abs sqrt floor`. Constants are `pi` and `tau`; `time` is in seconds.
- `define` names a value or a function at the top level, before the scene. `let` names values locally. Values can be numbers, vectors, colors or nodes. Scope is lexical and recursion is an error.
- The parser expands all of this. An AST contains only schema nodes, and the only expressions left in it depend on `time`. Expansion is bounded by `LIMITS` in `parser.ts`.
- Constant values are range-checked by the parser. Values that depend on `time` cannot be, so both backends clamp them into the parameter's range (`resolveParam`).

## Random programs

`generate.ts` draws programs from the schema: each parameter's `sample` range says which values to use. A new parameter needs one, unless it is a color or a direction. `makeRng(seed, index)` makes every program reproducible on its own.

## Camera

`camera :position` is the eye, and the camera always looks at the origin. `:fov` is the vertical field of view in degrees, from the top of the picture to the bottom. `camera.ts` holds the one focal length formula that the CPU renderer, the GLSL shader, `camera :fill`, `fill` and the compactor share. Without a camera, the eye is at [0 0 2.5] with a 45 degree view.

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