import { describe, it, expect } from 'vitest';
import { parseCart, runCart, stepCart, frameSource, CartError } from './cart';
import { CARTS, cartChars } from './carts';
import { cartFrames, compareCarts, drawCartFrame, frameError, randomInputs } from './play';
import { parseGFL } from '../gfl/parser';

const cart = (id: string) => parseCart(CARTS.find((c) => c.id === id)!.source);

describe('carts', () => {
  it('every cart parses, runs 300 frames and draws', () => {
    for (const info of CARTS) {
      const c = parseCart(info.source);
      const states = runCart(c, randomInputs(300, 7));
      expect(states).toHaveLength(301);
      for (const k of [0, 150, 300]) expect(() => parseGFL(frameSource(c, states[k], k))).not.toThrow();
      expect(cartChars(info)).toBeLessThan(800);
    }
  });

  it('is deterministic: the same buttons give the same frames', () => {
    const c = cart('paddle');
    const inputs = randomInputs(60, 3);
    const a = cartFrames(c, inputs, 24, 'fast'), b = cartFrames(c, inputs, 24, 'fast');
    expect(a.every((f, k) => frameError(f, b[k]) === 0)).toBe(true);
  });

  it('buttons matter where the game reads them', () => {
    const c = cart('paddle');
    const left = runCart(c, Array.from({ length: 20 }, () => ({ L: true })));
    const right = runCart(c, Array.from({ length: 20 }, () => ({ R: true })));
    expect(left[20][0]).toBeLessThan(0);
    expect(right[20][0]).toBeGreaterThan(0);
    // Bounce has no buttons.
    const b = cart('bounce');
    expect(compareCarts(b, b, [randomInputs(30, 1), randomInputs(30, 2)], 16, 'fast').meanError).toBe(0);
    const r1 = runCart(b, randomInputs(30, 1)), r2 = runCart(b, randomInputs(30, 2));
    expect(r1).toEqual(r2);
  });

  it('flap jumps on a press, not while held', () => {
    const c = cart('flap');
    const held = runCart(c, Array.from({ length: 10 }, () => ({ A: true })));
    expect(held[1][1]).toBeCloseTo(0.05);
    expect(held[2][1]).toBeLessThan(0.05);
  });

  it('fast frames match reference frames except along edges', () => {
    const c = cart('dodge');
    const states = runCart(c, randomInputs(40, 5));
    for (const k of [0, 20, 40]) {
      expect(frameError(drawCartFrame(c, states[k], k, 32, 'fast'), drawCartFrame(c, states[k], k, 32, 'reference'))).toBeLessThan(0.05);
    }
  });

  it('steps all names at once from the current values', () => {
    const c = parseCart('(state a 1 b 2)(step a b b a)(sphere :radius (+ .1 (* .1 a)))');
    expect(stepCart(c, c.start, {}, 0)).toEqual([2, 1]);
  });

  it('refuses broken carts with a clear message', () => {
    expect(() => parseCart('(sphere)')).toThrow(CartError);
    expect(() => parseCart('(state x 0)(step y 1)(sphere)')).toThrow(/not in \(state/);
    expect(() => parseCart('(state x 0)(step x (+ x q))(sphere)')).toThrow(/Unknown name 'q'/);
    expect(() => parseCart('(state L 0)(sphere)')).toThrow(/reserved/);
    expect(() => parseCart('(state x 0)(step x (/ 1 x))(sphere)')).toThrow(/became/);
  });
});
