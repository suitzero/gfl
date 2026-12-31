/**
 * Day 39: GFL tensor programs on the GPU.
 *
 * A tensor field is a fragment shader whose pixels are array elements (src/tensor/lang.ts), so a
 * program compiles to one render pass per tensor: the tensor's elements, flattened, are the texels
 * of a float texture (R32F), and every array it reads is a texture it samples with texelFetch.
 * Reductions become loops with fixed bounds, in the same order as the interpreter's, so sums add up
 * in the same order; only the GPU's exp, log, tanh, pow and sqrt round differently, which the judge
 * allows for with its tolerance.
 *
 * The interpreter stops on a read outside an array; a shader cannot, so it reads 0 there instead.
 * Programs are checked by the interpreter (or the judge) before they are run on the GPU.
 */
import { compile, sizeOf, type Compiled } from './run';
import type { Expr, TensorProgram } from './lang';

/** Texture width for an array of n elements: rows of at most 4096 texels. */
const MAX_WIDTH = 4096;
export const layout = (n: number): { width: number; height: number } => {
  const width = Math.max(1, Math.min(n, MAX_WIDTH));
  return { width, height: Math.max(1, Math.ceil(n / width)) };
};

export interface GLPass {
  /** The tensor this pass writes. */
  name: string;
  size: number;
  width: number;
  height: number;
  /** Arrays it reads, in the order of its samplers (u0, u1, ...). */
  reads: string[];
  fragment: string;
}

export interface GLProgram {
  inputs: { name: string; size: number; width: number; height: number }[];
  passes: GLPass[];
  outputs: string[];
  shapes: Record<string, number[]>;
}

const glNum = (v: number): string => {
  if (v === Infinity) return 'INF';
  if (v === -Infinity) return '(-INF)';
  if (Number.isNaN(v)) return '(0.0 / 0.0)';
  const f = Math.fround(v);
  // enough digits to give back the same float32
  const s = Number.isInteger(f) && Math.abs(f) < 1e7 ? `${f}.0` : f.toPrecision(9);
  return s.includes('e') || s.includes('.') ? s : `${s}.0`;
};

const HELPERS = `
#define INF uintBitsToFloat(0x7f800000u)
// Math.pow: a negative base with a whole exponent keeps its sign rule; GLSL pow gives no value there
float gpow(float a, float b) {
  if (a >= 0.0) return pow(a, b);
  if (b != floor(b)) return 0.0 / 0.0;
  float r = pow(-a, b);
  return mod(b, 2.0) == 1.0 ? -r : r;
}
float gmod(float a, float b) { return a - b * floor(a / b); }`;

/** Compiles a tensor program (with its dims, or some of them rebound) to one fragment shader per tensor. */
export function compileTensorGLSL(program: TensorProgram | string, dimOverrides: Record<string, number> = {}): GLProgram {
  const c: Compiled = compile(program, dimOverrides);
  const prog = c.program;
  const shapes: Record<string, number[]> = { ...c.inputShapes };
  for (const t of c.tensors) shapes[t.name] = t.shape;
  const sizeOfArray = (name: string) => shapes[name].reduce((a, b) => a * b, 1);

  const passes = prog.tensors.map((t): GLPass => {
    const size = sizeOfArray(t.name);
    const { width, height } = layout(size);
    const reads: string[] = [];
    const sampler = (name: string) => { let k = reads.indexOf(name); if (k < 0) { k = reads.length; reads.push(name); } return k; };
    const lines: string[] = [];
    let tmp = 0;
    const fresh = (p: string) => `${p}${tmp++}`;
    const vars = new Map<string, string>();
    t.indices.forEach((ix, d) => vars.set(ix.index, `i${d}`));

    // Returns an expression; statements it needs go to `out` first.
    const gen = (e: Expr, out: string[]): string => {
      switch (e.k) {
        case 'num': return glNum(e.v);
        case 'var': {
          if (e.name.startsWith('#')) return glNum(c.dims[e.name.slice(1)]);
          const v = vars.get(e.name);
          if (!v) throw new Error(`No index '${e.name}'`);
          return v;
        }
        case 'ref': {
          const shape = shapes[e.name];
          const strides = shape.map((_, i) => shape.slice(i + 1).reduce((a, b) => a * b, 1));
          const parts = e.args.map((a, i) => `int(${gen(a, out)}) * ${strides[i]}`);
          const flat = fresh('f');
          const { width: w } = layout(sizeOfArray(e.name));
          out.push(`int ${flat} = ${parts.join(' + ') || '0'};`);
          return `texelFetch(u${sampler(e.name)}, ivec2(${flat} % ${w}, ${flat} / ${w}), 0).r`;
        }
        case 'op': {
          const a = e.args.map((x) => gen(x, out));
          const bin = (sym: string) => a.slice(1).reduce((s, x) => `(${s} ${sym} ${x})`, a[0]);
          switch (e.op) {
            case 'neg': return `(-${a[0]})`;
            case 'exp': case 'log': case 'sqrt': case 'tanh': case 'abs': case 'floor': return `${e.op}(${a[0]})`;
            case '/': return `(${a[0]} / ${a[1]})`;
            case 'mod': return `gmod(${a[0]}, ${a[1]})`;
            case 'pow': return `gpow(${a[0]}, ${a[1]})`;
            case '<': case '<=': case '>': case '>=': case '==': return `float(${a[0]} ${e.op} ${a[1]})`;
            case '+': case '-': case '*': return bin(e.op);
            case 'max': case 'min': return a.slice(1).reduce((s, x) => `${e.op}(${s}, ${x})`, a[0]);
          }
          throw new Error(`No GLSL for '${e.op}'`);
        }
        case 'if': {
          // only the branch taken is evaluated, as in the interpreter
          const r = fresh('t'), cond = gen(e.c, out);
          const ta: string[] = [], tb: string[] = [];
          const ea = gen(e.a, ta), eb = gen(e.b, tb);
          out.push(`float ${r};`, `if (${cond} != 0.0) {`, ...ta.map((l) => `  ${l}`), `  ${r} = ${ea};`, '} else {', ...tb.map((l) => `  ${l}`), `  ${r} = ${eb};`, '}');
          return r;
        }
        case 'reduce': {
          const acc = fresh('t'), k = fresh('k'), n = sizeOf(e.dim, c.dims);
          const saved = vars.get(e.index);
          vars.set(e.index, `float(${k})`);
          const body: string[] = [];
          const eb = gen(e.body, body);
          if (saved === undefined) vars.delete(e.index); else vars.set(e.index, saved);
          const init = e.op === 'sum' ? '0.0' : e.op === 'max' ? '(-INF)' : 'INF';
          const step = e.op === 'sum' ? `${acc} = ${acc} + ${eb};` : `${acc} = ${e.op}(${acc}, ${eb});`;
          if (e.block) {
            // one block of a long sum (split.ts): k runs from (block index) x size and stops before total
            const base = fresh('b'), of = vars.get(e.block.of);
            if (!of) throw new Error(`No index '${e.block.of}'`);
            out.push(`float ${acc} = 0.0;`, `int ${base} = int(${of}) * ${e.block.size};`, `for (int ${k} = ${base}; ${k} < min(${base} + ${e.block.size}, ${e.block.total}); ${k}++) {`, ...body.map((l) => `  ${l}`), `  ${step}`, '}');
            return acc;
          }
          out.push(`float ${acc} = ${init};`, `for (int ${k} = 0; ${k} < ${n}; ${k}++) {`, ...body.map((l) => `  ${l}`), `  ${step}`, '}');
          return acc;
        }
      }
    };

    const result = gen(t.body, lines);
    // the element this pixel holds, and its indices (last index fastest, as in the interpreter)
    const idx: string[] = [];
    let r = 'e';
    for (let d = t.indices.length - 1; d >= 0; d--) {
      const n = sizeOf(t.indices[d].dim, c.dims);
      idx.push(`float i${d} = float(${r} % ${n});`);
      if (d > 0) { idx.push(`int r${d} = ${r} / ${n};`); r = `r${d}`; }
    }
    const fragment = [
      '#version 300 es',
      'precision highp float;',
      'precision highp int;',
      'precision highp sampler2D;',
      ...reads.map((_, k) => `uniform sampler2D u${k};`),
      'out vec4 o;',
      HELPERS,
      'void main() {',
      `  int e = int(gl_FragCoord.y) * ${width} + int(gl_FragCoord.x);`,
      `  if (e >= ${size}) { o = vec4(0.0); return; }`,
      ...idx.map((l) => `  ${l}`),
      ...lines.map((l) => `  ${l}`),
      `  o = vec4(${result}, 0.0, 0.0, 1.0);`,
      '}',
    ].join('\n');
    return { name: t.name, size, width, height, reads, fragment };
  });

  return {
    inputs: prog.inputs.map((i) => ({ name: i.name, size: sizeOfArray(i.name), ...layout(sizeOfArray(i.name)) })),
    passes,
    outputs: prog.outputs,
    shapes,
  };
}
