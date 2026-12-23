import { describe, it, expect } from 'vitest';
import {
  addressAxes, addressFrame, addressNear, addressOffset, addressPoint, signExpansion, simplestBetween,
  simplestNear, subtree, surrealValue, treeNode, truncateSigns,
} from './surreal';
import { parseGFL } from './parser';
import { getParam } from './schema';

describe('sign expansions', () => {
  it('reads the numbers of the first days', () => {
    const cases: [string, number][] = [
      ['', 0], ['+', 1], ['++', 2], ['-', -1], ['+-', 0.5], ['+-+', 0.75], ['+--', 0.25],
      ['--+', -1.5], ['++-', 1.5], ['-+', -0.5], ['+--+', 0.375],
    ];
    for (const [signs, value] of cases) expect(surrealValue(signs)).toBe(value);
  });

  it('round-trips dyadic numbers', () => {
    for (const x of [0, 1, -3, 0.5, 0.375, -2.75, 5.125, 1 / 1024]) {
      expect(surrealValue(signExpansion(x))).toBe(x);
    }
  });

  it('treats a prefix as the interval of its subtree', () => {
    const node = treeNode('+-+');
    expect(node).toEqual({ value: 0.75, lo: 0.5, hi: 1 });
    for (const child of subtree('+-+', 4)) {
      const v = surrealValue(child);
      expect(v).toBeGreaterThan(node.lo);
      expect(v).toBeLessThan(node.hi);
    }
    expect(treeNode('++')).toEqual({ value: 2, lo: 1, hi: Infinity });
  });

  it('picks the simplest number in an interval (Conway)', () => {
    expect(simplestBetween(-5, 5)).toBe('');
    expect(simplestBetween(2.2, 7)).toBe('+++');
    expect(simplestBetween(0.3, 0.45)).toBe('+--+');
    expect(simplestBetween(-1.3, -1.2)).toBe('--++');
    expect(surrealValue(simplestNear(Math.PI, 0.01))).toBeCloseTo(Math.PI, 1);
  });

  it('gets more precise one sign at a time', () => {
    const signs = signExpansion(0.6875);
    let previous = Infinity;
    for (let depth = 1; depth <= signs.length; depth++) {
      const error = Math.abs(surrealValue(truncateSigns(signs, depth)) - 0.6875);
      expect(error).toBeLessThanOrEqual(previous);
      previous = error;
    }
    expect(previous).toBe(0);
  });

  it('never truncates a literal to nothing', () => {
    expect(truncateSigns('+--+', 0)).toBe('+');
    expect(truncateSigns('', 0)).toBe('');
  });
});

describe('octree addresses', () => {
  it('puts each digit in one octant, x in bit 0', () => {
    expect(addressOffset('')).toEqual([0, 0, 0]);
    expect(addressOffset('7')).toEqual([0.5, 0.5, 0.5]);
    expect(addressOffset('1')).toEqual([0.5, -0.5, -0.5]);
    expect(addressOffset('70')).toEqual([0.25, 0.25, 0.25]);
  });

  it('is three bisection paths interleaved', () => {
    expect(addressAxes('70')).toEqual(['+-', '+-', '+-']);
    // An axis path b of the root cube is the surreal number b0 (not b0) b1 b2 ...
    const flip = (s: string) => (s === '+' ? '-' : '+');
    const axes = addressAxes('3516');
    const offset = addressOffset('3516');
    axes.forEach((b, a) => expect(offset[a]).toBe(surrealValue(b[0] + flip(b[0]) + b.slice(1))));
  });

  it('finds the shortest address within a tolerance', () => {
    const frame = { center: [0, 0, 0] as [number, number, number], half: 2 };
    const point: [number, number, number] = [0.6, -1.1, 0.3];
    const digits = addressNear(point, 0.05, frame)!;
    const p = addressPoint(digits, frame);
    for (let a = 0; a < 3; a++) expect(Math.abs(p[a] - point[a])).toBeLessThanOrEqual(0.05);
    // One digit fewer is not close enough.
    const coarser = addressPoint(digits.slice(0, -1), frame);
    expect([0, 1, 2].some((a) => Math.abs(coarser[a] - point[a]) > 0.05)).toBe(true);
    expect(addressNear([3, 0, 0], 0.1, frame)).toBeNull();
  });

  it('names sub-frames', () => {
    expect(addressFrame('7', { center: [0, 0, 0], half: 2 })).toEqual({ center: [1, 1, 1], half: 1 });
  });
});

describe('frame-relative literals in GFL', () => {
  const radius = (src: string, depth?: number) => getParam(parseGFL(src, { depth }), 'radius');
  const center = (src: string, depth?: number) => getParam(parseGFL(src, { depth }), 'center');

  it('reads ~ as a length in frame units', () => {
    expect(radius('(sphere :radius ~+-)')).toBe(0.5);
    expect(radius('(frame :size 4 (sphere :radius ~+-))')).toBe(2);
    expect(radius('(frame :size ~++ (frame :size ~+- (sphere :radius ~+)))')).toBe(1);
  });

  it('reads @ as a place in the frame', () => {
    expect(center('(sphere :center @7)')).toEqual([0.5, 0.5, 0.5]);
    expect(center('(frame :size 2 (sphere :center @70))')).toEqual([0.5, 0.5, 0.5]);
    expect(center('(frame :at @7 :size ~+- (sphere :center @))')).toEqual([0.5, 0.5, 0.5]);
    expect(center('(frame :at [1 0 0] (sphere :center @1))')).toEqual([1.5, -0.5, -0.5]);
  });

  it('lets literals work inside expressions and functions, in the caller\'s frame', () => {
    expect(radius('(sphere :radius (* 2 ~+--))')).toBe(0.5);
    const src = `(define (ball) (sphere :radius ~+-))
      (union (ball) (frame :size 4 (ball)))`;
    const ast = parseGFL(src);
    expect(ast.children.map((c) => getParam(c, 'radius'))).toEqual([0.5, 2]);
  });

  it('coarsens every literal at a lower depth', () => {
    const src = '(frame :size 2 (sphere :radius ~+-+ :center @7361))';
    expect(radius(src, 1)).toBe(2);
    expect(radius(src, 2)).toBe(1);
    expect(radius(src)).toBe(1.5);
    expect(center(src, 0)).toEqual([0, 0, 0]);
    expect(center(src, 1)).toEqual([1, 1, 1]);
    expect(center(src)).toEqual(addressPoint('7361', { center: [0, 0, 0], half: 2 }));
  });

  it('reports bad literals with their position', () => {
    expect(() => parseGFL('(sphere :radius ~+x)')).toThrow(/Surreal literal '~\+x'.*line 1, column 17/);
    expect(() => parseGFL('(sphere :center @78)')).toThrow(/digits 0 to 7/);
    expect(() => parseGFL('(sphere :radius @7)')).toThrow(/Expected a number|must be a number/);
    expect(() => parseGFL('(frame :size -1 (sphere))')).toThrow(/greater than 0/);
    expect(() => parseGFL('(frame :wide 2 (sphere))')).toThrow(/Unknown parameter ':wide' for 'frame'/);
    expect(() => parseGFL('(frame (sphere) (box))')).toThrow(/'frame' is written/);
    expect(() => parseGFL('(define frame 2) (sphere)')).toThrow(/built-in name/);
  });

  it('places the camera so the frame fills a share of the picture', () => {
    const ast = parseGFL('(frame :size 2 (scene (camera :position [0 3 4] :fill 0.5) (sphere :radius ~+)))');
    const camera = ast.children[0];
    const [x, y, z] = getParam(camera, 'position') as number[];
    // A 45 degree view shows d * tan(22.5 degrees) above and below the center, and that must be 2 / 0.5.
    expect(Math.hypot(x, y, z)).toBeCloseTo(4 / Math.tan((22.5 * Math.PI) / 180));
    expect(y / z).toBeCloseTo(3 / 4);
  });
});

describe('packed signs', () => {
  it('stands each octal digit for three signs', async () => {
    const { packSigns, unpackSigns } = await import('./surreal');
    expect(unpackSigns('+-5')).toBe('+-+-+');
    expect(unpackSigns('07')).toBe('---+++');
    for (const signs of ['', '+', '+-', '+--++--+-', '---+-+--+++', '++++-']) {
      expect(unpackSigns(packSigns(signs))).toBe(signs);
    }
    expect(packSigns('+--++--+-')).toBe('+-31-');
    expect(getParam(parseGFL('(sphere :radius ~+-31-)'), 'radius')).toBe(surrealValue('+--++--+-'));
  });
});
