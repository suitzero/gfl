import { describe, expect, it } from 'vitest';
import { learnability, learntDepth } from './learn';
import type { CheapGraph } from './cheap';

const graph = (n: number, M: number, next: (s: number, m: number) => number, won: (s: number) => boolean, vec: (s: number) => number[]): CheapGraph => {
  const edges = new Int32Array(n * M);
  for (let s = 0; s < n; s++) for (let m = 0; m < M; m++) edges[s * M + m] = won(s) ? -1 : next(s, m);
  return { moves: Array.from({ length: M }, (_, m) => `m${m}`), edges, won: Uint8Array.from({ length: n }, (_, s) => (won(s) ? 1 : 0)), count: n, vecs: Array.from({ length: n }, (_, s) => vec(s)) };
};

describe('what experience buys (day 12)', () => {
  it('a scrambled dial teaches nothing: gain near 0', () => {
    const P = 4099;
    const g = graph(P, 3, (x, m) => (m === 0 ? (2 * x) % P : m === 1 ? (3 * x + 1) % P : (5 * x + 2) % P), (x) => x === 1234, (x) => [x]);
    const l = learnability(g)!;
    expect(l.gain).toBeLessThan(0.1);
  });
  it('a grid walk with a goal teaches a rule: gain near 1 against a fixed move', () => {
    const N = 40;
    const g = graph(N * N, 4, (s, m) => { let x = Math.floor(s / N), y = s % N; if (m === 0) x = Math.min(N - 1, x + 1); else if (m === 1) x = Math.max(0, x - 1); else if (m === 2) y = Math.min(N - 1, y + 1); else y = Math.max(0, y - 1); return x * N + y; },
      (s) => s === 20 * N + 20, (s) => [Math.floor(s / N), s % N]);
    const l = learnability(g)!;
    expect(l.gain).toBeGreaterThan(0.9);
    expect(learntDepth(1, l)).toBe(0);
  });
});
