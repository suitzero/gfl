/**
 * GFL rule games: turn-based games as named moves over a few numbers.
 *
 *   (game hanoi
 *     (state d<i> 1 :for i 1 3)                     ; names and starting values
 *     (let top<p> (min i :for i 1 3 :where (= d<i> p) :else 4) :for p 1 3)   ; derived names
 *     (move m<a><b> :for a 1 3 b 1 3 :where (!= a b) ; a family of moves
 *        :if (< top<a> top<b>)                       ; a guard
 *        d<top<a>> b)                                ; assignments, all at once; a computed name
 *     (won (all (= d<i> 3) :for i 1 3))
 *     (law twice (m12 m12) (m12)))                    ; two move sequences that always do the same thing
 *
 * Each form answers frictions that agents logged while writing games (docs/rules.md):
 *   day 1: named moves with simultaneous assignments; `let` names computed from the current
 *     position whenever read (so `won` never lags); families with `:for`, `:where` and names
 *     built from loop variables (`c<r><c>`, `t<k+3>`); `law`; `cond`, `!=`, `xor`; no picture.
 *   day 2: reductions over a family inside an expression, `(sum e :for k 1 9 [:where c] [:else v])`
 *     and likewise `all any count min max`, where :where may read the position; `(in x a b ...)`
 *     and `(at i v0 v1 ...)`; tuples in brackets for `=`, `!=` and `in`, as in `(in [x y] [1 0] [3 1])`;
 *     `:each [h s n] [a x 3] [b y 4]` for families over listed items, whose values may be names;
 *     computed names, read or assigned, whose brackets read the position: `t<b>` with `b` a let.
 *   params: `(param m 12)` names a constant the rules need, usable anywhere a number is (values,
 *     :mod, :for bounds, inside <...>, `r^m` in laws). `(param m)` has no default, so the game
 *     cannot be read until a value is provided (`--set m=3`): a game says what it needs, a run
 *     provides it. Agents copied whole games to run them at a smaller size (docs/rules.md, params).
 * A move whose guard is 0 changes nothing.
 */
import { readForms, type List, type SExpr } from '../gfl/reader';
import { OPS, CONSTANTS } from '../gfl/expr';
import { printForm } from '../game/cart';

export class RuleError extends Error {}

interface Ctx { s: readonly number[]; memo: Float64Array; busy: Uint8Array }
export type Compiled = (c: Ctx) => number;

/** An assignment target: a fixed state index, or one computed from the position. */
type Target = number | ((c: Ctx) => number);
export interface MoveDef {
  name: string;
  guard: Compiled | null;
  assigns: [Target, Compiled][];
  /** The forms behind the move, loop variables filled in, for the structure analysis (structure.ts). */
  src: { guard: SExpr | null; assigns: [string, SExpr][] };
}
export interface Law { name: string; left: string[]; right: string[] }

export interface RuleGame {
  name: string;
  /** State names, in order; the position is one number per name. */
  names: string[];
  start: number[];
  /** Derived (let) names. */
  lets: string[];
  moves: MoveDef[];
  laws: Law[];
  source: string;
  /** Compiled reader for a state or let name. */
  read(name: string): Compiled | null;
  /** Each let's expression, loop variables filled in. */
  letSrc: Map<string, SExpr>;
  /** Wrap-around declared with :mod on (state ...), by state index (0 for none). */
  mods: number[];
  /** The (param ...) constants and the values they were read with. */
  params: { name: string; value: number; given: boolean }[];
  /** Compiles an expression over this game's names, as a let would be. */
  compile(f: SExpr): Compiled;
}

const head = (f: SExpr) => (f.kind === 'list' && f.items[0]?.kind === 'symbol' ? f.items[0].value : null);

// ---- families: loop variables and name templates ----

/** A loop variable's value: a number, a name (from :each), or any expression (from :each). */
type Val = number | string | SExpr;
type Env = Map<string, Val>;

const IDENT = /[A-Za-z_][A-Za-z0-9_]*/g;

/** The tiny infix language inside <...>: names, integers, + - * and % (a remainder that is never negative). */
type Infix = (get: (name: string) => number) => number;
const infixCache = new Map<string, Infix>();

/** Reads <...> once into a function of the names' values (day 16: it was read again at every evaluation). */
function compileInfix(text: string, where: string): Infix {
  const hit = infixCache.get(text);
  if (hit) return hit;
  const toks = text.match(/[A-Za-z_][A-Za-z0-9_]*|\d+|[-+*%()]/g);
  if (!toks || toks.join('') !== text.replace(/\s/g, '')) throw new RuleError(`Cannot read <${text}> in ${where}`);
  let i = 0;
  const atom = (): Infix => {
    const t = toks[i++];
    if (t === undefined) throw new RuleError(`Cannot read <${text}> in ${where}`);
    if (t === '-') { const a = atom(); return (get) => -a(get); }
    if (t === '(') {
      const v = sum();
      if (toks[i++] !== ')') throw new RuleError(`Cannot read <${text}> in ${where}: a ( without its )`);
      return v;
    }
    if (/^\d+$/.test(t)) { const n = Number(t); return () => n; }
    return (get) => get(t);
  };
  const term = (): Infix => {
    let v = atom();
    while (toks[i] === '*' || toks[i] === '%') {
      const op = toks[i++];
      const a = v, b = atom();
      v = op === '*' ? (get) => a(get) * b(get) : (get) => { const x = a(get), w = b(get); return ((x % w) + w) % w; };
    }
    return v;
  };
  const sum = (): Infix => {
    let v = term();
    while (toks[i] === '+' || toks[i] === '-') {
      const op = toks[i++];
      const a = v, b = term();
      v = op === '+' ? (get) => a(get) + b(get) : (get) => a(get) - b(get);
    }
    return v;
  };
  const v = sum();
  if (i !== toks.length) throw new RuleError(`Cannot read <${text}> in ${where}`);
  infixCache.set(text, v);
  return v;
}

/** The top-level <...> parts of a name, as [index of <, index of its >]. */
function outerParts(name: string): [number, number][] {
  const out: [number, number][] = [];
  let depth = 0, start = -1;
  for (let i = 0; i < name.length; i++) {
    if (name[i] === '<') { if (depth++ === 0) start = i; }
    else if (name[i] === '>' && depth > 0 && --depth === 0) out.push([start, i]);
  }
  return out;
}

/** The names inside name[from, to): identifiers, each with any <...> parts right after it. */
function namesIn(name: string, from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  let i = from;
  while (i < to) {
    if (!/[A-Za-z_]/.test(name[i])) { i++; continue; }
    const a = i;
    while (i < to && /[A-Za-z0-9_]/.test(name[i])) i++;
    while (i < to && name[i] === '<') {
      let depth = 0;
      for (; i < to; i++) { if (name[i] === '<') depth++; else if (name[i] === '>' && --depth === 0) { i++; break; } }
      while (i < to && /[A-Za-z0-9_]/.test(name[i])) i++;
    }
    out.push([a, i]);
  }
  return out;
}

const infixWith = (text: string, get: (name: string) => number, where: string): number => compileInfix(text, where)(get);

/** Fills each <...> whose names are all loop variables; leaves the rest (they read the position). */
function expandName(name: string, env: Env, where: string): string {
  // Innermost parts first, again until nothing changes, so x<(k+x<k>)%10> fills both k's (day 39).
  for (let pass = 0; pass < 8; pass++) {
    const next = expandOnce(name, env, where);
    if (next === name) return name;
    name = next;
  }
  return name;
}

function expandOnce(name: string, env: Env, where: string): string {
  return name.replace(/<([^<>]*)>/g, (_whole, body: string) => {
    const ids = body.match(IDENT) ?? [];
    if (ids.length === 1 && body.trim() === ids[0] && typeof env.get(ids[0]) === 'string') return String(env.get(ids[0]));
    if (ids.every((id) => typeof env.get(id) === 'number')) {
      return String(infixWith(body, (id) => env.get(id) as number, where));
    }
    // Substitute the loop variables that are known, keep the rest for later.
    return `<${body.replace(IDENT, (id) => (typeof env.get(id) === 'number' ? String(env.get(id)) : id))}>`;
  });
}

/** Day 39: an :each variable that stands for a name may start a built name: a<k> with a = x is x<k>. */
function namePrefix(name: string, env: Env): string {
  const m = /^([A-Za-z_][A-Za-z0-9_]*)</.exec(name);
  const v = m ? env.get(m[1]) : undefined;
  return typeof v === 'string' ? v + name.slice(m![1].length) : name;
}

/** Substitutes loop variables (numbers, or names for :each) and fills name templates. */
function substitute(f: SExpr, env: Env, where: string): SExpr {
  if (f.kind === 'symbol') {
    const v = env.get(f.value);
    if (typeof v === 'number') return { ...f, kind: 'number', value: v };
    if (typeof v === 'string') return { ...f, value: v };
    if (v !== undefined) return v;
    if (f.value.includes('<')) return { ...f, value: expandName(namePrefix(f.value, env), env, where) };
    return f;
  }
  if (f.kind === 'list') return { ...f, items: f.items.map((x) => substitute(x, env, where)) };
  return f;
}

/** One loop: a numeric range, or listed tuples for :each. */
type Loop = { vars: string[]; values: Val[][]; bounds?: [SExpr, SExpr] };

interface Options { rest: SExpr[]; loops: Loop[]; whereC: SExpr | null; guard: SExpr | null; otherwise: SExpr | null; mod: SExpr | null }

const atomValue = (f: SExpr): Val => (f.kind === 'number' ? f.value : f.kind === 'symbol' ? f.value : f);

/** Reads `v lo hi ...` triples starting at items[i]; returns the loops and the index after them. */
function rangeLoops(items: SExpr[], i: number): [Loop[], number] {
  const loops: Loop[] = [];
  // A bound is a number or an expression of numbers, like (* 2 9).
  const bound = (f: SExpr | undefined) => (f === undefined ? null : f.kind === 'number' ? f.value : f.kind === 'list' && f.open === '(' ? staticNumber(f) : null);
  // Day 39: a bound may also use the variables before it in the same :for, as in :for a 1 6 b a 6.
  const earlier: string[] = [];
  const usesEarlier = (f: SExpr | undefined): boolean => {
    if (!f || !earlier.length) return false;
    if (f.kind === 'symbol') return earlier.includes(f.value);
    if (f.kind !== 'list' || f.open !== '(') return false;
    const syms: string[] = [];
    const walk = (x: SExpr) => { if (x.kind === 'symbol') syms.push(x.value); else if (x.kind === 'list') x.items.slice(x === f || x.open === '(' ? 1 : 0).forEach(walk); };
    walk(f);
    return syms.some((v) => earlier.includes(v)) && syms.every((v) => earlier.includes(v) || v in OPS || v in EXTRA);
  };
  const ok = (f: SExpr | undefined) => bound(f) !== null || usesEarlier(f);
  while (items[i]?.kind === 'symbol' && ok(items[i + 1]) && ok(items[i + 2])) {
    const v = (items[i] as { value: string }).value;
    const lo = bound(items[i + 1]), hi = bound(items[i + 2]);
    if (lo === null || hi === null) loops.push({ vars: [v], values: [], bounds: [items[i + 1], items[i + 2]] });
    else {
      const values: Val[][] = [];
      for (let k = lo; k <= hi; k++) values.push([k]);
      loops.push({ vars: [v], values });
    }
    earlier.push(v);
    i += 3;
  }
  return [loops, i];
}

/** Splits `:for v lo hi ... :each [vars] [vals] ... :where c :if g :else v` off a form's arguments. */
function options(items: SExpr[], where: string, allowed: string[]): Options {
  const out: Options = { rest: [], loops: [], whereC: null, guard: null, otherwise: null, mod: null };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.kind !== 'keyword') { out.rest.push(it); continue; }
    if (!allowed.includes(it.value)) throw new RuleError(`:${it.value} is not allowed in ${where}`);
    if (it.value === 'for') {
      const [loops, j] = rangeLoops(items, i + 1);
      if (!loops.length) throw new RuleError(`:for takes name low high ... (inclusive) in ${where}`);
      out.loops.push(...loops);
      i = j - 1;
    } else if (it.value === 'each') {
      const vars = items[i + 1];
      if (vars?.kind !== 'list' || !vars.items.every((v) => v.kind === 'symbol')) throw new RuleError(`:each takes [names] then [values] ... in ${where}`);
      const names = vars.items.map((v) => (v as { value: string }).value);
      const values: Val[][] = [];
      let j = i + 2;
      while (items[j]?.kind === 'list' && (items[j] as List).open === '[') {
        const row = (items[j] as List).items.map(atomValue);
        if (row.length !== names.length) throw new RuleError(`:each [${names.join(' ')}] got a row of ${row.length} in ${where}`);
        values.push(row);
        j++;
      }
      if (!values.length) throw new RuleError(`:each [${names.join(' ')}] needs rows of values in ${where}`);
      out.loops.push({ vars: names, values });
      i = j - 1;
    } else if (it.value === 'dirs') {
      // Day 66: :dirs d 7 is :each [d] [1] [-1] [7] [-7], the four neighbours on a row of rows 7 wide. Two
      // designers of grid games in one round paid 13 of their 80 tokens for that list.
      const v = items[i + 1], w = items[i + 2] && staticNumber(items[i + 2]);
      if (v?.kind !== 'symbol' || !Number.isInteger(w) || !w) throw new RuleError(`:dirs takes a name and a grid width, as in :dirs d 7, in ${where}`);
      out.loops.push({ vars: [v.value], values: [[1], [-1], [w!], [-w!]] });
      i += 2;
    } else if (it.value === 'where') out.whereC = items[++i];
    else if (it.value === 'if') out.guard = items[++i];
    else if (it.value === 'else') out.otherwise = items[++i];
    else if (it.value === 'mod') out.mod = items[++i];
  }
  return out;
}

function* product(loops: Loop[], env: Env): Generator<Env> {
  if (!loops.length) { yield env; return; }
  const [first, ...more] = loops;
  let rows = first.values;
  if (first.bounds) {
    const [lo, hi] = first.bounds.map((b) => staticValue(substitute(b, env, ':for'), ':for'));
    rows = [];
    for (let k = lo; k <= hi; k++) rows.push([k]);
  }
  for (const row of rows) {
    const next = new Map(env);
    first.vars.forEach((v, k) => {
      const x = row[k];
      // An expression in an :each row is filled in with the outer loop variables, and becomes a number when it can.
      if (typeof x === 'object' && x.kind === 'list') {
        const filled = substitute(x, env, ':each');
        let value: Val = filled;
        try { value = staticValue(filled, ':each'); } catch { /* reads the position: keep the expression */ }
        next.set(v, value);
      } else if (typeof x === 'string' && env.has(x)) next.set(v, env.get(x)!); // an outer loop variable
      else next.set(v, x);
    });
    yield* product(more, next);
  }
}

/** Expands a family: yields the loop environment for each member that passes a static :where. */
function* family(loops: Loop[], whereC: SExpr | null, outer: Env, where: string): Generator<Env> {
  for (const env of product(loops, outer)) {
    if (whereC && staticValue(substitute(whereC, env, where), where) === 0) continue;
    yield env;
  }
}

function staticValue(f: SExpr, where: string): number {
  const fn = compileExpr(f, { read: () => null, dynamic: () => null }, where);
  return fn({ s: [], memo: new Float64Array(0), busy: new Uint8Array(0) });
}

// ---- expressions ----

const truth = (x: boolean) => (x ? 1 : 0);
const CHAINS: Record<string, true> = { '<': true, '>': true, '<=': true, '>=': true };
const EXTRA: Record<string, (a: number[]) => number> = {
  // Chains, as in Lisp: (<= a b c) is a <= b and b <= c. Day 10 found (<= a b c ...) silently checked only a <= b.
  '<': (a) => truth(a.every((v, i) => i === 0 || a[i - 1] < v)),
  '>': (a) => truth(a.every((v, i) => i === 0 || a[i - 1] > v)),
  '<=': (a) => truth(a.every((v, i) => i === 0 || a[i - 1] <= v)),
  '>=': (a) => truth(a.every((v, i) => i === 0 || a[i - 1] >= v)),
  not: ([a]) => truth(a === 0),
  // The guides have always listed pow and fact; day 11 found the rules language did not have them.
  pow: ([a, b]) => a ** b,
  fact: ([a]) => { if (!Number.isInteger(a) || a < 0) return NaN; let r = 1; for (let k = 2; k <= a; k++) r *= k; return r; },
  xor: (a) => a.reduce((p, q) => truth((p !== 0) !== (q !== 0)), 0),
};

/**
 * Every named operator a rule expression can call, for the design sheets (day 29: two red-team agents
 * wrote that there was no power operator; pow was there, but the sheet's hand-written list had
 * drifted from the code).
 */
export const RULE_OPERATORS: readonly string[] = [...new Set([...Object.keys(OPS), ...Object.keys(EXTRA), '%'])];

/** Two-argument operators without an array per call (day 16); each must agree with OPS and EXTRA. */
const BINARY: Record<string, (a: number, b: number) => number> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  mod: (x, y) => x - y * Math.floor(x / y),
  min: (a, b) => Math.min(a, b),
  max: (a, b) => Math.max(a, b),
  '<': (a, b) => (a < b ? 1 : 0),
  '>': (a, b) => (a > b ? 1 : 0),
  '<=': (a, b) => (a <= b ? 1 : 0),
  '>=': (a, b) => (a >= b ? 1 : 0),
};

interface Names {
  /** A fixed state or let name. */
  read(name: string): Compiled | null;
  /** A name with <...> left that reads the position: returns its reader. */
  dynamic(template: string, where: string): Compiled | null;
}

const REDUCERS: Record<string, { start: number; step: (acc: number, x: number) => number; empty?: number }> = {
  sum: { start: 0, step: (a, x) => a + x },
  count: { start: 0, step: (a, x) => a + truth(x !== 0) },
  all: { start: 1, step: (a, x) => truth(a !== 0 && x !== 0) },
  any: { start: 0, step: (a, x) => truth(a !== 0 || x !== 0) },
  min: { start: Infinity, step: (a, x) => Math.min(a, x), empty: NaN },
  max: { start: -Infinity, step: (a, x) => Math.max(a, x), empty: NaN },
};

/** Every reduction over a family, for the design sheets. */
export const RULE_REDUCTIONS: readonly string[] = Object.keys(REDUCERS);

/** A tuple ([a b ...]) compiles to several readers; a plain expression to one. */
function compileTuple(f: SExpr, names: Names, where: string): Compiled[] {
  if (f.kind === 'list' && f.open === '[' && f.items.some((x) => x.kind === 'keyword')) {
    // A family tuple: [p<k> :for k 1 12]
    const o = options(f.items, '[... :for ...]', ['for', 'each']);
    if (o.rest.length !== 1) throw new RuleError(`[expr :for ...] takes one expression in ${where}`);
    return [...product(o.loops, new Map())].map((env) => compileExpr(substitute(o.rest[0], env, where), names, where));
  }
  if (f.kind === 'list' && f.open === '[') return f.items.map((x) => compileExpr(x, names, where));
  return [compileExpr(f, names, where)];
}

function compileExpr(f: SExpr, names: Names, where: string): Compiled {
  switch (f.kind) {
    case 'number': { const v = f.value; return () => v; }
    case 'symbol': {
      const got = names.read(f.value);
      if (got) return got;
      const c = CONSTANTS[f.value];
      if (c !== undefined) return () => c;
      if (f.value.includes('<')) {
        const d = names.dynamic(f.value, where);
        if (d) return d;
      }
      throw new RuleError(`Unknown name '${f.value}' in ${where}`);
    }
    case 'list': {
      if (f.open === '[') throw new RuleError(`A tuple [...] can only be compared with = != or in, in ${where}`);
      const name = head(f);
      if (!name) throw new RuleError(`Expected (operator ...), got ${printForm(f)} in ${where}`);
      const raw = f.items.slice(1);
      if (raw.some((x) => x.kind === 'keyword' && (x.value === 'for' || x.value === 'each'))) return compileReduction(name, raw, names, where);
      if (name === 'if') {
        if (raw.length !== 3) throw new RuleError(`(if c a b) takes 3 arguments in ${where}`);
        const [c, a, b] = raw.map((x) => compileExpr(x, names, where));
        return (x) => (c(x) !== 0 ? a(x) : b(x));
      }
      if (name === '=' || name === '!=' || name === 'in') {
        const parts = raw.map((x) => compileTuple(x, names, where));
        if (parts.length < 2) throw new RuleError(`(${name} ...) takes at least 2 arguments in ${where}`);
        if (parts.some((p) => p.length !== parts[0].length)) throw new RuleError(`(${name} ...) compares tuples of different lengths in ${where}`);
        // One value on each side, the usual case: compare directly (day 16).
        if (parts[0].length === 1 && parts.length === 2) {
          const [[a], [b]] = parts;
          if (name === '!=') return (x) => (a(x) !== b(x) ? 1 : 0);
          return (x) => (a(x) === b(x) ? 1 : 0);
        }
        const eqAt = (x: Ctx, p: Compiled[], q: number[]) => p.every((e, k) => e(x) === q[k]);
        const [first, ...others] = parts;
        if (name === '!=') {
          if (others.length !== 1) throw new RuleError(`(!= a b) takes 2 arguments in ${where}`);
          return (x) => truth(!eqAt(x, others[0], first.map((e) => e(x))));
        }
        if (name === '=') return (x) => { const v = first.map((e) => e(x)); return truth(others.every((p) => eqAt(x, p, v))); };
        return (x) => { const v = first.map((e) => e(x)); return truth(others.some((p) => eqAt(x, p, v))); };
      }
      const args = raw.map((a) => compileExpr(a, names, where));
      if (name === 'cond') {
        if (args.length % 2 === 0) throw new RuleError(`(cond c1 v1 c2 v2 ... otherwise) takes an odd number of arguments in ${where}`);
        return (x) => {
          for (let i = 0; i + 1 < args.length; i += 2) if (args[i](x) !== 0) return args[i + 1](x);
          return args[args.length - 1](x);
        };
      }
      if (name === 'at') {
        if (args.length < 2) throw new RuleError(`(at i v0 v1 ...) takes an index and values in ${where}`);
        const [i, ...vals] = args;
        return (x) => {
          const k = i(x);
          if (!Number.isInteger(k) || k < 0 || k >= vals.length) throw new RuleError(`(at ${k} ...) is out of range 0..${vals.length - 1} in ${where}`);
          return vals[k](x);
        };
      }
      if (name === 'and') return (x) => { for (const a of args) if (a(x) === 0) return 0; return 1; };
      if (name === 'or') return (x) => { for (const a of args) if (a(x) !== 0) return 1; return 0; };
      // Day 50: % as in names, for mod. Three designers wrote it in an expression and got "Unknown operator".
      if (name === '%') {
        if (args.length !== 2) throw new RuleError(`'%' got ${args.length} argument(s) in ${where}`);
        const [a, b] = args, mod = BINARY.mod;
        return (x) => mod(a(x), b(x));
      }
      const fast = args.length === 2 ? BINARY[name] : undefined;
      if (fast) { const [a, b] = args; return (x) => fast(a(x), b(x)); }
      const extra = EXTRA[name];
      if (extra) return (x) => extra(args.map((a) => a(x)));
      const op = OPS[name];
      if (!op) throw new RuleError(`Unknown operator '${name}' in ${where}`);
      if (args.length < op.arity[0] || args.length > op.arity[1]) throw new RuleError(`'${name}' got ${args.length} argument(s) in ${where}`);
      if (args.length === 1) { const [a] = args; return (x) => op.eval([a(x)]); }
      return (x) => op.eval(args.map((a) => a(x)));
    }
    default:
      throw new RuleError(`Unexpected ${printForm(f)} in ${where}`);
  }
}

/** (sum e :for k 1 9 [:where c] [:else v]): :where may read the position; :else is the value of an empty min or max. */
function compileReduction(name: string, raw: SExpr[], names: Names, where: string): Compiled {
  if (name in CHAINS) {
    // (<= p<k> :for k 1 11): the members in order form a chain, so this says "sorted".
    const o = options(raw, `(${name} ...)`, ['for', 'each']);
    if (o.rest.length !== 1) throw new RuleError(`(${name} expr :for ...) takes one expression in ${where}`);
    const members = [...product(o.loops, new Map())].map((env) => compileExpr(substitute(o.rest[0], env, where), names, where));
    const chain = EXTRA[name];
    return (x) => chain(members.map((m) => m(x)));
  }
  const red = REDUCERS[name];
  if (!red) throw new RuleError(`(${name} ... :for ...) is not a reduction; use sum count all any min max, in ${where}`);
  const o = options(raw, `(${name} ...)`, ['for', 'each', 'where', 'else']);
  if (o.rest.length !== 1) throw new RuleError(`(${name} expr :for ...) takes one expression in ${where}`);
  const members: [Compiled, Compiled | null][] = [];
  for (const env of product(o.loops, new Map())) {
    const whereF = o.whereC ? substitute(o.whereC, env, where) : null;
    // A :where that reads only loop variables drops the member before its body is read, so
    // (sum c<i><j> :each [i j] [(- r 1) k] ... :where (>= i 1)) never builds c0... (day 11, 3 runs).
    if (whereF) { let fixed: number | null = null; try { fixed = staticValue(whereF, where); } catch { fixed = null; } if (fixed === 0) continue; }
    const body = compileExpr(substitute(o.rest[0], env, where), names, where);
    const cond = whereF ? compileExpr(whereF, names, where) : null;
    members.push([body, cond]);
  }
  const otherwise = o.otherwise ? compileExpr(o.otherwise, names, where) : null;
  const bodies = members.map((m) => m[0]);
  const conds = members.map((m) => m[1]);
  const step = red.step;
  return (x) => {
    let acc = red.start, any = false;
    for (let i = 0; i < bodies.length; i++) {
      const cond = conds[i];
      if (cond !== null && cond(x) === 0) continue;
      acc = step(acc, bodies[i](x));
      any = true;
    }
    if (!any && red.empty !== undefined) {
      if (otherwise) return otherwise(x);
      throw new RuleError(`(${name} ...) is empty and has no :else, in ${where}`);
    }
    return acc;
  };
}

/** For structure.ts: the members of a reduction's family, loop variables filled in. */
export function reductionMembers(raw: SExpr[]): { body: SExpr; where: SExpr | null; otherwise: SExpr | null }[] {
  const o = options(raw, 'reduction', ['for', 'each', 'where', 'else']);
  return [...product(o.loops, new Map())].map((env) => ({
    body: substitute(o.rest[0], env, 'reduction'),
    where: o.whereC ? substitute(o.whereC, env, 'reduction') : null,
    otherwise: o.otherwise,
  }));
}

/** For structure.ts: the members of a family tuple [e :for ...], or the items of a plain tuple. */
export function tupleItems(f: SExpr): SExpr[] | null {
  if (f.kind !== 'list' || f.open !== '[') return null;
  if (!f.items.some((x) => x.kind === 'keyword')) return f.items;
  const o = options(f.items, '[... :for ...]', ['for', 'each']);
  return [...product(o.loops, new Map())].map((env) => substitute(o.rest[0], env, '[...]'));
}

export const isReduction = (f: SExpr) => f.kind === 'list' && f.items.some((x) => x.kind === 'keyword' && (x.value === 'for' || x.value === 'each'));

// ---- the game form ----

export type Provided = Readonly<Record<string, number>>;

/**
 * Reads the (param ...) forms and puts each value into the rest of the game: a symbol that is a
 * param's name becomes its number, also inside <...> and after ^ in a move sequence.
 */
function bindParams(body: SExpr[], provided: Provided): { body: SExpr[]; params: RuleGame['params'] } {
  const params: RuleGame['params'] = [];
  const values = new Map<string, number>();
  const rest: SExpr[] = [];
  for (const f of body) {
    if (head(f) !== 'param') { rest.push(f); continue; }
    const items = (f as List).items.slice(1);
    for (let i = 0; i < items.length; i++) {
      const n = items[i];
      if (n.kind !== 'symbol' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n.value)) throw new RuleError(`(param ...) takes names, each with an optional default: (param m 12 n)`);
      if (values.has(n.value)) throw new RuleError(`(param ${n.value}) is declared twice`);
      const d = items[i + 1];
      const def = d && d.kind !== 'symbol' ? (i++, staticNumber(substituteParams(d, values))) : null;
      if (d && d.kind !== 'symbol' && def === null) throw new RuleError(`The default of (param ${n.value} ...) must be a number`);
      const given = Object.hasOwn(provided, n.value);
      const v = given ? provided[n.value] : def;
      if (v === null || v === undefined) throw new RuleError(`The game needs (param ${n.value}) and has no default: provide it, as in --set ${n.value}=3`);
      if (!Number.isFinite(v)) throw new RuleError(`${n.value}=${v} is not a number`);
      values.set(n.value, v);
      params.push({ name: n.value, value: v, given });
    }
  }
  for (const k of Object.keys(provided)) if (!values.has(k)) throw new RuleError(`--set ${k}=...: the game has no (param ${k})${values.size ? `; its params are ${[...values.keys()].join(' ')}` : ''}`);
  if (!values.size) return { body, params };
  for (const f of rest) checkNotLoopVar(f, values);
  return { body: rest.map((f) => substituteParams(f, values)), params };
}

function checkNotLoopVar(f: SExpr, values: Map<string, number>) {
  if (f.kind !== 'list') return;
  f.items.forEach((x, i) => {
    const prev = f.items[i - 1];
    const isVar = x.kind === 'symbol' && values.has(x.value) && ((prev?.kind === 'keyword' && prev.value === 'for') || (i === 1 && head(f) === 'for'));
    if (isVar) throw new RuleError(`'${(x as { value: string }).value}' is a (param ...) and cannot also be a loop variable`);
    checkNotLoopVar(x, values);
  });
}

function substituteParams(f: SExpr, values: Map<string, number>): SExpr {
  if (f.kind === 'symbol') {
    const v = values.get(f.value);
    if (v !== undefined) return { ...f, kind: 'number', value: v } as SExpr;
    let text = f.value.replace(/<([^<>]*)>/g, (_w, b: string) => `<${b.replace(IDENT, (id) => (values.has(id) ? String(values.get(id)) : id))}>`);
    text = text.replace(/\^([A-Za-z_][A-Za-z0-9_]*)$/, (w, id: string) => (values.has(id) ? `^${values.get(id)}` : w));
    return text === f.value ? f : { ...f, value: text };
  }
  if (f.kind === 'list') return { ...f, items: f.items.map((x) => substituteParams(x, values)) };
  return f;
}

/**
 * Day 32: lets with arguments. `(let (dist a b) (abs (- a b)))` defines a function; `(dist x y)`
 * anywhere in the game stands for its body with the arguments put in. Three agents asked for it: a
 * pattern used for both axes, or in every assignment of a move, had to be written out each time.
 * Functions are expanded before anything else is read, so they cost nothing when the game runs.
 */
/**
 * A function's body with its arguments put in. Inside a built name an argument stays an index, as
 * in (let (cell i) b<i>): (cell p) is b<p>, the cell p points at, and (cell 3) is b3 (day 34: the
 * first version left b<i> unknown).
 */
function putArgs(f: SExpr, args: Map<string, SExpr>, fn: string): SExpr {
  if (f.kind === 'symbol') {
    const a = args.get(f.value);
    if (a) return a;
    if (!f.value.includes('<')) return f;
    // Every identifier inside a <...> part, nested parts included (day 49: only the innermost were filled).
    let value = '', depth = 0;
    for (let i = 0; i < f.value.length;) {
      const ch = f.value[i];
      if (ch === '<') depth++;
      if (ch === '>') depth--;
      const m = depth > 0 && /[A-Za-z_]/.test(ch) && !/[A-Za-z0-9_]/.test(f.value[i - 1] ?? '') ? /^[A-Za-z_][A-Za-z0-9_]*/.exec(f.value.slice(i)) : null;
      if (!m) { value += ch; i++; continue; }
      const id = m[0], x = args.get(id);
      i += id.length;
      if (!x) { value += id; continue; }
      const text = asInfix(x);
      if (text === null) throw new RuleError(`In (${fn} ...), ${id} is used inside ${f.value}, so it must be given a number, a name, or + - * mod of those, not ${printForm(x)}`);
      value += text;
    }
    return { ...f, value };
  }
  if (f.kind === 'list') return { ...f, items: f.items.map((x) => putArgs(x, args, fn)) };
  return f;
}

/** Arithmetic written as a form, in the infix of <...>: (mod (+ p 1) 9) is ((p+1)%9). Null if it is not + - * mod. */
function asInfix(x: SExpr): string | null {
  if (x.kind === 'number') return x.value < 0 ? `(${x.value})` : String(x.value);
  if (x.kind === 'symbol') return /^[A-Za-z_]/.test(x.value) ? x.value : null;
  const h = head(x);
  if (x.kind !== 'list' || !h) return null;
  const args = x.items.slice(1).map(asInfix);
  if (!args.length || args.some((a) => a === null)) return null;
  if (h === '-' && args.length === 1) return `(-${args[0]})`;
  const op = ({ '+': '+', '-': '-', '*': '*', mod: '%', '%': '%' } as Record<string, string>)[h];
  if (!op || ((h === 'mod' || h === '%') && args.length !== 2)) return null;
  return `(${args.join(op)})`;
}

/** Forms the compiler reads itself, which a function may not be named. */
const SPECIAL = new Set(['if', 'cond', 'and', 'or', 'in', 'at', '=', '!=', 'for', 'state', 'let', 'won', 'move', 'law', 'param', 'game']);

function expandFunctions(body: SExpr[]): SExpr[] {
  const fns = new Map<string, { params: string[]; body: SExpr }>();
  const rest: SExpr[] = [];
  for (const f of body) {
    const sig = f.kind === 'list' && head(f) === 'let' ? f.items[1] : undefined;
    if (!sig || sig.kind !== 'list' || sig.open !== '(') { rest.push(f); continue; }
    const items = (f as List).items;
    if (items.length !== 3) throw new RuleError(`(let (name arg ...) expr) defines one function, with no :for: ${printForm(f)}`);
    const [name, ...args] = sig.items;
    if (name?.kind !== 'symbol' || args.some((x) => x.kind !== 'symbol')) throw new RuleError(`A function is (let (name arg ...) expr) with plain names: ${printForm(sig)}`);
    const ps = args.map((x) => (x as { value: string }).value);
    if (new Set(ps).size !== ps.length) throw new RuleError(`Function ${name.value} names an argument twice`);
    if (fns.has(name.value) || name.value in OPS || name.value in EXTRA || name.value in REDUCERS || SPECIAL.has(name.value)) throw new RuleError(`Function name ${name.value} is taken`);
    fns.set(name.value, { params: ps, body: items[2] });
  }
  if (!fns.size) return body;
  const expand = (f: SExpr, depth: number): SExpr => {
    if (f.kind !== 'list') return f;
    const items = f.items.map((x) => expand(x, depth));
    const h = f.open === '(' && items[0]?.kind === 'symbol' ? fns.get(items[0].value) : undefined;
    if (!h) return { ...f, items };
    const name = (items[0] as { value: string }).value;
    if (depth > 32) throw new RuleError(`Function ${name} calls itself too deeply`);
    if (items.length - 1 !== h.params.length) throw new RuleError(`(${name} ...) takes ${h.params.length} argument${h.params.length === 1 ? '' : 's'}, got ${items.length - 1}`);
    const args = new Map(h.params.map((p, i) => [p, items[i + 1]]));
    return expand(putArgs(h.body, args, name), depth + 1);
  };
  return rest.map((f) => expand(f, 0));
}

/** `check`: read every let and try every move at the start, to fail early (off for `rules rule`, whose rule may have no value at the start). */
export function parseRuleGame(source: string, provided: Provided = {}, check = true): RuleGame {
  const forms = readForms(source);
  const game = forms.find((f) => head(f) === 'game') as List | undefined;
  if (!game) throw new RuleError('A rule game is one (game name ...) form');
  const name = game.items[1]?.kind === 'symbol' ? game.items[1].value : 'game';
  const bound = bindParams(game.items.slice(game.items[1]?.kind === 'symbol' ? 2 : 1).filter((f) => f.kind !== 'string'), provided);
  const params = bound.params;
  const body = expandFunctions(bound.body);
  const names: string[] = [];
  const startForms: SExpr[] = [];
  const modForms: (SExpr | null)[] = [];
  const letForms: [string, SExpr][] = [];
  const moveForms: List[] = [];
  const lawForms: List[] = [];
  const empty: Env = new Map();
  const FAMILY = ['for', 'each', 'where', 'dirs'];

  for (const f of body) {
    const h = head(f);
    if (!h) throw new RuleError(`Unexpected ${printForm(f)} in (game ...)`);
    const items = (f as List).items.slice(1);
    if (h === 'state') {
      const o = options(items, '(state ...)', [...FAMILY, 'mod']);
      if (o.rest.length % 2) throw new RuleError('(state ...) takes name value pairs');
      const members = [...family(o.loops, o.whereC, empty, '(state ...)')];
      const first: string[] = [];
      members.forEach((env, member) => {
        for (let i = 0; i < o.rest.length; i += 2) {
          const n = o.rest[i];
          if (n.kind !== 'symbol') throw new RuleError(`In (state ...), expected a name, got ${printForm(n)}`);
          const nm = expandName(namePrefix(n.value, env), env, '(state ...)');
          if (nm.includes('<')) throw new RuleError(`State name ${nm} uses a name that is not a loop variable`);
          // Day 50: a name that no loop variable changes is declared once, by the first member:
          // (state m 0 p<k> 0 :for k 0 8). Five designers wanted this and paid a form of its own for it.
          if (member === 0) first[i] = nm;
          else if (nm === first[i]) continue;
          if (names.includes(nm)) throw new RuleError(`State '${nm}' is named twice`);
          names.push(nm);
          // A list of values gives one to each member of the family, in order: (state c<r><k> [1 0 ...] :for r 1 2 k 1 2).
          const v = o.rest[i + 1];
          if (v?.kind === 'list' && v.open === '[') {
            if (v.items.length !== members.length) throw new RuleError(`(state ${n.value} [...]) has ${v.items.length} values for ${members.length} names`);
            startForms.push(substitute(v.items[member], env, '(state ...)'));
          } else startForms.push(substitute(v, env, '(state ...)'));
          modForms.push(o.mod);
        }
      });
    } else if (h === 'let' || h === 'won') {
      const o = options(items, `(${h} ...)`, FAMILY);
      const parts = h === 'won' ? [{ kind: 'symbol', value: 'won', line: f.line, column: f.column } as SExpr, ...o.rest] : o.rest;
      if (h === 'won' && o.rest.length !== 1) throw new RuleError(`(won ...) takes one expression; join several with (and ...)`);
      if (parts.length % 2) throw new RuleError(`(${h} ...) takes name expression pairs`);
      for (const env of family(o.loops, o.whereC, empty, `(${h} ...)`)) {
        for (let i = 0; i < parts.length; i += 2) {
          const n = parts[i];
          if (n.kind !== 'symbol') throw new RuleError(`In (let ...), expected a name, got ${printForm(n)}`);
          const nm = expandName(namePrefix(n.value, env), env, '(let ...)');
          if (nm.includes('<')) throw new RuleError(`Let name ${nm} uses a name that is not a loop variable`);
          letForms.push([nm, substitute(parts[i + 1], env, '(let ...)')]);
        }
      }
    } else if (h === 'move') moveForms.push(f as List);
    else if (h === 'law') lawForms.push(f as List);
    else throw new RuleError(`(${h} ...) is not a rule-game form (param state let won move law)`);
  }
  if (!names.length) throw new RuleError('A rule game needs (state name value ...)');
  const lets = letForms.map(([n]) => n);
  for (const n of lets) if (names.includes(n)) throw new RuleError(`'${n}' is both a state and a let`);
  if (new Set(lets).size !== lets.length) throw new RuleError('A let name is defined twice');

  const letCode: Compiled[] = [];
  const read = (n: string): Compiled | null => {
    const k = names.indexOf(n);
    if (k >= 0) return (c) => c.s[k];
    const j = lets.indexOf(n);
    if (j >= 0) {
      return (c) => {
        const m = c.memo[j];
        if (!Number.isNaN(m)) return m;
        if (c.busy[j]) throw new RuleError(`(let ${n} ...) depends on itself`);
        c.busy[j] = 1;
        const v = letCode[j](c);
        c.busy[j] = 0;
        c.memo[j] = v;
        return v;
      };
    }
    return null;
  };
  /**
   * Splits a template like t<b+1><c> into its fixed text and the numbers its <...> parts take in a
   * position. Null if a <...> reads a name that is not a state or let.
   */
  const templateParts = (template: string, where: string): { text: string[]; at: ((c: Ctx) => number)[] } | null => {
    const text: string[] = [];
    const at: ((c: Ctx) => number)[] = [];
    let last = 0;
    for (const [from, to] of outerParts(template)) {
      text.push(template.slice(last, from));
      // Day 39: a part may itself hold built names that read the position, x<(k+x<k>)%10>.
      const readers = new Map<string, Compiled>();
      let body = '';
      let i = from + 1;
      for (const [a, b] of namesIn(template, from + 1, to)) {
        const nm = template.slice(a, b);
        const r = nm.includes('<') ? (read(nm) ?? scope.dynamic(nm, where)) : read(nm);
        if (!r) return null;
        const key = `_n${readers.size}`;
        readers.set(key, r);
        body += template.slice(i, a) + key;
        i = b;
      }
      body += template.slice(i, to);
      const f = compileInfix(body, where);
      at.push((c) => f((id) => readers.get(id)!(c)));
      last = to + 1;
    }
    text.push(template.slice(last));
    return { text, at };
  };
  const scope: Names = {
    read,
    dynamic(template, where) {
      const parts = templateParts(template, where);
      if (!parts) return null;
      const { text, at } = parts;
      const nameOf = (vals: number[]) => text.map((t, i) => (i < vals.length ? t + String(vals[i]) : t)).join('');
      const reader = (n: string) => {
        const r = read(n);
        if (!r) throw new RuleError(`${template} names '${n}', which is not a state or let, in ${where}`);
        return r;
      };
      // Readers by the number(s) inside <...>, so a position builds no name string (day 16).
      if (at.length === 1) {
        const byNumber = new Map<number, Compiled>();
        const a = at[0];
        return (c) => {
          const v = a(c);
          let r = byNumber.get(v);
          if (r === undefined) { r = reader(nameOf([v])); byNumber.set(v, r); }
          return r(c);
        };
      }
      const byKey = new Map<string, Compiled>();
      return (c) => {
        const vals = at.map((a) => a(c));
        const key = vals.join(',');
        let r = byKey.get(key);
        if (r === undefined) { r = reader(nameOf(vals)); byKey.set(key, r); }
        return r(c);
      };
    },
  };
  letForms.forEach(([n, e]) => letCode.push(compileExpr(e, scope, `(let ${n} ...)`)));
  const mods = modForms.map((f, k) => {
    if (!f) return 0;
    const m = staticValue(f, `(state ${names[k]} ... :mod)`);
    if (!Number.isInteger(m) || m < 1) throw new RuleError(`:mod on (state ${names[k]} ...) must be a whole number above 0`);
    return m;
  });
  const start = startForms.map((f, k) => {
    const v = staticValue(f, `(state ${names[k]} ...)`);
    return mods[k] ? ((v % mods[k]) + mods[k]) % mods[k] : v;
  });

  const moves: MoveDef[] = [];
  for (const f of moveForms) {
    const items = f.items.slice(1);
    const nameForm = items[0];
    if (nameForm?.kind !== 'symbol') throw new RuleError('(move name ...) needs a name first');
    const o = options(items.slice(1), `(move ${nameForm.value} ...)`, [...FAMILY, 'if']);
    for (const env of family(o.loops, o.whereC, empty, `(move ${nameForm.value} ...)`)) {
      const mname = expandName(namePrefix(nameForm.value, env), env, '(move ...)');
      if (mname.includes('<')) throw new RuleError(`Move name ${mname} uses a name that is not a loop variable`);
      const where = `(move ${mname} ...)`;
      const assigns: [Target, Compiled][] = [];
      const srcAssigns: [string, SExpr][] = [];
      const addAssigns = (list: SExpr[], env2: Env) => {
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          if (head(it) === 'for') {
            // Outer loop variables are filled in first, so a bound may be one or an expression of them:
            // (for k 1 j ...) or (for i (- k 1) (+ k 1) ...) inside a family over j or k (day 20, 2 of 3 runs).
            const xs = (it as List).items.slice(1);
            for (let t = 0; t + 2 < xs.length && xs[t].kind === 'symbol'; t += 3) {
              for (const b of [t + 1, t + 2]) if (xs[b].kind === 'symbol' || xs[b].kind === 'list') xs[b] = substitute(xs[b], env2, where);
              if (staticNumber(xs[t + 1]) === null || staticNumber(xs[t + 2]) === null) break;
            }
            const [loops, j] = rangeLoops(xs, 0);
            const rest = options(xs.slice(j), `(for ...) in ${where}`, ['where', 'each', 'for', 'dirs']);
            loops.push(...rest.loops);
            if (!loops.length) {
              const bad = [xs[1], xs[2]].find((x) => x !== undefined && staticNumber(x) === null);
              throw new RuleError(`(for name low high ... name expr ...) or (for :each [v ...] [x ...] ... name expr ...) in ${where}${bad ? `: the bound ${printForm(bad)} is not a number here (a bound may use numbers, params and the loop variables outside this for)` : ''}`);
            }
            for (const e3 of family(loops, rest.whereC, env2, `(for ...) in ${where}`)) addAssigns(rest.rest, e3);
            continue;
          }
          const target = it, value = list[i + 1];
          i++;
          if (target.kind !== 'symbol' || value === undefined) throw new RuleError(`${where} takes name expression pairs after its options`);
          const bound = env2.get(target.value);
          const tn = typeof bound === 'string' ? bound : expandName(namePrefix(target.value, env2), env2, where);
          const valueSrc = substitute(value, env2, where);
          const code = compileExpr(valueSrc, scope, where);
          srcAssigns.push([tn, valueSrc]);
          if (tn.includes('<')) {
            const parts = templateParts(tn, where);
            if (!parts) throw new RuleError(`${where}: cannot read the name ${tn}`);
            const { text, at } = parts;
            // State index by the number(s) inside <...>, found once each (day 16: a name and a search of every name per move).
            const byKey = new Map<string, number>();
            assigns.push([(c) => {
              const vals = at.map((f) => f(c));
              const key = vals.length === 1 ? String(vals[0]) : vals.join(',');
              let k = byKey.get(key);
              if (k === undefined) {
                const n = text.map((t, j) => (j < vals.length ? t + String(vals[j]) : t)).join('');
                k = names.indexOf(n);
                if (k < 0) throw new RuleError(`${where} sets '${n}', which is not a state name`);
                byKey.set(key, k);
              }
              return k;
            }, code]);
            continue;
          }
          const k = names.indexOf(tn);
          if (k < 0) throw new RuleError(`${where} sets '${tn}', which is not a state name`);
          if (assigns.some(([q]) => q === k)) throw new RuleError(`${where} sets '${tn}' twice`);
          assigns.push([k, code]);
        }
      };
      addAssigns(o.rest, env);
      if (moves.some((m) => m.name === mname)) throw new RuleError(`Move '${mname}' is defined twice`);
      const guardSrc = o.guard ? substitute(o.guard, env, where) : null;
      moves.push({ name: mname, guard: guardSrc ? compileExpr(guardSrc, scope, where) : null, assigns, src: { guard: guardSrc, assigns: srcAssigns } });
    }
  }
  if (!moves.length) throw new RuleError('A rule game needs at least one (move ...)');

  const moveNames = new Set(moves.map((m) => m.name));
  const seq = (f: SExpr | undefined, where: string): string[] => {
    if (!f || f.kind !== 'list') throw new RuleError(`${where} takes two lists of moves`);
    return expandSequence(f.items, moveNames, where);
  };
  const laws: Law[] = [];
  for (const f of lawForms) {
    const items = f.items.slice(1);
    const lname = items[0]?.kind === 'symbol' ? items[0].value : `law${laws.length + 1}`;
    const rest = items[0]?.kind === 'symbol' ? items.slice(1) : items;
    const o = options(rest, `(law ${lname} ...)`, FAMILY);
    for (const env of family(o.loops, o.whereC, empty, `(law ${lname} ...)`)) {
      const ln = expandName(lname, env, '(law ...)');
      const where = `(law ${ln} ...)`;
      laws.push({ name: ln, left: seq(substitute(o.rest[0], env, where), where), right: seq(substitute(o.rest[1], env, where), where) });
    }
  }
  const g: RuleGame = { name, names, start, lets, moves, laws, source, read, letSrc: new Map(letForms), mods, params, compile: (f) => compileExpr(f, scope, 'expression') };
  // Fail early on bad arithmetic and unknown names: read every let and try every move once.
  if (!check) return g;
  const ctx = context(g, start);
  lets.forEach((n) => read(n)!(ctx));
  for (const m of moves) applyMove(g, start, m.name);
  return g;
}

/**
 * A move sequence with repetition: `r^12` repeats a move, `(s r)^11` a group of moves
 * (written as a list followed by the symbol `^11`).
 */
function expandSequence(items: SExpr[], moves: Set<string>, where: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    let body: string[];
    if (it.kind === 'list') body = expandSequence(it.items, moves, where);
    else if (it.kind === 'symbol') {
      const m = /^(.*?)\^(\d+)$/.exec(it.value);
      if (m && m[1]) {
        if (!moves.has(m[1])) throw new RuleError(`${where}: '${m[1]}' is not a move`);
        out.push(...Array(Number(m[2])).fill(m[1]));
        continue;
      }
      if (!moves.has(it.value)) throw new RuleError(`${where}: '${it.value}' is not a move`);
      body = [it.value];
    } else throw new RuleError(`${where}: '${printForm(it)}' is not a move`);
    const next = items[i + 1];
    const rep = next?.kind === 'symbol' ? /^\^(\d+)$/.exec(next.value) : null;
    if (rep) { i++; for (let k = 0; k < Number(rep[1]); k++) out.push(...body); } else out.push(...body);
  }
  return out;
}

/** Reads a move sequence typed on the command line: "a b a", "r^12", "(s r)^11", "-" for none. */
export function parseSequence(g: RuleGame, text: string): string[] {
  const t = text.trim();
  if (!t || t === '-') return [];
  const forms = readForms(`(${t.replace(/,/g, ' ').replace(/\)\s*\^/g, ') ^')})`);
  return expandSequence((forms[0] as List).items, new Set(g.moves.map((m) => m.name)), `"${t}"`);
}

function context(g: RuleGame, s: readonly number[]): Ctx {
  return { s, memo: new Float64Array(g.lets.length).fill(NaN), busy: new Uint8Array(g.lets.length) };
}

/** A number from an expression that reads no position, or null. */
export function staticNumber(f: SExpr): number | null {
  try { return staticValue(f, 'expression'); } catch { return null; }
}

/** Evaluates a compiled expression in a position. */
export const evaluateIn = (g: RuleGame, s: readonly number[], fn: Compiled) => fn(context(g, s));

/** The value of a state or let name in a position. */
export function valueOf(g: RuleGame, s: readonly number[], name: string): number {
  const k = g.names.indexOf(name);
  if (k >= 0) return s[k];
  const fn = g.read(name);
  if (!fn) throw new RuleError(`No state or let named '${name}'`);
  return fn(context(g, s));
}

const moveIndex = new WeakMap<RuleGame, Map<string, MoveDef>>();
/** Every move's result from one position, reading its lets once (day 13: lets were recomputed for each move). */
export function successors(g: RuleGame, s: readonly number[], moves?: readonly string[]): number[][] {
  const ctx = context(g, s);
  if (!moves) return g.moves.map((m) => apply(g, m, s, ctx));
  return moves.map((m) => applyMove(g, s, m, ctx));
}

const varyingCache = new WeakMap<RuleGame, number[]>();
/**
 * The state columns some move can set. Every other column keeps its start value in every reachable
 * position, so searches need not store or compare it. All columns when a move sets a name it
 * computes (d<t<a>>), since that could be any of them.
 */
export function varying(g: RuleGame): number[] {
  let v = varyingCache.get(g);
  if (v) return v;
  const set = new Set<number>();
  let all = false;
  for (const m of g.moves) for (const [t] of m.assigns) { if (typeof t === 'number') set.add(t); else all = true; }
  v = all ? g.names.map((_, i) => i) : [...set].sort((a, b) => a - b);
  varyingCache.set(g, v);
  return v;
}

export function applyMove(g: RuleGame, s: readonly number[], move: string, shared?: Ctx): number[] {
  let idx = moveIndex.get(g);
  if (!idx) { idx = new Map(g.moves.map((m) => [m.name, m])); moveIndex.set(g, idx); }
  const m = idx.get(move);
  if (!m) throw new RuleError(`No move '${move}'`);
  return apply(g, m, s, shared ?? context(g, s));
}

function apply(g: RuleGame, m: MoveDef, s: readonly number[], ctx: Ctx): number[] {
  if (m.guard && m.guard(ctx) === 0) return s as number[];
  const n = m.assigns.length;
  if (n === 0) return s as number[];
  // Every value is read in the old position before any is written (simultaneous assignment).
  const targets = new Array<number>(n);
  const vals = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const t = m.assigns[i][0];
    targets[i] = typeof t === 'number' ? t : t(ctx);
    vals[i] = m.assigns[i][1](ctx);
  }
  // Day 45: two names built from the position that land on the same cell are written in order, the later
  // one winning: swapping a cell with itself (p<b> p<j> p<j> 8 with j = b) is then what a player expects.
  // A name written out twice in the rules is still an error, found when the game is read.
  const out = s.slice();
  for (let i = 0; i < n; i++) {
    const k = targets[i], v = vals[i];
    if (!Number.isFinite(v)) throw new RuleError(`'${g.names[k]}' became ${v} after ${m.name}`);
    // Values are floating point: past 2^53 whole numbers are no longer exact, so say so rather than drift (day 11).
    if (Math.abs(v) > Number.MAX_SAFE_INTEGER && Number.isInteger(v)) throw new RuleError(`'${g.names[k]}' became ${v} after ${m.name}, past 2^53, where whole numbers stop being exact; use a formula (sweep --expect, rules eval) for numbers this large`);
    const mod = g.mods[k];
    out[k] = mod ? ((v % mod) + mod) % mod : v;
  }
  return out;
}
