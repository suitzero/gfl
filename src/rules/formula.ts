/**
 * Formulas over a game's params, evaluated exactly with whole numbers (BigInt), for a sweep's
 * --expect. Two spellings, so an agent writes its formula once: Python-style infix, the way task
 * sheets ask for answers ("m**(n-1) if n % 2 == 0 else factorial(n) // 2"), or GFL prefix
 * ("(pow m (- n 1))"). Agents on 2026-12-30 wrote every formula in both, and a float evaluator
 * called correct factorial formulas wrong past n = 23 (docs/rules.md, "Params and sweeps").
 */
import { readForms, type SExpr } from '../gfl/reader';

type V = bigint;
type Node = (env: Record<string, V>) => V;

const truth = (b: boolean): V => (b ? 1n : 0n);
const fact = (n: V) => { let r = 1n; for (let k = 2n; k <= n; k++) r *= k; return r; };
const floorDiv = (a: V, b: V) => { if (b === 0n) throw new Error('division by zero'); const q = a / b; return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q; };
const exactDiv = (a: V, b: V) => { if (b === 0n || a % b !== 0n) throw new Error(`${a} / ${b} is not a whole number`); return a / b; };
const mod = (a: V, b: V) => { if (b === 0n) throw new Error('modulo by zero'); return ((a % b) + b) % b; };
const pow = (a: V, b: V) => { if (b < 0n) throw new Error('negative power'); return a ** b; };

const FUNCS: Record<string, (a: V[]) => V> = {
  factorial: ([a]) => fact(a), fact: ([a]) => fact(a), pow: ([a, b]) => pow(a, b),
  abs: ([a]) => (a < 0n ? -a : a), min: (a) => a.reduce((x, y) => (x < y ? x : y)), max: (a) => a.reduce((x, y) => (x > y ? x : y)),
};
const BIN: Record<string, (a: V, b: V) => V> = {
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': exactDiv, '//': floorDiv, '%': mod, '**': pow,
  '==': (a, b) => truth(a === b), '!=': (a, b) => truth(a !== b), '<': (a, b) => truth(a < b), '>': (a, b) => truth(a > b),
  '<=': (a, b) => truth(a <= b), '>=': (a, b) => truth(a >= b),
};

function name(n: string): Node {
  return (env) => {
    if (!(n in env)) throw new Error(`the formula uses '${n}', which is not a param`);
    return env[n];
  };
}

/** Python-style infix: + - * / // % **, comparisons, and or not, A if C else B, factorial(x). */
function parseInfix(text: string): Node {
  const toks = text.match(/\d+|[A-Za-z_][A-Za-z0-9_]*|\*\*|\/\/|==|!=|<=|>=|[-+*/%()<>,]/g) ?? [];
  if (toks.join('') !== text.replace(/\s/g, '')) throw new Error(`Cannot read the formula '${text}'`);
  let i = 0;
  const peek = () => toks[i];
  const eat = (t: string) => { if (toks[i] !== t) throw new Error(`Expected '${t}' in '${text}'`); i++; };
  const ternary = (): Node => {
    const a = or();
    if (peek() !== 'if') return a;
    i++;
    const c = or();
    eat('else');
    const b = ternary();
    return (e) => (c(e) !== 0n ? a(e) : b(e));
  };
  const or = (): Node => { let a = and(); while (peek() === 'or') { i++; const l = a, r = and(); a = (e) => truth(l(e) !== 0n || r(e) !== 0n); } return a; };
  const and = (): Node => { let a = not(); while (peek() === 'and') { i++; const l = a, r = not(); a = (e) => truth(l(e) !== 0n && r(e) !== 0n); } return a; };
  const not = (): Node => { if (peek() === 'not') { i++; const a = not(); return (e) => truth(a(e) === 0n); } return cmp(); };
  const cmp = (): Node => { let a = add(); while (['==', '!=', '<', '>', '<=', '>='].includes(peek())) { const op = toks[i++], l = a, r = add(); a = (e) => BIN[op](l(e), r(e)); } return a; };
  const add = (): Node => { let a = mul(); while (peek() === '+' || peek() === '-') { const op = toks[i++], l = a, r = mul(); a = (e) => BIN[op](l(e), r(e)); } return a; };
  const mul = (): Node => { let a = unary(); while (['*', '/', '//', '%'].includes(peek())) { const op = toks[i++], l = a, r = unary(); a = (e) => BIN[op](l(e), r(e)); } return a; };
  const unary = (): Node => { if (peek() === '-') { i++; const a = unary(); return (e) => -a(e); } return power(); };
  const power = (): Node => { const a = atom(); if (peek() === '**') { i++; const b = unary(); return (e) => pow(a(e), b(e)); } return a; };
  const atom = (): Node => {
    const t = toks[i++];
    if (t === undefined) throw new Error(`The formula '${text}' ends too soon`);
    if (t === '(') { const a = ternary(); eat(')'); return a; }
    if (/^\d+$/.test(t)) { const v = BigInt(t); return () => v; }
    if (/^[A-Za-z_]/.test(t)) {
      if (peek() !== '(') return name(t);
      const f = FUNCS[t];
      if (!f) throw new Error(`Unknown function ${t} in '${text}' (${Object.keys(FUNCS).join(' ')})`);
      i++;
      const args: Node[] = [];
      if (peek() !== ')') { args.push(ternary()); while (peek() === ',') { i++; args.push(ternary()); } }
      eat(')');
      return (e) => f(args.map((a) => a(e)));
    }
    throw new Error(`Unexpected '${t}' in '${text}'`);
  };
  const n = ternary();
  if (i !== toks.length) throw new Error(`Cannot read the formula '${text}' past '${toks[i]}'`);
  return n;
}

/** GFL prefix: (pow m (- n 1)), (if (= (mod n 2) 0) a b), (fact n). */
function fromSExpr(f: SExpr): Node {
  if (f.kind === 'number') { if (!Number.isInteger(f.value)) throw new Error(`${f.value} is not a whole number`); const v = BigInt(f.value); return () => v; }
  if (f.kind === 'symbol') return name(f.value);
  if (f.kind !== 'list' || f.items[0]?.kind !== 'symbol') throw new Error('Cannot read the formula');
  const op = f.items[0].value;
  const args = f.items.slice(1).map(fromSExpr);
  const alias: Record<string, string> = { mod: '%', '=': '==' };
  if (op === 'if') return (e) => (args[0](e) !== 0n ? args[1](e) : args[2](e));
  if (op === 'and') return (e) => truth(args.every((a) => a(e) !== 0n));
  if (op === 'or') return (e) => truth(args.some((a) => a(e) !== 0n));
  if (op === 'not') return (e) => truth(args[0](e) === 0n);
  if (op === '-' && args.length === 1) return (e) => -args[0](e);
  const bin = BIN[alias[op] ?? op];
  if (bin) return (e) => args.map((a) => a(e)).reduce((x, y) => bin(x, y));
  const fn = FUNCS[op];
  if (fn) return (e) => fn(args.map((a) => a(e)));
  throw new Error(`Unknown operator ${op} in a formula`);
}

/** Parses a formula in either spelling; evaluate it with param values. */
export function parseFormula(text: string): (params: Record<string, number>) => bigint {
  const t = text.trim();
  let node: Node | null = null;
  if (t.startsWith('(')) {
    try {
      const forms = readForms(t);
      if (forms.length === 1 && forms[0].kind === 'list') node = fromSExpr(forms[0]);
    } catch { node = null; }
  }
  node ??= parseInfix(t);
  const run = node;
  return (params) => run(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, BigInt(v)])));
}
