import { describe, it, expect } from 'vitest';
import { parseCart, runCart } from './cart';
import { CARTS } from './carts';
import { randomInputs, compareCarts } from './play';
import { bestUnder, bounceLevels, fitCoordinate, fitCount, infer, modelSource, watch, see, type Rule } from './infer';
import { viewFrame, trackBlobs, shadeLabel } from './perceive';
import { gflChars } from '../inverse/charCount';
import { PALETTE } from '../gfl/palette';

const cartOf = (id: string) => parseCart(CARTS.find((c) => c.id === id)!.source);

describe('seeing', () => {
  it('labels a shaded palette color as that color', () => {
    for (const p of [8, 9, 11, 12, 14]) {
      const [r, g, b] = PALETTE[p].rgb;
      expect(shadeLabel(r * 0.6, g * 0.6, b * 0.6)).toBe(p);
    }
  });

  it('finds and follows each object of Bounce', () => {
    const play = watch(cartOf('bounce'), [randomInputs(60, 1)], 48);
    const tracks = trackBlobs(play.frames[0].map((f) => viewFrame(f, 48)));
    expect(tracks.map((t) => t.color).sort((a, b) => a - b)).toEqual([9, 14]);
    expect(tracks.every((t) => t.seen.filter(Boolean).length > 55)).toBe(true);
  });
});

describe('interaction', () => {
  // Paddle's state, read straight from the hidden cart: p x y u v s. Off-screen frames are hidden as the agent would see them.
  const truth = () => {
    const inputs = [1, 2].map((s) => randomInputs(480, s));
    const states = inputs.map((run) => runCart(cartOf('paddle'), run));
    const obs = (i: number) => ({ inputs, values: states.map((st) => Float64Array.from(st.map((s) => (Math.abs(s[i]) > 1 ? NaN : s[i])))) });
    return { ballX: obs(1), ballY: obs(2), paddle: obs(0) };
  };

  it('reads the turning levels and speed of a back-and-forth motion', () => {
    const lv = bounceLevels(truth().ballY)!;
    expect(Math.abs(lv.u0 + 0.023)).toBeLessThan(1e-3);
    expect(Math.abs(lv.s0 - 0.5)).toBeLessThan(0.01);
    // A cart turns the frame after the next value passes the level, so any level within one step fits.
    expect(Math.abs(lv.lo + 0.8)).toBeLessThan(0.023);
  });

  it('explains Paddle\'s ball bouncing off the paddle only when the paddle is under it', { timeout: 120000 }, () => {
    const t = truth();
    const axRule = fitCoordinate(t.ballX)[0].rule;
    const pxRule = fitCoordinate(t.paddle)[0].rule;
    expect(pxRule.kind).toBe('drive');
    const fits = fitCoordinate(t.ballY, [], [{ ax: 0, axRule, px: 2, pxRule }]);
    const c = fits.find((f) => f.rule.kind === 'catch')!;
    expect(c.error).toBeLessThan(0.005);
    expect(fits[0].rule.kind).toBe('catch');
    // As a cart it reads the other two objects' variables.
    const dot = (x: Rule) => ({ color: 7, kind: 'sphere' as const, hw: 0.05, hh: 0.05, x, y: { kind: 'const', c: 0 } as Rule });
    const src = modelSource({ backdrop: { color: 0, tilt: 0 }, objects: [dot(axRule), dot(pxRule), dot(c.rule)] });
    expect(src).toMatch(/\(abs\(- a c\)\)/);
    expect(gflChars(src)).toBe(src.length);
  });
});

describe('counters', () => {
  it('reads Paddle\'s score bar as a count of the ball crossing the floor line near the paddle', { timeout: 120000 }, () => {
    const inputs = [1, 2, 3].map((s) => randomInputs(480, s));
    const seen = see(watch(cartOf('paddle'), inputs, 48));
    const bar = seen.tracks.find((t) => t.track.color === 10)!;
    // The other objects' coordinates, as the hidden cart has them: p x y u v s.
    const states = inputs.map((run) => runCart(cartOf('paddle'), run));
    const series = (index: number, at: number) => ({ index, values: states.map((st) => st.map((s) => s[at])) });
    const fits = fitCount(bar.w, bar.look, [series(3, 2)], [series(2, 1), series(4, 0)], [series(4, 0)]);
    const best = fits[0].rule;
    expect(best.p).toBe(4);
    expect(best.dir).toBe(-1);
    expect(Math.abs(best.step - 0.02)).toBeLessThan(0.005);
    expect(Math.abs(best.at + 0.8)).toBeLessThan(0.05);
    expect(best.w).toBeGreaterThan(0.15);
    expect(best.w).toBeLessThan(0.4);
    // In a cart it keeps last frame's height and counts the crossings.
    const dot = (x: Rule, y: Rule) => ({ color: 7, kind: 'box' as const, hw: 0.05, hh: 0.05, x, y });
    const c0: Rule = { kind: 'const', c: 0 };
    const src = modelSource({ backdrop: { color: 0, tilt: 0 }, objects: [{ ...dot(c0, c0), grow: { ...best, y: 3, x: 2, p: 4 } }, dot(c0, c0), dot(c0, c0)] });
    expect(src).toMatch(/\(\+ [a-z]\(and\(>/);
    expect(() => parseCart(src)).not.toThrow();
  });
});

describe('fitting', () => {
  it('recovers Bounce\'s ball as two bounces with the right speeds and walls', { timeout: 60000 }, () => {
    const play = watch(cartOf('bounce'), [randomInputs(240, 1)], 48);
    const ball = see(play).tracks.find((t) => t.track.color === 14)!;
    const x = fitCoordinate(ball.x)[0].rule, y = fitCoordinate(ball.y)[0].rule;
    expect(x.kind).toBe('bounce');
    expect(y.kind).toBe('bounce');
    if (x.kind === 'bounce' && y.kind === 'bounce') {
      expect(Math.abs(x.u0)).toBeCloseTo(0.023, 2);
      expect(Math.abs(y.u0)).toBeCloseTo(0.017, 2);
      expect(x.hi).toBeCloseTo(0.9, 1);
    }
  });

  it('recovers Paddle\'s paddle as driven by left and right', { timeout: 60000 }, () => {
    const play = watch(cartOf('paddle'), [randomInputs(200, 1), randomInputs(200, 2)], 48);
    const paddle = see(play).tracks.find((t) => t.track.color === 9)!;
    const rule = fitCoordinate(paddle.x)[0].rule;
    expect(rule.kind).toBe('drive');
    if (rule.kind === 'drive') {
      expect(rule.plus).toBe('R');
      expect(rule.a).toBeCloseTo(0.06, 2);
    }
  });

  it('prints models as carts that run', () => {
    const src = modelSource({
      backdrop: { color: 1, tilt: 0 },
      objects: [
        { color: 8, kind: 'box', hw: 0.1, hh: 0.1, x: { kind: 'scroll', s0: 0, v: -0.02, lo: -1, hi: 1 }, y: { kind: 'respawn', s0: 0, src: 0, a: 0.37, b: 1, c: -0.5 } },
        { color: 10, kind: 'sphere', hw: 0.08, hh: 0.08, x: { kind: 'const', c: -0.5 }, y: { kind: 'flap', s0: 0, jump: 0.05, g: 0.004, vmin: -0.06, lo: -1, hi: 1 } },
      ],
    });
    const cart = parseCart(src);
    expect(runCart(cart, randomInputs(120, 4))).toHaveLength(121);
    expect(gflChars(src)).toBe(src.length);
  });
});

describe('inferring a whole cart', () => {
  it('gets Bounce close on runs it never saw, within the budget', { timeout: 300000 }, () => {
    const hidden = cartOf('bounce');
    const play = watch(hidden, [randomInputs(200, 1)], 32);
    const { path } = infer(play);
    const best = bestUnder(path, 600)!;
    expect(best.chars).toBeLessThanOrEqual(600);
    const cmp = compareCarts(hidden, parseCart(best.source), [randomInputs(200, 9)], 32, 'fast');
    const backdrop = compareCarts(hidden, parseCart(path[0].source), [randomInputs(200, 9)], 32, 'fast');
    expect(cmp.meanError).toBeLessThan(backdrop.meanError * 0.75);
  });
});

describe('published recovered carts', () => {
  it('every entry on the games page parses as a cart and fits its budget', async () => {
    const { readFileSync } = await import('node:fs');
    const { checkInverse } = await import('./inverseRun');
    const results = JSON.parse(readFileSync('public/games/inverse.json', 'utf8'));
    expect(checkInverse(results)).toBe(results.carts.reduce((s: number, c: { entries: unknown[] }) => s + c.entries.length, 0));
  });
});

describe('videos', () => {
  it('finds the pendulum swing as a wave at the right frequency', { timeout: 120000 }, async () => {
    const { VIDEOS } = await import('./videos');
    const v = VIDEOS.find((x) => x.id === 'pendulum')!;
    const frames = v.frames(32, 120);
    const seen = see({ inputs: [Array.from({ length: 119 }, () => ({}))], frames: [frames], size: 32 });
    const bob = seen.tracks.find((t) => t.track.color === 10)!;
    const rule = fitCoordinate(bob.x)[0].rule;
    expect(rule.kind).toBe('wave');
    if (rule.kind === 'wave') expect(rule.w).toBeCloseTo(2.2 / 30, 3);
  });

  it('every published video entry parses as a cart and fits its budget', async () => {
    const { readFileSync } = await import('node:fs');
    const { checkVideos } = await import('./videoRun');
    const results = JSON.parse(readFileSync('public/games/video.json', 'utf8'));
    expect(checkVideos(results)).toBe(results.videos.reduce((s: number, v: { entries: unknown[] }) => s + v.entries.length, 0));
  });
});
