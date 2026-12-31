/**
 * Tensor bodies compiled to JavaScript source, one function per tensor that fills a run of elements.
 *
 * The closure interpreter in run.ts called a closure per operation per element; on a loss over a million
 * rows it was about twelve times slower than NumPy (docs/ml-judge.md section 12). This writes the same
 * arithmetic as straight-line code with local variables and plain loops, so the JavaScript engine compiles
 * it like a hand-written kernel. Every operation rounds to float32 exactly where the closures do, so the
 * bits are the same (a test runs every task's programs both ways). Where code generation is not allowed
 * (a page whose content security policy forbids it), run.ts falls back to the closures.
 */
import type { DimRef, Expr } from './lang';

type Fill = (start: number, end: number, arrays: Float32Array[], out: Float32Array, offset: number) => void;

const lit = (v: number) => (Number.isNaN(v) ? 'NaN' : v === Infinity ? 'Infinity' : v === -Infinity ? '-Infinity' : Object.is(v, -0) ? '-0' : String(v));

export interface JitTensor { indices: { index: string; dim: DimRef }[]; body: Expr }

/**
 * Source of `fill(start, end, A, out, offset)` for one tensor. `A[k]` is the k-th array of `reads`;
 * `bad(arg, name, value, size, line, column)` throws the bounds error.
 */
export function fillSource(t: JitTensor, shape: number[], dims: Record<string, number>, shapes: Map<string, number[]>, reads: string[]): string {
  const f = Math.fround;
  const lines: string[] = [];
  let tmp = 0;
  const fresh = (p: string) => `${p}${tmp++}`;
  const vars = new Map<string, string>();
  t.indices.forEach((ix, d) => vars.set(ix.index, `i${d}`));
  const size = (d: DimRef) => ('size' in d ? d.size : dims[d.name]);

  /** Emits statements into `out` and returns an expression for e's value (a literal, a variable or a simple expression). */
  const gen = (e: Expr, out: string[]): string => {
    switch (e.k) {
      case 'num': return lit(f(e.v));
      case 'var': {
        if (e.name.startsWith('#')) return lit(f(dims[e.name.slice(1)]));
        return vars.get(e.name)!;
      }
      case 'ref': {
        const sh = shapes.get(e.name)!;
        const strides = sh.map((_, i) => sh.slice(i + 1).reduce((a, b) => a * b, 1));
        const k = reads.indexOf(e.name);
        let flat = '';
        e.args.forEach((a, i) => {
          const x = gen(a, out);
          const v = fresh('x');
          out.push(`const ${v} = ${x};`);
          out.push(`if (!Number.isInteger(${v}) || ${v} < 0 || ${v} >= ${sh[i]}) bad(${i + 1}, ${JSON.stringify(e.name)}, ${v}, ${sh[i]}, ${e.line}, ${e.column});`);
          flat += flat ? ` + ${v} * ${strides[i]}` : `${v} * ${strides[i]}`;
        });
        const r = fresh('r');
        out.push(`const ${r} = A[${k}][${flat || 0}];`);
        return r;
      }
      case 'op': {
        const a = e.args.map((x) => gen(x, out));
        const r = fresh('t');
        const [x, y] = a;
        let code: string;
        switch (e.op) {
          case 'neg': code = `-(${x})`; break;
          case 'exp': code = `f(Math.exp(${x}))`; break;
          case 'log': code = `f(Math.log(${x}))`; break;
          case 'sqrt': code = `f(Math.sqrt(${x}))`; break;
          case 'tanh': code = `f(Math.tanh(${x}))`; break;
          case 'abs': code = `Math.abs(${x})`; break;
          case 'floor': code = `Math.floor(${x})`; break;
          case '/': code = `f(${x} / ${y})`; break;
          case 'mod': code = `f(${x} - ${y} * Math.floor(${x} / ${y}))`; break;
          case 'pow': code = `f(Math.pow(${x}, ${y}))`; break;
          case '<': code = `(${x} < ${y} ? 1 : 0)`; break;
          case '<=': code = `(${x} <= ${y} ? 1 : 0)`; break;
          case '>': code = `(${x} > ${y} ? 1 : 0)`; break;
          case '>=': code = `(${x} >= ${y} ? 1 : 0)`; break;
          case '==': code = `(${x} === ${y} ? 1 : 0)`; break;
          case '+': case '-': case '*': code = a.slice(1).reduce((s, b) => `f(${s} ${e.op} ${b})`, a[0]); break;
          case 'max': case 'min': code = a.slice(1).reduce((s, b) => `Math.${e.op}(${s}, ${b})`, a[0]); break;
          default: throw new Error(`Unknown operation '${e.op}'`);
        }
        out.push(`const ${r} = ${code};`);
        return r;
      }
      case 'if': {
        // only the branch taken is evaluated, as in the closures
        const c = gen(e.c, out), r = fresh('t');
        const ta: string[] = [], tb: string[] = [];
        const ea = gen(e.a, ta), eb = gen(e.b, tb);
        out.push(`let ${r};`, `if (${c} !== 0) {`, ...ta, `${r} = ${ea};`, '} else {', ...tb, `${r} = ${eb};`, '}');
        return r;
      }
      case 'reduce': {
        const acc = fresh('acc'), k = fresh('k');
        const saved = vars.get(e.index);
        vars.set(e.index, k);
        const body: string[] = [];
        const eb = gen(e.body, body);
        if (saved === undefined) vars.delete(e.index); else vars.set(e.index, saved);
        const step = e.block || e.op === 'sum' ? `${acc} = f(${acc} + ${eb});` : `${acc} = Math.${e.op}(${acc}, ${eb});`;
        if (e.block) {
          const base = fresh('b');
          out.push(`const ${base} = ${vars.get(e.block.of)} * ${e.block.size};`, `let ${acc} = 0;`, `for (let ${k} = ${base}, e${k} = Math.min(${base} + ${e.block.size}, ${e.block.total}); ${k} < e${k}; ${k}++) {`, ...body, step, '}');
        } else {
          const init = e.op === 'sum' ? '0' : e.op === 'max' ? '-Infinity' : 'Infinity';
          out.push(`let ${acc} = ${init};`, `for (let ${k} = 0; ${k} < ${size(e.dim)}; ${k}++) {`, ...body, step, '}');
        }
        return acc;
      }
    }
  };

  const result = gen(t.body, lines);
  // indices from the flat element number, last index fastest (as set() in run.ts)
  const decode: string[] = ['let r = flat;'];
  for (let d = shape.length - 1; d >= 0; d--) decode.push(`const i${d} = r % ${shape[d]};`, `r = Math.floor(r / ${shape[d]});`);
  return [
    'for (let flat = start; flat < end; flat++) {',
    ...decode,
    ...lines,
    `out[flat - offset] = ${result};`,
    '}',
  ].join('\n');
}

/** The fill function, or null where code generation is not allowed. */
export function compileFill(source: string, bad: (...a: unknown[]) => never): Fill | null {
  try {
    // eslint-disable-next-line no-new-func
    const make = new Function('f', 'bad', `return function fill(start, end, A, out, offset) {\n${source}\n};`) as (f: (x: number) => number, b: typeof bad) => Fill;
    return make(Math.fround, bad);
  } catch {
    return null;
  }
}
