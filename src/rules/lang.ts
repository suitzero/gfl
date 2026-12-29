/**
 * GFL rule games: turn-based games as named moves over a few numbers.
 *
 *   (game hanoi
 *     (state d1 1 d2 1 d3 1)                       ; names and starting values
 *     (let free1 (and (!= d1 1) (!= d2 1)))         ; derived names, from the current position
 *     (move m12 :if ... d1 2)                       ; a named move: a guard, then simultaneous assignments
 *     (move m<a><b> :for a 1 3 b 1 3 :where (!= a b) ...)   ; a family of moves
 *     (won (= d1 d2 d3 3))
 *     (law undo (m12 m21) ()))                       ; two move sequences that always do the same thing
 *
 * Every frustration in day 1's friction log that showed up in two or more games
 * has a form here (docs/rules.md):
 *   - moves have names, and a move's assignments happen at once, so a swap is `p1 p2 p2 p1`;
 *   - `let` names are computed from the current position whenever they are read, so they serve
 *     as local names inside moves and as observed values (`won` is a `let`) that never lag;
 *   - `:for` makes families of names, moves, lets and assignments; `c<r><c>` builds a name from
 *     loop variables, with + - * inside the brackets (`t<k+3>`), and `:where` filters the family;
 *   - `law` states that two move sequences end in the same position from every reachable one;
 *     `gfl rules laws` checks it and `gfl rules ask` answers the designer's questions;
 *   - `cond`, `!=`, `xor`; no picture is needed.
 * A move whose guard is false changes nothing, and so does a move to a name not assigned.
 */
import { readForms, type List, type SExpr } from '../gfl/reader';
import { OPS, CONSTANTS } from '../gfl/expr';
import { printForm } from '../game/cart';

export class RuleError extends Error {}

export interface MoveDef { name: string; guard: Compiled | null; assigns: [number, Compiled][] }
export interface Law { name: string; left: string[]; right: string[] }

interface Ctx { s: readonly number[]; memo: Float64Array; busy: Uint8Array }
export type Compiled = (c: Ctx) => number;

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
}

const head = (f: SExpr) => (f.kind === 'list' && f.items[0]?.kind === 'symbol' ? f.items[0].value : null);

// ---- families: loop variables and name templates ----

type Env = Map<string, number>;

/** Evaluates the tiny infix language inside <...>: names, integers, + - *. */
function infix(text: string, env: Env, where: string): number {
  const toks = text.match(/[A-Za-z_][A-Za-z0-9_]*|\d+|[-+*]/g);
  if (!toks || toks.join('') !== text.replace(/\s/g, '')) throw new RuleError(`Cannot read <${text}> in ${where}`);
  let i = 0;
  const atom = (): number => {
    const t = toks[i++];
    if (t === '-') return -atom();
    if (/^\d+$/.test(t)) return Number(t);
    const v = env.get(t);
    if (v === undefined) throw new RuleError(`'${t}' in <${text}> is not a loop variable (${where})`);
    return v;
  };
  const term = (): number => { let v = atom(); while (toks[i] === '*') { i++; v *= atom(); } return v; };
  let v = term();
  while (toks[i] === '+' || toks[i] === '-') { const op = toks[i++]; const w = term(); v = op === '+' ? v + w : v - w; }
  return v;
}

function expandName(name: string, env: Env, where: string): string {
  return name.replace(/<([^<>]*)>/g, (_, body: string) => String(infix(body, env, where)));
}

/** Substitutes loop variables (as numbers) and fills name templates. */
function substitute(f: SExpr, env: Env, where: string): SExpr {
  if (f.kind === 'symbol') {
    const v = env.get(f.value);
    if (v !== undefined) return { ...f, kind: 'number', value: v };
    if (f.value.includes('<')) return { ...f, value: expandName(f.value, env, where) };
    return f;
  }
  if (f.kind === 'list') return { ...f, items: f.items.map((x) => substitute(x, env, where)) };
  return f;
}

/** Splits `:for v lo hi ... :where c :if g` off the front of a form's arguments. */
function options(items: SExpr[], where: string, allowed: string[]): { rest: SExpr[]; loops: [string, number, number][]; whereC: SExpr | null; guard: SExpr | null } {
  const rest: SExpr[] = [];
  const loops: [string, number, number][] = [];
  let whereC: SExpr | null = null, guard: SExpr | null = null;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.kind !== 'keyword') { rest.push(it); continue; }
    if (!allowed.includes(it.value)) throw new RuleError(`:${it.value} is not allowed in ${where}`);
    if (it.value === 'for') {
      let j = i + 1;
      while (j + 2 < items.length + 0 && items[j]?.kind === 'symbol' && items[j + 1]?.kind === 'number' && items[j + 2]?.kind === 'number') {
        loops.push([(items[j] as { value: string }).value, (items[j + 1] as { value: number }).value, (items[j + 2] as { value: number }).value]);
        j += 3;
      }
      if (j === i + 1) throw new RuleError(`:for takes name low high ... (inclusive) in ${where}`);
      i = j - 1;
    } else if (it.value === 'where') whereC = items[++i];
    else if (it.value === 'if') guard = items[++i];
    else if (it.value === 'else') rest.push(it);
  }
  return { rest, loops, whereC, guard };
}

function* product(loops: [string, number, number][], env: Env): Generator<Env> {
  if (!loops.length) { yield env; return; }
  const [[v, lo, hi], ...more] = loops;
  for (let k = lo; k <= hi; k++) yield* product(more, new Map(env).set(v, k));
}

/** Expands a family: yields the loop environment for each member that passes :where. */
function* family(loops: [string, number, number][], whereC: SExpr | null, outer: Env, where: string): Generator<Env> {
  for (const env of product(loops, outer)) {
    if (whereC && staticValue(substitute(whereC, env, where), where) === 0) continue;
    yield env;
  }
}

function staticValue(f: SExpr, where: string): number {
  const fn = compileExpr(f, () => null, where);
  return fn({ s: [], memo: new Float64Array(0), busy: new Uint8Array(0) });
}

// ---- expressions ----

const truth = (x: boolean) => (x ? 1 : 0);
const EXTRA: Record<string, (a: number[]) => number> = {
  '<': ([a, b]) => truth(a < b),
  '>': ([a, b]) => truth(a > b),
  '<=': ([a, b]) => truth(a <= b),
  '>=': ([a, b]) => truth(a >= b),
  '=': (a) => truth(a.every((x) => x === a[0])),
  '!=': ([a, b]) => truth(a !== b),
  and: (a) => truth(a.every((x) => x !== 0)),
  or: (a) => truth(a.some((x) => x !== 0)),
  not: ([a]) => truth(a === 0),
  xor: (a) => a.reduce((p, q) => truth((p !== 0) !== (q !== 0)), 0),
};

type Lookup = (name: string) => Compiled | null;

function compileExpr(f: SExpr, lookup: Lookup, where: string): Compiled {
  switch (f.kind) {
    case 'number': { const v = f.value; return () => v; }
    case 'symbol': {
      const got = lookup(f.value);
      if (got) return got;
      const c = CONSTANTS[f.value];
      if (c !== undefined) return () => c;
      throw new RuleError(`Unknown name '${f.value}' in ${where}`);
    }
    case 'list': {
      const name = head(f);
      if (!name || f.open !== '(') throw new RuleError(`Expected (operator ...), got ${printForm(f)} in ${where}`);
      const args = f.items.slice(1).map((a) => compileExpr(a, lookup, where));
      if (name === 'if') {
        if (args.length !== 3) throw new RuleError(`(if c a b) takes 3 arguments in ${where}`);
        const [c, a, b] = args;
        return (x) => (c(x) !== 0 ? a(x) : b(x));
      }
      if (name === 'cond') {
        if (args.length % 2 === 0) throw new RuleError(`(cond c1 v1 c2 v2 ... otherwise) takes an odd number of arguments in ${where}`);
        return (x) => {
          for (let i = 0; i + 1 < args.length; i += 2) if (args[i](x) !== 0) return args[i + 1](x);
          return args[args.length - 1](x);
        };
      }
      if (name === 'and') return (x) => truth(args.every((a) => a(x) !== 0));
      if (name === 'or') return (x) => truth(args.some((a) => a(x) !== 0));
      const extra = EXTRA[name];
      if (extra) return (x) => extra(args.map((a) => a(x)));
      const op = OPS[name];
      if (!op) throw new RuleError(`Unknown operator '${name}' in ${where}`);
      if (args.length < op.arity[0] || args.length > op.arity[1]) throw new RuleError(`'${name}' got ${args.length} argument(s) in ${where}`);
      return (x) => op.eval(args.map((a) => a(x)));
    }
    default:
      throw new RuleError(`Unexpected ${printForm(f)} in ${where}`);
  }
}

// ---- the game form ----

export function parseRuleGame(source: string): RuleGame {
  const forms = readForms(source);
  const game = forms.find((f) => head(f) === 'game') as List | undefined;
  if (!game) throw new RuleError('A rule game is one (game name ...) form');
  const name = game.items[1]?.kind === 'symbol' ? game.items[1].value : 'game';
  const body = game.items.slice(game.items[1]?.kind === 'symbol' ? 2 : 1).filter((f) => f.kind !== 'string');
  const names: string[] = [];
  const start: number[] = [];
  const letForms: [string, SExpr][] = [];
  const moveForms: List[] = [];
  const lawForms: List[] = [];
  const empty: Env = new Map();

  for (const f of body) {
    const h = head(f);
    if (!h) throw new RuleError(`Unexpected ${printForm(f)} in (game ...)`);
    const items = (f as List).items.slice(1);
    if (h === 'state') {
      const o = options(items, '(state ...)', ['for', 'where']);
      if (o.rest.length % 2) throw new RuleError('(state ...) takes name value pairs');
      for (const env of family(o.loops, o.whereC, empty, '(state ...)')) {
        for (let i = 0; i < o.rest.length; i += 2) {
          const n = o.rest[i];
          if (n.kind !== 'symbol') throw new RuleError(`In (state ...), expected a name, got ${printForm(n)}`);
          const nm = expandName(n.value, env, '(state ...)');
          if (names.includes(nm)) throw new RuleError(`State '${nm}' is named twice`);
          names.push(nm);
          start.push(staticValue(substitute(o.rest[i + 1], env, '(state ...)'), `(state ${nm} ...)`));
        }
      }
    } else if (h === 'let' || h === 'won') {
      const o = options(items, `(${h} ...)`, ['for', 'where']);
      const parts = h === 'won' ? [{ kind: 'symbol', value: 'won', line: f.line, column: f.column } as SExpr, ...o.rest] : o.rest;
      if (parts.length % 2) throw new RuleError(`(${h} ...) takes name expression pairs`);
      for (const env of family(o.loops, o.whereC, empty, `(${h} ...)`)) {
        for (let i = 0; i < parts.length; i += 2) {
          const n = parts[i];
          if (n.kind !== 'symbol') throw new RuleError(`In (let ...), expected a name, got ${printForm(n)}`);
          letForms.push([expandName(n.value, env, '(let ...)'), substitute(parts[i + 1], env, '(let ...)')]);
        }
      }
    } else if (h === 'move') moveForms.push(f as List);
    else if (h === 'law') lawForms.push(f as List);
    else throw new RuleError(`(${h} ...) is not a rule-game form (state let won move law)`);
  }
  if (!names.length) throw new RuleError('A rule game needs (state name value ...)');
  const lets = letForms.map(([n]) => n);
  for (const n of lets) if (names.includes(n)) throw new RuleError(`'${n}' is both a state and a let`);
  if (new Set(lets).size !== lets.length) throw new RuleError('A let name is defined twice');

  const letCode: Compiled[] = [];
  const lookup: Lookup = (n) => {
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
  letForms.forEach(([n, e]) => letCode.push(compileExpr(e, lookup, `(let ${n} ...)`)));

  const moves: MoveDef[] = [];
  for (const f of moveForms) {
    const items = f.items.slice(1);
    const nameForm = items[0];
    if (nameForm?.kind !== 'symbol') throw new RuleError('(move name ...) needs a name first');
    const o = options(items.slice(1), `(move ${nameForm.value} ...)`, ['for', 'where', 'if']);
    for (const env of family(o.loops, o.whereC, empty, `(move ${nameForm.value} ...)`)) {
      const mname = expandName(nameForm.value, env, '(move ...)');
      const where = `(move ${mname} ...)`;
      const assigns: [number, Compiled][] = [];
      const addAssigns = (list: SExpr[], env2: Env) => {
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          if (head(it) === 'for') {
            const inner = options((it as List).items.slice(1), `(for ...) in ${where}`, ['for', 'where']);
            // (for v lo hi ... [:where c] name expr ...): the loops come first without :for
            const loops: [string, number, number][] = [];
            const xs = (it as List).items.slice(1);
            let j = 0;
            while (xs[j]?.kind === 'symbol' && xs[j + 1]?.kind === 'number' && xs[j + 2]?.kind === 'number') {
              loops.push([(xs[j] as { value: string }).value, (xs[j + 1] as { value: number }).value, (xs[j + 2] as { value: number }).value]);
              j += 3;
            }
            if (!loops.length) throw new RuleError(`(for name low high ... name expr ...) in ${where}`);
            const rest = options(xs.slice(j), `(for ...) in ${where}`, ['where']);
            void inner;
            for (const e3 of family(loops, rest.whereC, env2, `(for ...) in ${where}`)) addAssigns(rest.rest, e3);
            continue;
          }
          const target = it, value = list[i + 1];
          i++;
          if (target.kind !== 'symbol' || value === undefined) throw new RuleError(`${where} takes name expression pairs after its options`);
          const tn = expandName(target.value, env2, where);
          const k = names.indexOf(tn);
          if (k < 0) throw new RuleError(`${where} sets '${tn}', which is not a state name`);
          if (assigns.some(([q]) => q === k)) throw new RuleError(`${where} sets '${tn}' twice`);
          assigns.push([k, compileExpr(substitute(value, env2, where), lookup, where)]);
        }
      };
      addAssigns(o.rest, env);
      if (moves.some((m) => m.name === mname)) throw new RuleError(`Move '${mname}' is defined twice`);
      moves.push({ name: mname, guard: o.guard ? compileExpr(substitute(o.guard, env, where), lookup, where) : null, assigns });
    }
  }
  if (!moves.length) throw new RuleError('A rule game needs at least one (move ...)');

  const seq = (f: SExpr | undefined, where: string): string[] => {
    if (!f || f.kind !== 'list') throw new RuleError(`${where} takes two lists of moves`);
    return f.items.map((m) => {
      if (m.kind !== 'symbol' || !moves.some((x) => x.name === m.value)) throw new RuleError(`${where}: '${printForm(m)}' is not a move`);
      return m.value;
    });
  };
  const laws: Law[] = [];
  for (const f of lawForms) {
    const items = f.items.slice(1);
    const lname = items[0]?.kind === 'symbol' ? items[0].value : `law${laws.length + 1}`;
    const rest = items[0]?.kind === 'symbol' ? items.slice(1) : items;
    const o = options(rest, `(law ${lname} ...)`, ['for', 'where']);
    for (const env of family(o.loops, o.whereC, empty, `(law ${lname} ...)`)) {
      const where = `(law ${expandName(lname, env, '(law ...)')} ...)`;
      laws.push({ name: expandName(lname, env, where), left: seq(substitute(o.rest[0], env, where), where), right: seq(substitute(o.rest[1], env, where), where) });
    }
  }
  const g: RuleGame = { name, names, start, lets, moves, laws, source, read: lookup };
  // Fail early on bad arithmetic and unknown names: read every let and try every move once.
  const ctx = context(g, start);
  lets.forEach((_, j) => lookup(lets[j])!(ctx));
  for (const m of moves) applyMove(g, start, m.name);
  return g;
}

function context(g: RuleGame, s: readonly number[]): Ctx {
  return { s, memo: new Float64Array(g.lets.length).fill(NaN), busy: new Uint8Array(g.lets.length) };
}

/** The value of a state or let name in a position. */
export function valueOf(g: RuleGame, s: readonly number[], name: string): number {
  const k = g.names.indexOf(name);
  if (k >= 0) return s[k];
  const fn = g.read(name);
  if (!fn) throw new RuleError(`No state or let named '${name}'`);
  return fn(context(g, s));
}

const moveIndex = new WeakMap<RuleGame, Map<string, MoveDef>>();
export function applyMove(g: RuleGame, s: readonly number[], move: string): number[] {
  let idx = moveIndex.get(g);
  if (!idx) { idx = new Map(g.moves.map((m) => [m.name, m])); moveIndex.set(g, idx); }
  const m = idx.get(move);
  if (!m) throw new RuleError(`No move '${move}'`);
  const ctx = context(g, s);
  if (m.guard && m.guard(ctx) === 0) return s as number[];
  if (!m.assigns.length) return s as number[];
  const vals = m.assigns.map(([, e]) => e(ctx));
  const out = s.slice();
  m.assigns.forEach(([k], i) => {
    if (!Number.isFinite(vals[i])) throw new RuleError(`'${g.names[k]}' became ${vals[i]} after ${move}`);
    out[k] = vals[i];
  });
  return out;
}
