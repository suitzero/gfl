import { describe, expect, it } from 'vitest';
import { bisimulation, cheapPlayers, quotient, type CheapGraph } from './cheap';
import { depthGFL } from './depth';

/** A graph from a successor function over 0..n-1 (target -1: no edge). */
const graph = (n: number, moves: string[], next: (s: number, m: number) => number, won: (s: number) => boolean, vec?: (s: number) => number[]): CheapGraph => {
  const edges = new Int32Array(n * moves.length);
  for (let s = 0; s < n; s++) for (let m = 0; m < moves.length; m++) edges[s * moves.length + m] = won(s) ? -1 : next(s, m);
  return { moves, edges, won: Uint8Array.from({ length: n }, (_, s) => (won(s) ? 1 : 0)), count: n, vecs: vec ? Array.from({ length: n }, (_, s) => vec(s)) : undefined };
};

describe('cheap players (day 10)', () => {
  it('a corridor walked from one end scores 1', () => {
    const g = graph(50, ['f', 'b'], (s, m) => (m === 0 ? Math.min(49, s + 1) : Math.max(0, s - 1)), (s) => s === 49, (s) => [s]);
    const c = cheapPlayers(g, 49, 49);
    expect(c.ratio).toBe(1);
  });

  it('merges a counter the win never reads', () => {
    // position = 7 * x + z; a: x+1 (up to 9), z+1 mod 7; b: z+3 mod 7; won when x = 9
    const g = graph(70, ['a', 'b'], (s, m) => { const x = Math.floor(s / 7), z = s % 7; return m === 0 ? 7 * Math.min(9, x + 1) + (z + 1) % 7 : 7 * x + (z + 3) % 7; }, (s) => Math.floor(s / 7) === 9);
    const cls = bisimulation(g);
    expect(new Set(cls).size).toBe(10); // one class per value of x: z never matters
    expect(quotient(g).count).toBe(10);
  });

  it('an open space is no deeper than a corridor for the greedy player', () => {
    const N = 60;
    const g = graph(N * N, ['ix', 'iy', 'dx', 'dy'], (s, m) => {
      let x = Math.floor(s / N), y = s % N;
      if (m === 0) x = Math.min(N - 1, x + 1); else if (m === 1) y = Math.min(N - 1, y + 1); else if (m === 2) x = Math.max(0, x - 1); else y = Math.max(0, y - 1);
      return x * N + y;
    }, (s) => s === N * N - 1, (s) => [Math.floor(s / N), s % N]);
    const c = cheapPlayers(g, 2 * (N - 1), N * N - 1);
    expect(c.best).toBe('greedy');
    expect(c.ratio).toBeLessThan(2.1);
    expect(c.bfs).toBeGreaterThan(N * N / 2);
  });

  it('chains compare every neighbour, and a family chain says "sorted"', () => {
    const src = `(game s (state p<k> [3 1 2 0] :for k 1 4)
      (move r (for k 1 4 p<k> p<k%4+1>))
      (move s<j> :for j 2 4 (for k 1 j p<k> p<(k+j-2)%j+1>))
      (won (<= p<k> :for k 1 4)))`;
    const d = depthGFL(src);
    expect(d.positions).toBe(24);
    expect(d.shortest).toBe(2);
    expect(depthGFL('(game c (state a 2 b 1) (move x a (- a 1)) (move y b (+ b 1)) (won (<= 0 a b)))').shortest).toBe(1);
  });
});
