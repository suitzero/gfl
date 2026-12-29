/**
 * The designer's questions, asked of any rule game by brute force over the
 * positions reachable from the start: shortest win, how many positions, whether
 * two move sequences always do the same thing, whether a position can be
 * reached, a winning first move; and the game's own (law ...) forms, each
 * checked from every reachable position.
 */
import { applyMove, valueOf, type RuleGame } from './lang';

export const posKey = (s: readonly number[]) => s.join(',');

export interface Explored { states: number[][]; truncated: boolean }

/** Every position reachable from `from` with the given moves, breadth first, up to `limit` positions. */
export function explore(g: RuleGame, moves = g.moves.map((m) => m.name), limit = 2_000_000, from = g.start): Explored {
  const seen = new Set([posKey(from)]);
  const states = [from];
  for (let i = 0; i < states.length; i++) {
    for (const m of moves) {
      const t = applyMove(g, states[i], m);
      const k = posKey(t);
      if (!seen.has(k)) {
        if (states.length >= limit) return { states, truncated: true };
        seen.add(k);
        states.push(t);
      }
    }
  }
  return { states, truncated: false };
}

export const runSeq = (g: RuleGame, s: number[], seq: readonly string[]) => seq.reduce((t, m) => applyMove(g, t, m), s);

/** Fewest moves to a position where `goal` holds, and one such sequence; null if none is reachable. */
export function shortest(g: RuleGame, goal: (s: number[]) => boolean, limit = 2_000_000): { length: number; moves: string[] } | null {
  const prev = new Map<string, [string, string] | null>([[posKey(g.start), null]]);
  const queue = [g.start];
  for (let i = 0; i < queue.length && queue.length <= limit; i++) {
    const s = queue[i];
    if (goal(s)) {
      const path: string[] = [];
      let k = posKey(s);
      for (let p = prev.get(k); p; p = prev.get(k)) { path.unshift(p[1]); k = p[0]; }
      return { length: path.length, moves: path };
    }
    for (const m of g.moves) {
      const t = applyMove(g, s, m.name);
      const k = posKey(t);
      if (!prev.has(k)) { prev.set(k, [posKey(s), m.name]); queue.push(t); }
    }
  }
  return null;
}

export const isWon = (g: RuleGame) => (s: number[]) => valueOf(g, s, 'won') !== 0;

export interface SameResult { same: boolean; checked: number; counter?: { from: number[]; left: number[]; right: number[] } }

/** Do two move sequences end in the same position from every given position? */
export function same(g: RuleGame, left: readonly string[], right: readonly string[], states: number[][]): SameResult {
  for (let i = 0; i < states.length; i++) {
    const a = runSeq(g, states[i], left), b = runSeq(g, states[i], right);
    if (posKey(a) !== posKey(b)) return { same: false, checked: i + 1, counter: { from: states[i], left: a, right: b } };
  }
  return { same: true, checked: states.length };
}

/** Parses "x=1 y=2" (state or let names) into a test on positions. */
export function positionTest(g: RuleGame, text: string): (s: number[]) => boolean {
  const parts = text.trim().split(/[\s,]+/).map((p) => p.split('='));
  for (const p of parts) if (p.length !== 2 || Number.isNaN(Number(p[1]))) throw new Error(`Cannot read '${p.join('=')}': write name=value`);
  return (s) => parts.every(([n, v]) => valueOf(g, s, n) === Number(v));
}

/**
 * First moves after which the mover wins whatever the other side does. A position
 * where `won` holds is over; a move that changes nothing does not count as a move.
 */
export function winningMoves(g: RuleGame): string[] {
  const over = isWon(g);
  const memo = new Map<string, boolean>();
  const wins = (s: number[]): boolean => {
    const k = posKey(s);
    const hit = memo.get(k);
    if (hit !== undefined) return hit;
    let w = false;
    if (!over(s)) {
      for (const m of g.moves) {
        const t = applyMove(g, s, m.name);
        if (posKey(t) === k) continue;
        if (over(t) || !wins(t)) { w = true; break; }
      }
    }
    memo.set(k, w);
    return w;
  };
  return g.moves.map((m) => m.name).filter((m) => {
    const t = applyMove(g, g.start, m);
    return posKey(t) !== posKey(g.start) && (over(t) || !wins(t));
  });
}

export interface LawResult { name: string; holds: boolean; checked: number; counter?: SameResult['counter'] }

export function checkLaws(g: RuleGame, states = explore(g).states): LawResult[] {
  return g.laws.map((law) => {
    const r = same(g, law.left, law.right, states);
    return { name: law.name, holds: r.same, checked: r.checked, counter: r.counter };
  });
}
