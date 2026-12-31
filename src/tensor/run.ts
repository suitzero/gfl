/**
 * The reference interpreter for tensor fields: compiles each tensor's body to
 * JavaScript source (jit.ts), or where that is not allowed to a closure over
 * float32 arithmetic, and evaluates elements. One element has no shared state
 * with another, so any split of the elements gives the same bits.
 */
import { splitSums } from './split';
import { compileFill, fillSource } from './jit';
import { parseTensorProgram, type DimRef, type Expr, type TensorProgram } from './lang';

export class TensorError extends Error {
  readonly line?: number;
  readonly column?: number;
  constructor(message: string, line?: number, column?: number) {
    super(line ? `${message} at line ${line}, column ${column}` : message);
    this.name = 'TensorError';
    this.line = line;
    this.column = column;
  }
}

export interface Array32 { shape: number[]; data: Float32Array }
export type Values = Record<string, Array32>;

type Fn = (iv: Float64Array, vals: Map<string, Float32Array>) => number;

const f = Math.fround;
const BAD = (i: unknown, name: unknown, x: unknown, size: unknown, line: unknown, column: unknown): never => {
  throw new TensorError(`Index ${i} of '${name}' is ${x}, outside 0..${(size as number) - 1}`, line as number, column as number);
};

export interface CompiledTensor {
  name: string;
  shape: number[];
  size: number;
  /** Writes elements [start, end) of the flat (row-major) array into `out[flat - offset]`. */
  fill(start: number, end: number, vals: Map<string, Float32Array>, out: Float32Array, offset?: number): void;
  /** One element by flat index. */
  at(flat: number, vals: Map<string, Float32Array>): number;
  /** Arithmetic operations to compute the whole tensor (reductions counted in full). */
  ops: number;
  /** Arrays it reads. */
  reads: string[];
}

export interface Compiled {
  program: TensorProgram;
  dims: Record<string, number>;
  inputShapes: Record<string, number[]>;
  tensors: CompiledTensor[];
  outputs: string[];
  ops: number;
}

export function sizeOf(d: DimRef, dims: Record<string, number>): number {
  return 'size' in d ? d.size : dims[d.name];
}

function cost(e: Expr, dims: Record<string, number>): number {
  switch (e.k) {
    case 'num': case 'var': return 0;
    case 'ref': return e.args.reduce((s, a) => s + cost(a, dims), 0);
    case 'op': return Math.max(1, e.args.length - 1) + e.args.reduce((s, a) => s + cost(a, dims), 0);
    case 'if': return 1 + cost(e.c, dims) + Math.max(cost(e.a, dims), cost(e.b, dims));
    case 'reduce': return sizeOf(e.dim, dims) * (1 + cost(e.body, dims));
  }
}

function reads(e: Expr, out: Set<string>): Set<string> {
  switch (e.k) {
    case 'ref': out.add(e.name); e.args.forEach((a) => reads(a, out)); break;
    case 'op': e.args.forEach((a) => reads(a, out)); break;
    case 'if': reads(e.c, out); reads(e.a, out); reads(e.b, out); break;
    case 'reduce': reads(e.body, out); break;
  }
  return out;
}

/** Compiles a parsed program with its dims, or with some dims rebound (the judge's `sizes` clause). */
export function compile(program: TensorProgram | string, dimOverrides: Record<string, number> = {}): Compiled {
  const parsed = typeof program === 'string' ? parseTensorProgram(program) : program;
  const dims = { ...parsed.dims };
  for (const [k, v] of Object.entries(dimOverrides)) if (k in dims) dims[k] = v;
  // long sums in blocks, so workers can share one element's reduction and still give the same bits (split.ts)
  const prog = splitSums(parsed, dims);
  for (const v of prog.views ?? []) {
    const size = (ds: DimRef[]) => ds.reduce((a, d) => a * sizeOf(d, dims), 1);
    const src = prog.inputs.find((i) => i.name === v.src)?.shape ?? prog.tensors.find((t) => t.name === v.src)?.indices.map((ix) => ix.dim) ?? prog.views!.find((w) => w.name === v.src)?.shape ?? [];
    if (size(v.shape) !== size(src)) throw new TensorError(`View '${v.name}' has ${size(v.shape)} elements but '${v.src}' has ${size(src)}`, v.line, v.column);
  }
  const shapes = new Map<string, number[]>();
  const inputShapes: Record<string, number[]> = {};
  for (const inp of prog.inputs) {
    const shape = inp.shape.map((d) => sizeOf(d, dims));
    shapes.set(inp.name, shape);
    inputShapes[inp.name] = shape;
  }

  const tensors: CompiledTensor[] = prog.tensors.map((t) => {
    const slots = new Map<string, number>();
    t.indices.forEach((ix, n) => slots.set(ix.index, n));
    let nextSlot = t.indices.length;
    const maxSlotsRef = { n: nextSlot };

    const build = (e: Expr): Fn => {
      switch (e.k) {
        case 'num': { const v = f(e.v); return () => v; }
        case 'var': {
          if (e.name.startsWith('#')) { const v = f(dims[e.name.slice(1)]); return () => v; }
          const s = slots.get(e.name)!;
          return (iv) => iv[s];
        }
        case 'ref': {
          const shape = shapes.get(e.name)!;
          const strides = shape.map((_, i) => shape.slice(i + 1).reduce((a, b) => a * b, 1));
          const args = e.args.map(build);
          const { name, line, column } = e;
          return (iv, vals) => {
            let flat = 0;
            for (let i = 0; i < args.length; i++) {
              const x = args[i](iv, vals);
              if (!Number.isInteger(x) || x < 0 || x >= shape[i]) {
                throw new TensorError(`Index ${i + 1} of '${name}' is ${x}, outside 0..${shape[i] - 1}`, line, column);
              }
              flat += x * strides[i];
            }
            return vals.get(name)![flat];
          };
        }
        case 'op': {
          const a = e.args.map(build);
          const [x, y] = a;
          switch (e.op) {
            case 'neg': return (iv, v) => -x(iv, v);
            case 'exp': return (iv, v) => f(Math.exp(x(iv, v)));
            case 'log': return (iv, v) => f(Math.log(x(iv, v)));
            case 'sqrt': return (iv, v) => f(Math.sqrt(x(iv, v)));
            case 'tanh': return (iv, v) => f(Math.tanh(x(iv, v)));
            case 'abs': return (iv, v) => Math.abs(x(iv, v));
            case 'floor': return (iv, v) => Math.floor(x(iv, v));
            case '/': return (iv, v) => f(x(iv, v) / y(iv, v));
            case 'mod': return (iv, v) => { const a0 = x(iv, v), b0 = y(iv, v); return f(a0 - b0 * Math.floor(a0 / b0)); };
            case 'pow': return (iv, v) => f(Math.pow(x(iv, v), y(iv, v)));
            case '<': return (iv, v) => (x(iv, v) < y(iv, v) ? 1 : 0);
            case '<=': return (iv, v) => (x(iv, v) <= y(iv, v) ? 1 : 0);
            case '>': return (iv, v) => (x(iv, v) > y(iv, v) ? 1 : 0);
            case '>=': return (iv, v) => (x(iv, v) >= y(iv, v) ? 1 : 0);
            case '==': return (iv, v) => (x(iv, v) === y(iv, v) ? 1 : 0);
            case '+': return (iv, v) => { let s = a[0](iv, v); for (let i = 1; i < a.length; i++) s = f(s + a[i](iv, v)); return s; };
            case '-': return (iv, v) => { let s = a[0](iv, v); for (let i = 1; i < a.length; i++) s = f(s - a[i](iv, v)); return s; };
            case '*': return (iv, v) => { let s = a[0](iv, v); for (let i = 1; i < a.length; i++) s = f(s * a[i](iv, v)); return s; };
            case 'max': return (iv, v) => { let s = a[0](iv, v); for (let i = 1; i < a.length; i++) s = Math.max(s, a[i](iv, v)); return s; };
            case 'min': return (iv, v) => { let s = a[0](iv, v); for (let i = 1; i < a.length; i++) s = Math.min(s, a[i](iv, v)); return s; };
          }
          throw new TensorError(`Unknown operation '${e.op}'`, e.line, e.column);
        }
        case 'if': {
          const c = build(e.c), a = build(e.a), b = build(e.b);
          return (iv, v) => (c(iv, v) !== 0 ? a(iv, v) : b(iv, v));
        }
        case 'reduce': {
          const s = nextSlot++;
          maxSlotsRef.n = Math.max(maxSlotsRef.n, nextSlot);
          const saved = slots.get(e.index);
          slots.set(e.index, s);
          const body = build(e.body);
          if (saved === undefined) slots.delete(e.index); else slots.set(e.index, saved);
          nextSlot--;
          const n = sizeOf(e.dim, dims);
          if (e.block) {
            const of = slots.get(e.block.of)!, { size, total } = e.block;
            return (iv, v) => { const base = iv[of] * size, end = Math.min(base + size, total); let acc = 0; for (let k = base; k < end; k++) { iv[s] = k; acc = f(acc + body(iv, v)); } return acc; };
          }
          if (e.op === 'sum') return (iv, v) => { let acc = 0; for (let k = 0; k < n; k++) { iv[s] = k; acc = f(acc + body(iv, v)); } return acc; };
          if (e.op === 'max') return (iv, v) => { let acc = -Infinity; for (let k = 0; k < n; k++) { iv[s] = k; acc = Math.max(acc, body(iv, v)); } return acc; };
          return (iv, v) => { let acc = Infinity; for (let k = 0; k < n; k++) { iv[s] = k; acc = Math.min(acc, body(iv, v)); } return acc; };
        }
      }
    };

    const body = build(t.body);
    const shape = t.indices.map((ix) => sizeOf(ix.dim, dims));
    const size = shape.reduce((a, b) => a * b, 1);
    shapes.set(t.name, shape);
    const rank = shape.length;
    const slotCount = maxSlotsRef.n;
    const set = (flat: number, iv: Float64Array) => {
      let r = flat;
      for (let d = rank - 1; d >= 0; d--) { iv[d] = r % shape[d]; r = Math.floor(r / shape[d]); }
    };
    const readList = [...reads(t.body, new Set())];
    // straight-line JavaScript for the body where code generation is allowed (jit.ts); the closures otherwise
    const jit = typeof process !== 'undefined' && process.env?.GFL_TENSOR_CLOSURES ? null : compileFill(fillSource(t, shape, dims, shapes, readList), BAD);
    const closureFill = (start: number, end: number, vals: Map<string, Float32Array>, out: Float32Array, offset = 0) => {
      const iv = new Float64Array(slotCount + 1);
      for (let flat = start; flat < end; flat++) { set(flat, iv); out[flat - offset] = body(iv, vals); }
    };
    const fill = jit ? (start: number, end: number, vals: Map<string, Float32Array>, out: Float32Array, offset = 0) => jit(start, end, readList.map((n) => vals.get(n)!), out, offset) : closureFill;
    const one = new Float32Array(1);
    return {
      name: t.name,
      shape,
      size,
      ops: size * cost(t.body, dims),
      reads: readList,
      fill,
      at(flat, vals) {
        if (!jit) { const iv = new Float64Array(slotCount + 1); set(flat, iv); return body(iv, vals); }
        fill(flat, flat + 1, vals, one, flat);
        return one[0];
      },
    };
  });

  return {
    program: prog,
    dims,
    inputShapes,
    tensors,
    outputs: prog.outputs,
    ops: tensors.reduce((s, t) => s + t.ops, 0),
  };
}

/** Checks the given inputs against the program's input shapes and returns them as float32. */
export function bindInputs(c: Compiled, inputs: Values): Map<string, Float32Array> {
  const vals = new Map<string, Float32Array>();
  for (const [name, shape] of Object.entries(c.inputShapes)) {
    const v = inputs[name];
    if (!v) throw new TensorError(`Missing input '${name}'`);
    if (v.shape.length !== shape.length || v.shape.some((n, i) => n !== shape[i])) {
      throw new TensorError(`Input '${name}' has shape [${v.shape.join(' ')}], the program declares [${shape.join(' ')}]`);
    }
    vals.set(name, v.data instanceof Float32Array ? v.data : Float32Array.from(v.data));
  }
  return vals;
}

/** Runs the whole program on one thread. Returns every output. */
export function evaluate(c: Compiled, inputs: Values): Values {
  const vals = bindInputs(c, inputs);
  for (const t of c.tensors) {
    const out = new Float32Array(t.size);
    t.fill(0, t.size, vals, out);
    vals.set(t.name, out);
  }
  const result: Values = {};
  const shapeOf = (name: string) => c.tensors.find((t) => t.name === name)?.shape ?? c.inputShapes[name];
  for (const o of c.outputs) result[o] = { shape: shapeOf(o), data: vals.get(o)! };
  return result;
}

/** Parses, compiles and runs in one go. */
export function runTensorProgram(source: string, inputs: Values, dims: Record<string, number> = {}): Values {
  return evaluate(compile(source, dims), inputs);
}
