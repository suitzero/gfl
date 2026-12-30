import { describe, expect, it } from 'vitest';
import { StateIndex } from './states';

describe('StateIndex', () => {
  it('hands out indexes in order, finds repeats, and survives growth', () => {
    const set = new StateIndex(3, 4);
    const rows: number[][] = [];
    for (let a = 0; a < 20; a++) for (let b = 0; b < 20; b++) rows.push([a, b, a * b]);
    rows.forEach((r, i) => expect(set.add(r)).toBe(i));
    rows.forEach((r, i) => expect(set.add(r)).toBe(-1 - i));
    rows.forEach((r, i) => expect(set.indexOf(r)).toBe(i));
    expect(set.indexOf([0, 0, 1])).toBe(-1);
    expect(set.size).toBe(400);
  });

  it('keeps values its hash folds together apart: fractions, negatives, numbers past 2^32', () => {
    const set = new StateIndex(1);
    const vals = [0.25, 0.75, -1, 2 ** 32, 2 ** 32 + 1, 2 ** 40, -(2 ** 40), 0];
    vals.forEach((v, i) => expect(set.add([v])).toBe(i));
    vals.forEach((v, i) => expect(set.indexOf([v])).toBe(i));
  });
});
