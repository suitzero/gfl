/** Families of state and move names, and the order a leaf counts moves in: shared by the learner's questions. */
import type { CheapGraph } from './cheap';

/** Families of moves (names that differ only in their numbers) with 3 or more members, in name order. */
export function moveFamilies(g: CheapGraph): { key: string; members: number[]; rank: Int32Array }[] {
  const { rank } = moveRanks(g.moves);
  return [...families(g.moves)].filter(([, members]) => members.length >= 3).map(([key, members]) => ({ key, members, rank }));
}

/** Names that differ only in their numbers (c1 ... c6 is the family c#), each family's members in name order. */
export function families(names: readonly string[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const i of naturalOrder(names)) { const key = names[i].replace(/\d+/g, '#'); if (key.includes('#')) out.set(key, [...(out.get(key) ?? []), i]); }
  return out;
}

/** Moves in name order, and each move's place in it: the number a leaf points at. */
export function moveRanks(moves: readonly string[]): { order: number[]; rank: Int32Array } {
  const order = naturalOrder(moves);
  const rank = new Int32Array(moves.length);
  order.forEach((m, r) => { rank[m] = r; });
  return { order, rank };
}

/** Work allowed for the one-move-ahead questions of a game, in member-times-position steps. */
export const AHEAD_BUDGET = 3e8;

/** Move indices sorted by name, a number at the end of a name compared as a number. */
export function naturalOrder(names: readonly string[]): number[] {
  const key = names.map((n) => { const m = /^(.*?)(-?\d+)$/.exec(n); return m ? { p: m[1], v: Number(m[2]) } : { p: n, v: -Infinity }; });
  return names.map((_, i) => i).sort((i, j) => (key[i].p < key[j].p ? -1 : key[i].p > key[j].p ? 1 : key[i].v - key[j].v || i - j));
}
