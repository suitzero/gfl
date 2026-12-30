/**
 * What a worker does: render one grain, a TILE x TILE square of the picture
 * at the resolution its path names. This is GFL's kernel for StreetVM's
 * distributed runtime (`@suitzero/anytime-vm`): StreetVM moves grains
 * between workers and never looks inside them; this file says what a grain
 * is, how to check one, and how a lying worker lies in experiments.
 */
import type { FromWorker as StreetFromWorker, GrainKernel, ToWorker as StreetToWorker } from '@suitzero/anytime-vm';
import { parseGFL } from '../gfl/parser';
import { interpret, addScaled, type CompiledScene } from '../gfl/interpreter';
import { cameraBasis, pixelRay, march, shadeHit, type CameraBasis } from '../gfl/cpuRender';
import { literalDepth } from '../gfl/compact';
import { tileRect, type Path } from './address';

/** The program every worker receives. */
export interface GrainSpec {
  source: string;
  time: number;
  tile: number;
  levels: number;
}

/** Messages from the supervisor to a worker. */
export type ToWorker = StreetToWorker<GrainSpec, Uint8ClampedArray>;
/** Messages from a worker to the supervisor. */
export type FromWorker = StreetFromWorker<Uint8ClampedArray>;

/** A program compiled at every literal depth it needs, compiled lazily. */
export class SceneCache {
  readonly source: string;
  readonly time: number;
  readonly depth: number;
  private readonly scenes = new Map<number, { scene: CompiledScene; cam: CameraBasis }>();

  constructor(source: string, time = 0) {
    this.source = source;
    this.time = time;
    this.depth = literalDepth(source);
    this.at(this.depth); // throws now if the program is broken
  }

  /** The program with every literal read at `levels` levels (capped at its own depth). */
  at(levels: number): { scene: CompiledScene; cam: CameraBasis } {
    const depth = Math.min(levels, this.depth);
    let entry = this.scenes.get(depth);
    if (!entry) {
      const scene = interpret(parseGFL(this.source, { depth }), { time: this.time });
      entry = { scene, cam: cameraBasis(scene.camera) };
      this.scenes.set(depth, entry);
    }
    return entry;
  }
}

/** RGBA of one pixel of a level's picture, written at `out[offset..offset+3]`. */
export function renderPixel(
  cache: SceneCache, levels: number, resolution: number, col: number, row: number,
  out: Uint8ClampedArray, offset: number,
): void {
  const { scene, cam } = cache.at(levels);
  out[offset] = out[offset + 1] = out[offset + 2] = 0;
  out[offset + 3] = 255;
  const field = scene.field;
  if (!field) return;
  const dir = pixelRay(cam, col, row, resolution, resolution);
  const t = march(field, cam.position, dir);
  if (t === Infinity) return;
  shadeHit(field, addScaled(cam.position, dir, t), out, offset);
}

/** Literal levels for a grain: its path length, except that the last level reads the program exactly. */
export const literalLevels = (path: Path, levels: number): number => (path.length >= levels - 1 ? Infinity : path.length);

/**
 * The grain's pixels, row by row. A grain at level L is the program read at L
 * literal levels and drawn at tile * 2^L pixels; the last of `levels` levels is
 * exactly `renderFrame` of the full program at the final size.
 */
export function renderGrain(cache: SceneCache, path: Path, tile: number, levels: number): Uint8ClampedArray {
  const rect = tileRect(path, tile);
  const literals = literalLevels(path, levels);
  const out = new Uint8ClampedArray(tile * tile * 4);
  for (let j = 0; j < tile; j++) {
    for (let i = 0; i < tile; i++) {
      renderPixel(cache, literals, rect.resolution, rect.x + i, rect.y + j, out, (j * tile + i) * 4);
    }
  }
  return out;
}

/** GFL's grains for StreetVM's workers. */
export const gflKernel: GrainKernel<GrainSpec, Uint8ClampedArray> = {
  load(spec) {
    const cache = new SceneCache(spec.source, spec.time);
    return (path) => renderGrain(cache, path, spec.tile, spec.levels);
  },
  /** A faulty machine: change a share of the pixels to a wrong color. */
  corrupt(pixels, share, random) {
    for (let p = 0; p < pixels.length / 4; p++) {
      if (random() < share) {
        pixels[p * 4] ^= 0xff;
        pixels[p * 4 + 1] = (pixels[p * 4 + 1] + 97) & 0xff;
      }
    }
    return pixels;
  },
  transfer: (pixels) => [pixels.buffer as ArrayBuffer],
};

/**
 * The health clause `(agrees :samples k)`: k random pixels of the tile,
 * redrawn here, must match exactly. The renderer is deterministic, so any
 * difference means the worker is wrong. `onSample` counts pixels checked.
 */
export function spotCheck(spec: GrainSpec, samples: number, onSample: () => void = () => {}) {
  const checker = new SceneCache(spec.source, spec.time);
  const mine = new Uint8ClampedArray(4);
  return (path: Path, pixels: Uint8ClampedArray, random: () => number): boolean => {
    if (pixels.length !== spec.tile * spec.tile * 4) return false;
    const rect = tileRect(path, spec.tile);
    for (let k = 0; k < samples; k++) {
      const i = Math.floor(random() * spec.tile);
      const j = Math.floor(random() * spec.tile);
      renderPixel(checker, literalLevels(path, spec.levels), rect.resolution, rect.x + i, rect.y + j, mine, 0);
      onSample();
      const at = (j * spec.tile + i) * 4;
      for (let c = 0; c < 4; c++) if (pixels[at + c] !== mine[c]) return false;
    }
    return true;
  };
}
