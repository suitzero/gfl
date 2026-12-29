import { describe, expect, it } from 'vitest';
import { PermGroup, type Perm } from './perm';

const P = (xs: number[]): Perm => Int32Array.from(xs);
const cycle = (n: number) => P([...Array(n).keys()].map((i) => (i + 1) % n));
const swap01 = (n: number) => P([1, 0, ...[...Array(n - 2).keys()].map((i) => i + 2)]);

describe('Schreier-Sims', () => {
  it('a swap and a full cycle make every order', () => {
    for (const n of [3, 5, 8, 12]) {
      let f = 1n;
      for (let k = 2n; k <= BigInt(n); k++) f *= k;
      expect(new PermGroup(n, [swap01(n), cycle(n)]).order()).toBe(f);
    }
  });
  it('3-cycles make the even orders only', () => {
    const n = 7;
    const gens = [...Array(n - 2).keys()].map((i) => { const p = [...Array(n).keys()]; [p[i], p[i + 1], p[i + 2]] = [p[i + 1], p[i + 2], p[i]]; return P(p); });
    const g = new PermGroup(n, gens);
    expect(g.order()).toBe(2520n);
    expect(g.allEven()).toBe(true);
    expect(g.has(swap01(n))).toBe(false);
    expect(g.has(cycle(n))).toBe(true);
  });
  it('a cyclic group', () => {
    expect(new PermGroup(6, [cycle(6)]).order()).toBe(6n);
    expect(new PermGroup(6, [cycle(6)]).has(swap01(6))).toBe(false);
  });
});
