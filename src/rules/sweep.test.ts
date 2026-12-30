import { describe, expect, it } from 'vitest';
import { parseRuleGame, RuleError } from './lang';
import { parseFormula } from './formula';
import { askSame, checkLaws, sameCounterexample } from './ask';
import { checkRuleGame, distinguish, gradeGFL } from './judge';
import { gameById } from './games';
import { parseRange, sweep } from './sweep';

const RING = `(game ring
  (param n 8 m 12)
  (state w<i> 0 :for i 1 n :mod m)
  (move t<i> :for i 1 n w<i> (+ w<i> 1) w<i%n+1> (+ w<i%n+1> 1))
  (won (all (= w<i> 0) :for i 1 n))
  (law cycle (t1^m) ())
  (law commute (t1 t2) (t2 t1)))`;

describe('params: a game says what it needs, a run provides it', () => {
  it('uses defaults, and provided values everywhere a number goes', () => {
    const g = parseRuleGame(RING);
    expect(g.names.length).toBe(8);
    expect(g.mods[0]).toBe(12);
    expect(g.laws[0].left.length).toBe(12);
    const s = parseRuleGame(RING, { n: 3, m: 4 });
    expect(s.names).toEqual(['w1', 'w2', 'w3']);
    expect(s.moves.map((x) => x.name)).toEqual(['t1', 't2', 't3']);
    expect(s.laws[0].left.length).toBe(4);
    expect(s.params).toEqual([{ name: 'n', value: 3, given: true }, { name: 'm', value: 4, given: true }]);
  });

  it('refuses a missing value, an unknown one, and a param used as a loop variable', () => {
    expect(() => parseRuleGame(RING.replace('(param n 8 m 12)', '(param n m)'), { n: 3 })).toThrow(/needs \(param m\)/);
    expect(() => parseRuleGame(RING, { k: 1 })).toThrow(/no \(param k\)/);
    expect(() => parseRuleGame('(game g (param i 3) (state a<i> 0 :for i 1 3) (move x a1 1))')).toThrow(RuleError);
  });

  it('evaluates formulas exactly, in Python style or GFL prefix', () => {
    expect(parseFormula('(pow m (- n 1))')({ m: 3, n: 4 })).toBe(27n);
    expect(parseFormula('m**(n-1) if n % 2 == 0 else (m**n // 2 if m % 2 == 0 else m**n)')({ m: 4, n: 5 })).toBe(512n);
    expect(parseFormula('(factorial(n) if n % 2 == 1 else 2 * factorial(n // 2) ** 2) if w == 3 else factorial(n) // 2')({ n: 30, w: 3 })).toBe(2n * 1307674368000n ** 2n);
    expect(parseFormula('(if (= (mod n 2) 0) (fact n) (/ (fact n) 2))')({ n: 25 })).toBe(15511210043330985984000000n / 2n);
    expect(() => parseFormula('k + 1')({ n: 1 })).toThrow(/not a param/);
  });

  it('allows parentheses inside a built name', () => {
    const g = parseRuleGame('(game r (param n 5) (state p<k> k :for k 1 n) (move l (for k 1 n p<k> p<(k-2)%n+1>)))');
    expect(g.moves[0].src.assigns[0]).toEqual(['p1', expect.anything()]);
    expect(parseRuleGame('(game r (state a 1 b 2) (move x a b b a) (won (< a b)))').lets).toEqual(['won']);
  });
});

describe('sweeps', () => {
  it('reads ranges', () => {
    expect(parseRange('m=2..4')).toEqual(['m', [2, 3, 4]]);
    expect(parseRange('n=3,5')).toEqual(['n', [3, 5]]);
    expect(parseRange('n=2..3,9')).toEqual(['n', [2, 3, 9]]);
  });

  it('checks exact answers against search, and a formula at every size', () => {
    const rows = sweep(RING, [parseRange('n=2..5'), parseRange('m=3,4')], { ask: new Set(['reachable', 'shortest', 'laws']), expect: [['reachable', 'm**(n-1)']], limit: 300_000, crossLimit: 300_000 });
    expect(rows.length).toBe(8);
    for (const r of rows) expect(r.cross.every((c) => c.ok)).toBe(true);
    // m^(n-1) is right for an even number of wheels, wrong for an odd number.
    const ok = rows.map((r) => [r.params.n, r.expect[0].ok]);
    expect(ok.filter(([n]) => n === 3 || n === 5).every(([, v]) => v === false)).toBe(true);
    expect(ok.filter(([n]) => n === 2 || n === 4).every(([, v]) => v === true)).toBe(true);
  });
});

describe('shortest counterexamples', () => {
  const HANOI = `(game hanoi
    (state d<i> 1 :for i 1 3)
    (let top<p> (min i :for i 1 3 :where (= d<i> p) :else 4) :for p 1 3)
    (move m<a><b> :for a 1 3 b 1 3 :where (!= a b) :if (< top<a> top<b>) d<top<a>> b)
    (won (all (= d<i> 3) :for i 1 3))
    (law back (m12 m21) ()))`;

  it('gives the fewest moves from the start to a position where a law fails', () => {
    const g = parseRuleGame(HANOI);
    const c = sameCounterexample(g, ['m12', 'm21'], [])!;
    expect(c.path).toEqual(['m12']);
    expect(c.text).toContain('after m12 (1 move');
    expect(checkLaws(g)[0].path).toEqual(['m12']);
    expect(askSame(g, [[['m12', 'm21'], []]], 1000)[0].how).toContain('after m12');
  });

  it('finds the fewest moves that tell wrong rules from the reference game', () => {
    const g = gameById('hanoi')!;
    const right = `(game hanoi (state d<i> 1 :for i 1 3)
      (let top<p> (min i :for i 1 3 :where (= d<i> p) :else 4) :for p 1 3)
      (move m<a><b> :for a 1 3 b 1 3 :where (!= a b) :if (< top<a> top<b>) d<top<a>> b)
      (won (all (= d<i> 3) :for i 1 3)))`;
    expect(checkRuleGame(g, right).ok).toBe(true);
    const wrong = right.replace('(< top<a> top<b>)', '(< top<a> 4)');
    const r = gradeGFL(g, wrong, null);
    expect(r.ok).toBe(false);
    const d = distinguish(g, parseRuleGame(wrong));
    expect(d.moves).not.toBeNull();
    expect(r.shortest).toContain('after');
  });

  it('reports the shortest failing prefix over every run, and how many runs fail', () => {
    const g = gameById('shell')!;
    const wrong = '(game shell (state p1 1 p2 2 p3 3) (move a p1 p2 p2 p1) (move b p2 p2) (won (= [p1 p2 p3] [3 2 1])))';
    const r = gradeGFL(g, wrong, null);
    expect(r.ok).toBe(false);
    expect(r.runsFailed).toBeGreaterThan(0);
    expect(r.shortest).toMatch(/after b \(1 move\)/);
    expect(r.first).toMatch(/\(1 move, run \d+\)/);
  });
});

describe('sweep cache (day 12)', () => {
  it('keeps each size once, and a changed game is searched again', async () => {
    const { mkdtempSync, readdirSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = join(mkdtempSync(join(tmpdir(), 'gfl-cache-')), 'c');
    const src = '(game r (param n 3) (state w<i> 0 :for i 1 n :mod 3) (move a<i> :for i 1 n w<i> (+ w<i> 1) w<i%n+1> (+ w<i%n+1> 1)))';
    const o = { ask: new Set(['reachable'] as const), expect: [] as [string, string][], limit: 100000, crossLimit: 100000, cache: dir };
    const first = sweep(src, [['n', [3, 4]]], o as never);
    expect(readdirSync(dir).length).toBe(2);
    const second = sweep(src, [['n', [3, 4]]], { ...o, expect: [['reachable', 'n**3 if n == 3 else 27']] } as never);
    expect(second.map((r) => r.reachable?.value)).toEqual(first.map((r) => r.reachable?.value));
    expect(second.flatMap((r) => r.expect.map((e) => e.ok))).toEqual([true, true]);
    sweep(src.replace(':mod 3', ':mod 4'), [['n', [3]]], o as never);
    expect(readdirSync(dir).length).toBe(3);
  });
});
