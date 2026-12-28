import { describe, it, expect } from 'vitest';
import { parseCart, runCart } from './cart';
import { CARTS } from './carts';
import { playSeeking, playFor, PLAY_DEFAULTS } from './activePlay';

const cartOf = (id: string) => parseCart(CARTS.find((c) => c.id === id)!.source);

describe('choosing buttons', () => {
  it('finds the paddle it moves and steers it under the ball', { timeout: 60000 }, () => {
    const p = playSeeking(cartOf('paddle'), 600, 48, 1, 240);
    expect(p.controlled).toBe(9); // orange: the paddle
    expect(p.frames[0].length).toBe(601);
    // After the warm-up the paddle follows the ball: its distance under the ball shrinks.
    const st = runCart(cartOf('paddle'), p.inputs[0]);
    const gap = (from: number, to: number) => st.slice(from, to).reduce((a, s) => a + Math.abs(s[0] - s[1]), 0) / (to - from);
    expect(gap(400, 600)).toBeLessThan(gap(0, 240));
  });

  it('spends the same frames whichever way it plays', { timeout: 60000 }, () => {
    const settings = { ...PLAY_DEFAULTS, frames: 120, warmup: 60 };
    for (const s of ['random-short', 'random-long', 'seek'] as const) {
      const play = playFor(cartOf('dodge'), s, settings);
      expect(play.inputs.reduce((a, r) => a + r.length, 0)).toBe(120);
    }
  });
});
