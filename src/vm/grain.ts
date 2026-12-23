/**
 * What a worker does: render one grain, a TILE x TILE square of the picture
 * at the resolution its path names. Pure code with no threads, so the same
 * executor runs in a Node worker thread, a browser Web Worker, the
 * supervisor's own spot checks and the tests.
 */
import { parseGFL } from '../gfl/parser';
import { interpret, addScaled, type CompiledScene } from '../gfl/interpreter';
import { cameraBasis, pixelRay, march, shadeHit, type CameraBasis } from '../gfl/cpuRender';
import { literalDepth } from '../gfl/compact';
import { tileRect, type Path } from './address';

/** Messages from the supervisor to a worker. */
export type ToWorker =
  | { type: 'program'; source: string; time: number; tile: number; levels: number; heartbeatMs: number }
  | { type: 'grain'; id: number; path: Path }
  /** Fault injection for experiments: lie about a share of pixels, or do the work `amount` times. */
  | { type: 'fault'; mode: 'none' | 'lie' | 'slow'; amount: number };

/** Messages from a worker to the supervisor. */
export type FromWorker =
  | { type: 'ready'; ms: number }
  | { type: 'beat' }
  | { type: 'done'; id: number; path: Path; pixels: Uint8ClampedArray; ms: number }
  | { type: 'error'; id: number; message: string };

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

/** The worker's message handler. Returns the reply, if any. */
export function createExecutor(now: () => number = () => performance.now()): (msg: ToWorker) => FromWorker | null {
  let cache: SceneCache | null = null;
  let tile = 16;
  let levels = 1;
  let fault: { mode: 'none' | 'lie' | 'slow'; amount: number } = { mode: 'none', amount: 0 };
  let lies = 0;

  return (msg) => {
    if (msg.type === 'program') {
      const start = now();
      cache = new SceneCache(msg.source, msg.time);
      tile = msg.tile;
      levels = msg.levels;
      return { type: 'ready', ms: now() - start };
    }
    if (msg.type === 'fault') {
      fault = { mode: msg.mode, amount: msg.amount };
      return null;
    }
    if (!cache) return { type: 'error', id: msg.id, message: 'No program yet' };
    const start = now();
    try {
      let pixels = renderGrain(cache, msg.path, tile, levels);
      if (fault.mode === 'slow') {
        // A slow machine: redo the same work, so the delay is real CPU time.
        for (let k = 1; k < fault.amount; k++) pixels = renderGrain(cache, msg.path, tile, levels);
      }
      if (fault.mode === 'lie') {
        // A faulty machine: change a share of the pixels to a wrong color.
        const count = tile * tile;
        for (let p = 0; p < count; p++) {
          lies = (Math.imul(lies, 1103515245) + 12345) >>> 0;
          if ((lies >>> 8) / 0x1000000 < fault.amount) {
            pixels[p * 4] ^= 0xff;
            pixels[p * 4 + 1] = (pixels[p * 4 + 1] + 97) & 0xff;
          }
        }
      }
      return { type: 'done', id: msg.id, path: msg.path, pixels, ms: now() - start };
    } catch (e) {
      return { type: 'error', id: msg.id, message: e instanceof Error ? e.message : String(e) };
    }
  };
}
