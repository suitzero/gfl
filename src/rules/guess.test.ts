import { describe, expect, it } from 'vitest';
import { closedForm, guess, recurrence, recurrenceFormula, type Point } from './guess';
import { parseFormula } from './formula';

const pts = (f: (p: Record<string, number>) => bigint, ranges: Record<string, number[]>): Point[] => {
  const names = Object.keys(ranges);
  const out: Point[] = [];
  const rec = (i: number, acc: Record<string, number>) => {
    if (i === names.length) { out.push({ params: { ...acc }, value: f(acc) }); return; }
    for (const v of ranges[names[i]]) rec(i + 1, { ...acc, [names[i]]: v });
  };
  rec(0, {});
  return out;
};
const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);

describe('guess', { timeout: 60_000 }, () => {
  it('finds a count that splits by a remainder (lights out on a line)', () => {
    const p = pts(({ n }) => (n % 3 === 2 ? 2n ** BigInt(n - 1) : 2n ** BigInt(n)), { n: span(1, 14) });
    const g = guess(p);
    expect(g.closed?.formula).toBe('2 ** (n - 1) if n % 3 == 2 else 2 ** n');
    expect(g.heldOut.closedOk).toBe(g.heldOut.idx.length);
    expect(g.predict({ n: 41 }).closed).toBe((2n ** 40n).toString());
  });

  it('finds the ring lock with two params, and its formula reads back through --expect', () => {
    const p = pts(({ n, m }) => (n % 2 === 0 ? BigInt(m) ** BigInt(n - 1) : BigInt(m) ** BigInt(n) / (m % 2 === 0 ? 2n : 1n)), { n: span(2, 7), m: span(2, 5) });
    const c = closedForm(p, 8)!;
    for (const q of p) expect(parseFormula(c.formula)(q.params)).toBe(q.value);
    expect(c.cases.length).toBe(2);
  });

  it('finds a recurrence where no closed form in whole numbers exists (one-way Hanoi)', () => {
    const seq = [1n, 5n, 15n, 43n, 119n, 327n, 895n, 2447n, 6687n];
    const r = recurrence(seq)!;
    expect(r.text).toBe('a(n) = 2*a(n-1) + 2*a(n-2) + 3');
    expect(r.next(seq)).toBe(2n * 6687n + 2n * 2447n + 3n);
  });

  it('says so when it cannot fit, and does not invent a recurrence from too few numbers', () => {
    expect(recurrence([1n, 2n, 7n])).toBeNull();
    const primes = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n];
    expect(closedForm(primes.map((v, i) => ({ params: { n: i + 1 }, value: v })), 5)).toBeNull();
  });
});

describe('formulas agents write (day 9 friction)', () => {
  it('names a value once, in either spelling', () => {
    expect(parseFormula('(B := 4**(n+2))**(n+2) // (B**2 - 2*B - 2) % B - 1')({ n: 3 })).toBe(15n);
    expect(parseFormula('(let (B (pow 4 (+ n 2))) (- (mod (floor (/ (pow B (+ n 2)) (- (* B B) (* 2 B) 2))) B) 1))')({ n: 4 })).toBe(43n);
    expect(parseFormula('(quot 7 2)')({})).toBe(3n);
  });
  it('lists both spellings when a formula cannot be read', () => {
    expect(() => parseFormula('(sqrt n)')({ n: 4 })).toThrow(/Prefix:.*Python style/);
  });
  it('turns the one-way Hanoi recurrence into one exact formula', () => {
    const seq = [1n, 5n, 15n, 43n, 119n, 327n, 895n, 2447n, 6687n];
    const f = recurrenceFormula(recurrence(seq)!, seq, 1)!;
    expect(f).toContain(':=');
    const want = [...seq];
    while (want.length < 60) want.push(2n * want[want.length - 1] + 2n * want[want.length - 2] + 3n);
    want.forEach((v, k) => expect(parseFormula(f)({ n: k + 1 })).toBe(v));
  });
});
