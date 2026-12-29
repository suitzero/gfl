/**
 * GFL helpers for the category game: build scene source, render it with the
 * reference CPU renderer, and decide whether two scenes draw the same picture.
 * Two diagrams are "the same arrow" exactly when their GFL programs draw the same
 * picture, which is how every diagram level is judged.
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame, type Frame } from '../gfl/cpuRender';

/** Front view, far away with a narrow lens so it looks almost flat. */
export const FRONT = '(camera :position [0 1.2 40] :fov 5.4)';
/** Straight down from far above: the map view used by the functor level. */
export const TOP = '(camera :position [0 60 0] :fov 2.8)';
/** Close-up for the small input pictures. */
export const THUMB = '(camera :position [0 1.2 40] :fov 2.2)';

export const W = 192;
export const H = 144;

export function scene(shape: string, camera = FRONT): string {
  return `(scene ${camera} ${shape})`;
}

const cache = new Map<string, Frame>();

/** Renders a scene source (cached). Throws a ParseError on bad source. */
export function render(source: string, width = W, height = H): Frame {
  const key = `${width}x${height}:${source}`;
  let frame = cache.get(key);
  if (!frame) {
    frame = renderFrame(parseGFL(source), { width, height });
    if (cache.size > 400) cache.clear();
    cache.set(key, frame);
  }
  return frame;
}

/** Pixels whose palette material differs (background counts as its own material). */
export function diffMask(a: Frame, b: Frame): Uint8Array {
  const n = a.width * a.height;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = a.material[i] === b.material[i] ? 0 : 1;
  return mask;
}

/** Same picture: fewer than 0.4% of pixels differ in material. */
export function samePicture(a: Frame, b: Frame): boolean {
  const mask = diffMask(a, b);
  let n = 0;
  for (const m of mask) n += m;
  return n <= a.width * a.height * 0.004;
}

export function sameScene(a: string, b: string): boolean {
  return samePicture(render(a), render(b));
}

/** Copies a frame onto a canvas. With `diff`, differing pixels are tinted magenta. */
export function paint(canvas: HTMLCanvasElement, frame: Frame, diff?: Uint8Array): void {
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(frame.width, frame.height);
  const c = frame.color;
  for (let i = 0; i < frame.width * frame.height; i++) {
    let r = c[i * 4], g = c[i * 4 + 1], b = c[i * 4 + 2];
    if (frame.material[i] < 0) { r = 24; g = 28; b = 36; }
    if (diff && diff[i]) { r = (r + 255 * 2) / 3; g = g / 3; b = (b + 255 * 2) / 3; }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
