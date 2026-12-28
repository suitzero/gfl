/**
 * Drawing cart frames, and comparing two carts frame by frame.
 *
 * `reference` draws with the CPU reference renderer, like the render judge.
 * `fast` draws scenes the photo search can read (spheres, boxes turned about
 * the view axis, a backdrop) with exact ray intersections, which is many
 * times faster and differs from the reference only along a few edge pixels.
 * Two carts are always compared with the same mode.
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { drawScene, sceneFromProgram, UnsupportedProgramError } from '../inverse/photoSearch';
import { FPS, frameSource, runCart, type Cart, type Input } from './cart';

export type DrawMode = 'reference' | 'fast';

/** RGB (3 per pixel, 0..255) of a cart's frame. `fast` falls back to the reference renderer for scenes it cannot draw. */
export function drawCartFrame(cart: Cart, state: readonly number[], frame: number, size: number, mode: DrawMode = 'reference'): Uint8ClampedArray {
  const ast = parseGFL(frameSource(cart, state, frame));
  if (mode === 'fast') {
    try {
      return drawScene(sceneFromProgram(ast), size).rgb;
    } catch (e) {
      if (!(e instanceof UnsupportedProgramError)) throw e;
    }
  }
  const out = renderFrame(ast, { width: size, time: frame / FPS }).color;
  const rgb = new Uint8ClampedArray(size * size * 3);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = out[i * 4 + c];
  return rgb;
}

/** All frames of a run of inputs: inputs.length + 1 pictures. */
export function cartFrames(cart: Cart, inputs: readonly Input[], size: number, mode: DrawMode = 'reference'): Uint8ClampedArray[] {
  return runCart(cart, inputs).map((s, k) => drawCartFrame(cart, s, k, size, mode));
}

/** Root mean square error between two RGB frames, as a fraction of full scale. */
export function frameError(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum / a.length) / 255;
}

export interface Comparison {
  /** Mean over all frames of all runs. */
  meanError: number;
  /** Worst single frame. */
  maxError: number;
  /** Frames with no pixel different. */
  identicalFrames: number;
  frames: number;
}

/** Plays both carts on the same runs of inputs and compares every frame. */
export function compareCarts(a: Cart, b: Cart, runs: readonly (readonly Input[])[], size: number, mode: DrawMode = 'reference'): Comparison {
  let sum = 0, max = 0, identical = 0, frames = 0;
  for (const inputs of runs) {
    const fa = cartFrames(a, inputs, size, mode), fb = cartFrames(b, inputs, size, mode);
    for (let k = 0; k < fa.length; k++) {
      const e = frameError(fa[k], fb[k]);
      sum += e; max = Math.max(max, e); frames++;
      if (e === 0) identical++;
    }
  }
  return { meanError: sum / frames, maxError: max, identicalFrames: identical, frames };
}

/** A repeatable run of inputs: each button held for stretches of a few frames, from a seed. */
export function randomInputs(frames: number, seed: number, buttons: readonly (keyof Input)[] = ['L', 'R', 'A']): Input[] {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const out: Input[] = [];
  let held: Input = {};
  for (let k = 0; k < frames; k++) {
    if (k % 6 === 0) {
      held = {};
      for (const b of buttons) if (rnd() < 0.35) held[b] = true;
      if (held.L && held.R) delete held[rnd() < 0.5 ? 'L' : 'R'];
    }
    out.push({ ...held });
  }
  return out;
}
