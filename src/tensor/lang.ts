/**
 * GFL tensor fields: the shader idea applied to tensors.
 *
 * A GFL scene is a pure function from a point to a distance, evaluated once per
 * pixel. A tensor here is the same thing over an index grid: a pure function
 * from indices to a number, evaluated once per element, like a fragment shader
 * whose "pixels" are the elements of an array.
 *
 *   (dim T 8) (dim D 16)
 *   (input x [T D]) (input w [D D])
 *   (tensor y [i T] [j D]
 *     (sum [k D] (* (x i k) (w k j))))
 *   (output y)
 *
 * Everything is float32 and every element is computed by one evaluation whose
 * reductions run in a fixed order (the reduced index going up; a sum of more
 * than 1024 terms in blocks of 1024, each going up, then the blocks, split.ts). So how the
 * elements are split between threads or machines can never change a bit of the
 * result, which is what the VM (src/tensor/vm.ts) and the judge rely on.
 *
 * Forms:
 *   (dim NAME n)                     a size; the judge may rebind it
 *   (const NAME x)                   a named number
 *   (input NAME [D1 D2 ...])         an input array (shape may be [] for a scalar)
 *   (define (f a b ...) EXPR)        an expression macro; args may be tensor names
 *   (define (f out a ...) (tensor ...) ...)  a block of tensors, used as a form: (f y x ...)
 *                                    defines y; its other tensors are named y_<name>
 *   (tensor NAME [i D1] [j D2] ... EXPR)
 *   (view NAME [D1 D2 ...] ARRAY)    ARRAY's elements in another shape, same order (last index fastest);
 *                                    reads of it are rewritten into reads of ARRAY
 *   (output NAME ...)
 *
 * Expressions: numbers, `inf`, index names (their value as a number), consts,
 * element reads `(x i (+ j 1))`, `+ - * /` (any number of arguments for + and *),
 * `neg exp log sqrt tanh abs floor`, `pow`, `mod` (remainder, sign of the divisor), `max`/`min` of two or more values,
 * comparisons `< <= > >= ==` (1 or 0), `(if c a b)` (only the branch taken is
 * evaluated), and reductions `(sum [k D] e)`, `(max [k D] e)`, `(min [k D] e)`.
 * Reading outside an array is an error, never a silent zero.
 */
import { ParseError, readForms, type List, type Position, type SExpr } from '../gfl/reader';


export type Expr =
  | { k: 'num'; v: number }
  | { k: 'var'; name: string; line: number; column: number }
  | { k: 'ref'; name: string; args: Expr[]; line: number; column: number }
  | { k: 'op'; op: string; args: Expr[]; line: number; column: number }
  | { k: 'if'; c: Expr; a: Expr; b: Expr }
  | { k: 'reduce'; op: 'sum' | 'max' | 'min'; index: string; dim: DimRef; body: Expr; block?: SumBlock };

/**
 * One block of a long sum (split.ts): the index runs from (index `of`) x size, `size` values up, and stops
 * before `total`. Only the rewrite writes it; a program cannot.
 */
export interface SumBlock { of: string; size: number; total: number }

/** A size written in the program: a dim name (rebindable) or a literal. */
export type DimRef = { name: string } | { size: number };

export interface TensorDef {
  name: string;
  indices: { index: string; dim: DimRef }[];
  body: Expr;
  line: number;
}

export interface InputDef {
  name: string;
  shape: DimRef[];
}

export interface TensorProgram {
  dims: Record<string, number>;
  consts: Record<string, number>;
  inputs: InputDef[];
  tensors: TensorDef[];
  outputs: string[];
  /** Non-blank, non-comment source lines. */
  lines: number;
  /** Views (another shape of an array's elements, in the same order); reads of them are already rewritten. */
  views?: { name: string; shape: DimRef[]; src: string; line: number; column: number }[];
}

const UNARY = new Set(['neg', 'exp', 'log', 'sqrt', 'tanh', 'abs', 'floor']);
const BINARY = new Set(['/', 'pow', 'mod', '<', '<=', '>', '>=', '==']);
const VARIADIC = new Set(['+', '*', 'max', 'min', '-']);
const REDUCE = new Set(['sum', 'max', 'min']);
const RESERVED = new Set([...UNARY, ...BINARY, ...VARIADIC, 'if', 'inf', 'sum', 'dim', 'const', 'input', 'tensor', 'output', 'define', 'view']);

function err(msg: string, at: { line: number; column: number }): never {
  throw new ParseError(msg, at.line, at.column);
}

type Sym = Position & { kind: 'symbol'; value: string };
const isList = (e: SExpr): e is List => e.kind === 'list';
const isSym = (e: SExpr): e is Sym => e.kind === 'symbol';

function symbolName(e: SExpr | undefined, what: string, at: { line: number; column: number }): string {
  if (!e || !isSym(e)) err(`Expected ${what}`, e ?? at);
  return e.value;
}

function countLines(source: string): number {
  return source.split('\n').filter((l) => {
    const t = l.trim();
    return t !== '' && !t.startsWith(';');
  }).length;
}

interface Macro { params: string[]; body: SExpr; line: number; column: number }
/** A block: several (tensor ...) forms written once, used as a form (day 48: layer norm was written out twice in the block task, three times in tiny-lm). */
interface Block { params: string[]; body: SExpr[] }

let gensym = 0;

/** Replaces symbols by expressions; renames binders of reductions so a macro cannot capture a caller's index. */
function substitute(e: SExpr, env: Map<string, SExpr>): SExpr {
  if (e.kind === 'symbol') return env.get(e.value) ?? e;
  if (e.kind !== 'list') return e;
  const head = e.items[0];
  if (head && isSym(head) && REDUCE.has(head.value) && e.items[1] && isList(e.items[1]) && e.items[1].open === '[') {
    const binder = e.items[1];
    const oldName = binder.items[0];
    if (oldName && isSym(oldName)) {
      const fresh = `${oldName.value}~${++gensym}`;
      const inner = new Map(env);
      inner.set(oldName.value, { ...oldName, value: fresh });
      const newBinder: SExpr = { ...binder, items: [{ ...oldName, value: fresh }, ...binder.items.slice(1).map((x) => substitute(x, env))] };
      return { ...e, items: [head, newBinder, ...e.items.slice(2).map((x) => substitute(x, inner))] };
    }
  }
  return { ...e, items: e.items.map((x) => substitute(x, env)) };
}

function expand(e: SExpr, macros: Map<string, Macro>, depth = 0): SExpr {
  if (depth > 64) err('Macros expand more than 64 levels deep', e);
  if (e.kind !== 'list') return e;
  const head = e.items[0];
  if (head && isSym(head) && macros.has(head.value)) {
    const m = macros.get(head.value)!;
    const args = e.items.slice(1);
    if (args.length !== m.params.length) err(`'${head.value}' takes ${m.params.length} arguments, got ${args.length}`, e);
    const env = new Map<string, SExpr>();
    m.params.forEach((p, i) => env.set(p, expand(args[i], macros, depth + 1)));
    return expand(substitute(m.body, env), macros, depth + 1);
  }
  return { ...e, items: e.items.map((x) => expand(x, macros, depth + 1)) };
}

function dimRef(e: SExpr | undefined, dims: Record<string, number>, at: { line: number; column: number }): DimRef {
  if (!e) err('Expected a size', at);
  if (e.kind === 'number') {
    if (!Number.isInteger(e.value) || e.value < 1) err(`A size must be a whole number of at least 1, got ${e.value}`, e);
    return { size: e.value };
  }
  if (isSym(e)) {
    if (!(e.value in dims)) err(`Unknown dim '${e.value}'; declare it with (dim ${e.value} n)`, e);
    return { name: e.value };
  }
  err('Expected a size: a number or a dim name', e);
}

/** Parses tensor-field source. Name resolution and arity are checked here; bounds at run time. */
export function parseTensorProgram(source: string): TensorProgram {
  const forms = readForms(source);
  const prog: TensorProgram = { dims: {}, consts: {}, inputs: [], tensors: [], outputs: [], lines: countLines(source) };
  const macros = new Map<string, Macro>();
  const blocks = new Map<string, Block>();
  // name -> rank, for inputs and tensors defined so far
  const arrays = new Map<string, number>();
  // Views: name -> its shape and the array it shows; and every array's shape, so a view can be read through
  const views = new Map<string, { shape: DimRef[]; src: string }>();
  const shapeOf = new Map<string, DimRef[]>();
  const dimExpr = (d: DimRef, at: { line: number; column: number }): Expr => ('size' in d ? { k: 'num', v: d.size } : { k: 'var', name: `#${d.name}`, ...at });
  /**
   * A read of a view, as a read of the array it shows: the view's indices make one element number (last
   * index fastest), and that number gives the array's indices. (view qh [T H E] q) reads (qh t h c) as
   * (q t (+ (* h E) c)) in effect, without the agent writing floor.
   */
  const viewRef = (name: string, args: Expr[], at: { line: number; column: number }): Expr => {
    const v = views.get(name)!;
    const op = (o: string, xs: Expr[]): Expr => ({ k: 'op', op: o, args: xs, ...at });
    let flat = args[0] ?? { k: 'num', v: 0 } as Expr;
    for (let j = 1; j < args.length; j++) flat = op('+', [op('*', [flat, dimExpr(v.shape[j], at)]), args[j]]);
    const S = shapeOf.get(v.src)!;
    const out: Expr[] = S.map((d, j) => {
      const rest = S.slice(j + 1);
      let x = rest.length ? op('floor', [op('/', [flat, rest.length === 1 ? dimExpr(rest[0], at) : op('*', rest.map((r) => dimExpr(r, at)))])]) : flat;
      if (j > 0) x = op('mod', [x, dimExpr(d, at)]);
      return x;
    });
    return views.has(v.src) ? viewRef(v.src, out, at) : { k: 'ref', name: v.src, args: out, ...at };
  };
  const taken = (name: string, at: SExpr) => {
    if (RESERVED.has(name)) err(`'${name}' is a reserved word`, at);
    if (name in prog.dims || name in prog.consts || arrays.has(name) || macros.has(name) || blocks.has(name)) err(`'${name}' is already defined`, at);
  };

  function expr(e: SExpr, scope: Set<string>): Expr {
    if (e.kind === 'number') return { k: 'num', v: e.value };
    if (e.kind === 'string' || e.kind === 'keyword') err(`Unexpected ${e.kind} '${e.value}'`, e);
    if (e.kind === 'symbol') {
      if (e.value === 'inf') return { k: 'num', v: Infinity };
      if (scope.has(e.value)) return { k: 'var', name: e.value, line: e.line, column: e.column };
      if (e.value in prog.consts) return { k: 'num', v: prog.consts[e.value] };
      if (e.value in prog.dims) return { k: 'var', name: `#${e.value}`, line: e.line, column: e.column };
      if (arrays.get(e.value) === 0) return views.has(e.value) ? viewRef(e.value, [], e) : { k: 'ref', name: e.value, args: [], line: e.line, column: e.column };
      if (arrays.has(e.value)) err(`'${e.value}' is an array of rank ${arrays.get(e.value)}; read an element like (${e.value} i ...)`, e);
      err(`Unknown name '${e.value}'`, e);
    }
    if (!isList(e)) err('Unexpected token', e);
    const [head, ...rest] = e.items;
    if (!head) err('Empty expression ()', e);
    if (!isSym(head)) err('Expected an operation or array name at the start of a list', head);
    const op = head.value;
    if (REDUCE.has(op) && rest[0] && isList(rest[0]) && rest[0].open === '[') {
      const [binder, body, extra] = rest;
      if (!body || extra) err(`(${op} [k D] expr) takes one binder and one body`, e);
      const b = binder as List;
      if (b.items.length !== 2) err(`A binder is [index size]`, b);
      const index = symbolName(b.items[0], 'an index name', b);
      if (scope.has(index)) err(`Index '${index}' is already bound here`, b.items[0]);
      const inner = new Set(scope); inner.add(index);
      return { k: 'reduce', op: op as 'sum' | 'max' | 'min', index, dim: dimRef(b.items[1], prog.dims, b), body: expr(body, inner) };
    }
    if (op === 'if') {
      if (rest.length !== 3) err('(if condition then else) takes three expressions', e);
      return { k: 'if', c: expr(rest[0], scope), a: expr(rest[1], scope), b: expr(rest[2], scope) };
    }
    const args = rest.map((x) => expr(x, scope));
    const at = { line: e.line, column: e.column };
    if (UNARY.has(op)) {
      if (args.length !== 1) err(`'${op}' takes one argument`, e);
      return { k: 'op', op, args, ...at };
    }
    if (BINARY.has(op)) {
      if (args.length !== 2) err(`'${op}' takes two arguments`, e);
      return { k: 'op', op, args, ...at };
    }
    if (VARIADIC.has(op)) {
      if (args.length < (op === '-' ? 1 : 2)) err(`'${op}' takes ${op === '-' ? 'one or more' : 'two or more'} arguments`, e);
      if (op === '-' && args.length === 1) return { k: 'op', op: 'neg', args, ...at };
      return { k: 'op', op, args, ...at };
    }
    if (arrays.has(op)) {
      const rank = arrays.get(op)!;
      if (args.length !== rank) err(`'${op}' has ${rank} indices, got ${args.length}`, e);
      if (views.has(op)) return viewRef(op, args, at);
      return { k: 'ref', name: op, args, ...at };
    }
    if (op in prog.dims || op in prog.consts) err(`'${op}' is a number, not something to call`, head);
    err(`Unknown operation or array '${op}'`, head);
  }

  const queue = [...forms];
  while (queue.length) {
    const raw = queue.shift()!;
    if (!isList(raw) || !raw.items[0] || !isSym(raw.items[0])) err('Expected a form like (tensor ...)', raw);
    const kind = (raw.items[0] as Sym).value;
    if (kind === 'define') {
      const sig = raw.items[1];
      if (!sig || !isList(sig) || sig.items.length === 0) err('(define (name arg ...) expr)', raw);
      const name = symbolName(sig.items[0], 'a macro name', sig);
      taken(name, sig.items[0]);
      const params = sig.items.slice(1).map((p) => symbolName(p, 'an argument name', sig));
      const body = raw.items.slice(2);
      const isForm = (f: SExpr) => isList(f) && f.open === '(' && isSym(f.items[0]) && f.items[0].value === 'tensor';
      if (body.length >= 1 && body.every(isForm)) {
        if (!params.length) err(`A block (define (${name} out ...) (tensor ...) ...) names its output first`, sig);
        blocks.set(name, { params, body });
        continue;
      }
      if (raw.items.length !== 3) err('(define (name arg ...) expr) takes one body, or one or more (tensor ...) forms', raw);
      macros.set(name, { params, body: raw.items[2], line: raw.line, column: raw.column });
      continue;
    }
    if (blocks.has(kind)) {
      const b = blocks.get(kind)!;
      const args = raw.items.slice(1);
      if (args.length !== b.params.length) err(`'${kind}' takes ${b.params.length} arguments, got ${args.length}`, raw);
      const out = symbolName(args[0], 'the name of the tensor it defines', raw);
      const env = new Map<string, SExpr>();
      b.params.forEach((p, i) => env.set(p, args[i]));
      // tensors the block defines, other than its output, are named after the output: y_mu
      for (const f of b.body) {
        const n = ((f as List).items[1] as Sym | undefined)?.value;
        if (n && !b.params.includes(n)) env.set(n, { ...(args[0] as Sym), value: `${out}_${n}` });
      }
      queue.unshift(...b.body.map((f) => substitute(f, env)));
      continue;
    }
    const form = expand(raw, macros) as List;
    const items = form.items;
    switch (kind) {
      case 'dim': {
        const name = symbolName(items[1], 'a dim name', form);
        taken(name, items[1]);
        const n = items[2];
        if (!n || n.kind !== 'number' || !Number.isInteger(n.value) || n.value < 1) err('(dim NAME n) needs a whole number n of at least 1', form);
        prog.dims[name] = n.value;
        break;
      }
      case 'const': {
        const name = symbolName(items[1], 'a const name', form);
        taken(name, items[1]);
        const v = items[2] ? expr(items[2], new Set()) : undefined;
        if (!v || v.k !== 'num') err('(const NAME x) needs a number', form);
        prog.consts[name] = Math.fround(v.v);
        break;
      }
      case 'input': {
        const name = symbolName(items[1], 'an input name', form);
        taken(name, items[1]);
        const shape = items[2];
        if (!shape || !isList(shape)) err(`(input ${name} [D1 D2 ...]) needs a shape`, form);
        prog.inputs.push({ name, shape: shape.items.map((d) => dimRef(d, prog.dims, shape)) });
        arrays.set(name, shape.items.length);
        shapeOf.set(name, prog.inputs[prog.inputs.length - 1].shape);
        break;
      }
      case 'tensor': {
        const name = symbolName(items[1], 'a tensor name', form);
        taken(name, items[1]);
        const binders = items.slice(2, -1);
        const bodySrc = items[items.length - 1];
        if (items.length < 3 || !bodySrc || bodySrc === items[1]) err(`(tensor ${name} [i D] ... expr) needs a body`, form);
        const scope = new Set<string>();
        const indices = binders.map((b) => {
          if (!isList(b) || b.open !== '[' || b.items.length !== 2) err('Each index is written [i D]', b);
          const index = symbolName(b.items[0], 'an index name', b);
          if (scope.has(index)) err(`Index '${index}' is used twice`, b);
          scope.add(index);
          return { index, dim: dimRef(b.items[1], prog.dims, b) };
        });
        prog.tensors.push({ name, indices, body: expr(bodySrc, scope), line: form.line });
        arrays.set(name, indices.length);
        shapeOf.set(name, indices.map((ix) => ix.dim));
        break;
      }
      case 'view': {
        const name = symbolName(items[1], 'a view name', form);
        taken(name, items[1]);
        const shape = items[2];
        if (!shape || !isList(shape) || shape.open !== '[') err(`(view ${name} [D1 D2 ...] array) needs a shape`, form);
        const src = symbolName(items[3], 'the array it shows', form);
        if (!arrays.has(src)) err(`Unknown array '${src}'`, items[3]);
        if (items.length !== 4) err(`(view ${name} [D1 D2 ...] array) takes a shape and one array`, form);
        const dims = shape.items.map((d) => dimRef(d, prog.dims, shape));
        views.set(name, { shape: dims, src });
        shapeOf.set(name, dims);
        arrays.set(name, dims.length);
        (prog.views ??= []).push({ name, shape: dims, src, line: form.line, column: form.column });
        break;
      }
      case 'output': {
        for (const o of items.slice(1)) {
          const name = symbolName(o, 'an array name', form);
          if (!arrays.has(name)) err(`Unknown output '${name}'`, o);
          // an output view becomes a tensor of its own that copies the elements, in the view's shape
          if (views.has(name) && !prog.tensors.some((t) => t.name === name)) {
            const indices = views.get(name)!.shape.map((dim, j) => ({ index: `v#${j}`, dim }));
            prog.tensors.push({ name, indices, body: viewRef(name, indices.map((ix) => ({ k: 'var', name: ix.index, line: o.line, column: o.column })), o), line: o.line });
          }
          prog.outputs.push(name);
        }
        break;
      }
      default:
        err(`Unknown form '${kind}'; expected dim, const, input, define, tensor, view, output or a block defined with (define ...)`, raw.items[0]);
    }
  }
  if (prog.outputs.length === 0) err('The program has no (output ...)', { line: 1, column: 1 });
  return prog;
}
