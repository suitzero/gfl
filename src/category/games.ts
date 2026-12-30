/**
 * Levels 11 to 14: Blue-Red Hackenbush, surreal numbers, infinitesimals and a
 * perturbation series.
 *
 * A stalk is a string of edges from the ground up, 'B' blue or 'R' red. Blue
 * (Left) cuts a blue edge, Red (Right) a red one, everything above a cut falls,
 * and whoever cannot move loses. A stalk's value is its sign expansion read with
 * B = + and R = -, which is exactly a path down the surreal number tree
 * (GFL's surreal coordinates use the same tree), so the shared helpers apply.
 */
import { surrealValue, treeNode } from '../gfl/surreal';

export type Stalk = string;
export type Board = Stalk[];

export const signsOf = (s: Stalk) => s.replace(/B/g, '+').replace(/R/g, '-');
export const stalkValue = (s: Stalk) => surrealValue(signsOf(s));
export const boardValue = (b: Board) => b.reduce((a, s) => a + stalkValue(s), 0);
/** {L | R}: the left and right options that pin a stalk's value. */
export const bracket = (s: Stalk) => {
  const n = treeNode(signsOf(s));
  return { value: n.value, left: n.lo, right: n.hi };
};
export const mirror = (s: Stalk) => s.replace(/B/g, 'x').replace(/R/g, 'B').replace(/x/g, 'R');

type Side = 'B' | 'R';
const key = (b: Board) => b.filter((s) => s).sort().join('|');

/** Every board one move of `side` away, with the move (stalk index, edge index). */
export function moves(b: Board, side: Side): { board: Board; stalk: number; edge: number }[] {
  const out: { board: Board; stalk: number; edge: number }[] = [];
  b.forEach((s, i) => {
    for (let k = 0; k < s.length; k++) {
      if (s[k] === side) out.push({ board: b.map((t, j) => (j === i ? t.slice(0, k) : t)), stalk: i, edge: k });
    }
  });
  return out;
}

const memo = new Map<string, boolean>();
/** Does the side to move win with best play? */
export function wins(b: Board, side: Side): boolean {
  const k = `${side}:${key(b)}`;
  const hit = memo.get(k);
  if (hit !== undefined) return hit;
  const other: Side = side === 'B' ? 'R' : 'B';
  const r = moves(b, side).some((m) => !wins(m.board, other));
  memo.set(k, r);
  return r;
}

export type Outcome = 'blue' | 'red' | 'second' | 'first';
/** Who wins: always blue, always red, whoever moves second (a fair board), or whoever moves first. */
export function outcome(b: Board): Outcome {
  const blueFirst = wins(b, 'B'), redFirst = wins(b, 'R');
  if (blueFirst && !redFirst) return 'blue';
  if (!blueFirst && redFirst) return 'red';
  return blueFirst ? 'first' : 'second';
}

/** The computer's move as `side`: a winning one if any, else the one that gives away the least. */
export function bestMove(b: Board, side: Side): { board: Board; stalk: number; edge: number } | null {
  const ms = moves(b, side);
  if (!ms.length) return null;
  const other: Side = side === 'B' ? 'R' : 'B';
  const sign = side === 'B' ? 1 : -1;
  const score = (m: (typeof ms)[number]) => (wins(m.board, other) ? -1000 : 0) + sign * boardValue(m.board);
  return ms.reduce((a, m) => (score(m) > score(a) ? m : a));
}

export interface HackRound { blue: Board; options: Stalk[]; answer: Stalk }

export const L11_ROUNDS: HackRound[] = [
  { blue: ['BB'], options: ['R', 'RR', 'RRR'], answer: 'RR' },
  { blue: ['BR'], options: ['R', 'RB', 'RR'], answer: 'RB' },
  { blue: ['B', 'BR'], options: ['R', 'RB', 'RR', 'RRB'], answer: 'RRB' },
];

export const TOWER = 'B' + 'R'.repeat(9);
export const L13_ROUNDS: HackRound[] = [
  { blue: [TOWER], options: [7, 8, 9, 10].map((k) => 'R' + 'B'.repeat(k)), answer: 'R' + 'B'.repeat(9) },
];

/** Level 12 targets: the value to build, as a fraction for the page. */
export const L12_TARGETS: { value: number; label: string; stalk: Stalk }[] = [
  { value: 0.75, label: '3/4', stalk: 'BRB' },
  { value: -1.25, label: '−5/4', stalk: 'RRBB' },
  { value: 11 / 16, label: '11/16', stalk: 'BRBRB' },
];

/** A dyadic number as a fraction, with ±∞ for the open ends. */
export function frac(x: number): string {
  if (x === Infinity) return '+∞';
  if (x === -Infinity) return '−∞';
  let d = 1;
  while (!Number.isInteger(x * d) && d < 1 << 20) d *= 2;
  const n = Math.round(x * d);
  const s = n < 0 ? '−' : '';
  return d === 1 ? `${s}${Math.abs(n)}` : `${s}${Math.abs(n)}/${d}`;
}

// ---------- Level 14: perturbation ----------

/**
 * x = 1 + ε·x². The root near 1 has the series 1 + ε + 2ε² + 5ε³ + 14ε⁴ + …
 * (the Catalan numbers). For a truncated guess x = Σ c_i ε^i, the residual
 * 1 + εx² − x is a polynomial in ε; its lowest term says what to fix next.
 */
export const CATALAN = [1, 1, 2, 5, 14, 42];

export function residualPoly(c: number[]): number[] {
  const n = c.length;
  const r = new Array(2 * n + 1).fill(0);
  r[0] += 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) r[i + j + 1] += c[i] * c[j];
  for (let i = 0; i < n; i++) r[i] -= c[i];
  return r;
}

/** Per order k = 1..3: the coefficient of ε^k in x and in 1 + ε·x². */
export function orderRows(c: number[]): { k: number; left: number; right: number }[] {
  return [1, 2, 3].map((k) => {
    let right = 0;
    for (let i = 0; i < k; i++) right += (c[i] ?? 0) * (c[k - 1 - i] ?? 0);
    return { k, left: c[k] ?? 0, right };
  });
}

/** The lowest nonzero residual term: coefficient a and power k in a·ε^k. */
export function leading(c: number[]): { a: number; k: number } {
  const r = residualPoly(c);
  const k = r.findIndex((v) => Math.abs(v) > 1e-12);
  return { a: r[k], k };
}

export const evalSeries = (c: number[], e: number) => c.reduce((a, ci, i) => a + ci * e ** i, 0);
export const residual = (c: number[], e: number) => { const x = evalSeries(c, e); return 1 + e * x * x - x; };
export const trueRoot = (e: number) => (1 - Math.sqrt(1 - 4 * e)) / (2 * e);
/** One REFINE step of the fixed-point map, from below or above. */
export const refine = (x: number, e: number) => 1 + e * x * x;
