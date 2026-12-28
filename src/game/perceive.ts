/**
 * Seeing a game: from frames (pixels only) to tracked objects.
 *
 * The frames come from GFL scenes lit by one fixed light, so a surface's
 * color is its palette color times a brightness. Each pixel is labeled with
 * the palette entry it is a shade of; the most common color is the backdrop;
 * same-label pixels that touch form an object; objects are followed from
 * frame to frame by label and nearest position. Positions and sizes are
 * turned back into world units on the z = 0 plane, where carts draw.
 *
 * This is deliberately simple: it sees spheres and boxes facing the camera
 * well, and it can mix up two objects of the same color when they cross.
 */
import { PALETTE } from '../gfl/palette';
import { cameraBasis } from '../gfl/cpuRender';

const CAMERA = cameraBasis({ position: [0, 0, 2.5], fov: 45 });
const DEPTH = 2.5;

/** Palette entry a pixel is most likely a shade of. */
export function shadeLabel(r: number, g: number, b: number): number {
  let best = 0, bestD = Infinity;
  for (let p = 0; p < PALETTE.length; p++) {
    const [pr, pg, pb] = PALETTE[p].rgb;
    const nn = pr * pr + pg * pg + pb * pb;
    const k = nn ? Math.min(Math.max((r * pr + g * pg + b * pb) / nn, 0.15), 1.25) : 0;
    const d = (r - Math.min(255, k * pr)) ** 2 + (g - Math.min(255, k * pg)) ** 2 + (b - Math.min(255, k * pb)) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** World x on the z = 0 plane for a pixel column (can be fractional). */
export const worldX = (col: number, size: number) => ((col + 0.5 - size / 2) / size) * (DEPTH / CAMERA.focal);
export const worldY = (row: number, size: number) => ((size / 2 - row - 0.5) / size) * (DEPTH / CAMERA.focal);
/** World length of `pixels` on the z = 0 plane. */
export const worldLength = (pixels: number, size: number) => (pixels / size) * (DEPTH / CAMERA.focal);

export interface Blob {
  color: number;
  /** World center (mean of the blob's pixels, finer than one pixel) and half extents, on z = 0. */
  x: number;
  y: number;
  /** Middle of the bounding box, which with hw and hh gives the edges. */
  bx: number;
  by: number;
  hw: number;
  hh: number;
  pixels: number;
  /** Share of the bounding box covered: about 0.79 for a ball, 1 for a box. */
  fill: number;
  /** Touches the picture's edge, so its center and size are cut off. */
  clipped: boolean;
  /** Which edges it touches: left, right, top, bottom. */
  edges: { l: boolean; r: boolean; t: boolean; b: boolean };
}

export interface FrameView {
  backdrop: number;
  blobs: Blob[];
}

/** Most common exact color, and its palette label. */
function backdropOf(rgb: Uint8ClampedArray): { key: number; label: number; rgb: [number, number, number] } {
  const counts = new Map<number, number>();
  for (let i = 0; i < rgb.length; i += 3) {
    const key = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let key = 0, most = -1;
  for (const [k, n] of counts) if (n > most) { most = n; key = k; }
  const c: [number, number, number] = [(key >> 16) & 255, (key >> 8) & 255, key & 255];
  return { key, label: shadeLabel(...c), rgb: c };
}

/** Objects in one frame. Blobs smaller than `minPixels` are dropped as noise. */
export function viewFrame(rgb: Uint8ClampedArray, size: number, minPixels = 3): FrameView {
  const bg = backdropOf(rgb);
  const n = size * size;
  const label = new Int8Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    if (Math.abs(r - bg.rgb[0]) + Math.abs(g - bg.rgb[1]) + Math.abs(b - bg.rgb[2]) <= 6) continue;
    label[i] = shadeLabel(r, g, b);
  }
  const seen = new Uint8Array(n);
  const blobs: Blob[] = [];
  const stack: number[] = [];
  for (let start = 0; start < n; start++) {
    if (label[start] < 0 || seen[start]) continue;
    const color = label[start];
    let x0 = size, x1 = -1, y0 = size, y1 = -1, count = 0, sx = 0, sy = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % size, y = (i - x) / size;
      count++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const near = [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, y > 0 ? i - size : -1, y < size - 1 ? i + size : -1];
      for (const j of near) {
        if (j >= 0 && !seen[j] && label[j] === color) { seen[j] = 1; stack.push(j); }
      }
    }
    if (count < minPixels) continue;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    blobs.push({
      color,
      x: worldX(sx / count, size), y: worldY(sy / count, size),
      bx: worldX((x0 + x1) / 2, size), by: worldY((y0 + y1) / 2, size),
      hw: worldLength(w, size) / 2, hh: worldLength(h, size) / 2,
      pixels: count, fill: count / (w * h),
      clipped: x0 === 0 || y0 === 0 || x1 === size - 1 || y1 === size - 1,
      edges: { l: x0 === 0, r: x1 === size - 1, t: y0 === 0, b: y1 === size - 1 },
    });
  }
  return { backdrop: bg.label, blobs };
}

export interface Track {
  id: number;
  color: number;
  /** One entry per frame; null where the object was not seen. */
  seen: (Blob | null)[];
}

/**
 * Follows blobs across frames. Each frame, blobs and tracks of the same
 * color are paired closest first, so an object that wraps or respawns far
 * away still keeps its track when it is the only one left to pair. A color
 * gets a new track only when a frame shows more of its blobs than it has
 * tracks. Unseen tracks keep their place and can be picked up again.
 */
export function trackBlobs(views: readonly FrameView[]): Track[] {
  const tracks: Track[] = [];
  const lastSeen = new Map<number, Blob>();
  // Usual size of each track, from its unclipped sightings, so two objects of one color that touch and part are told apart by size.
  const sizes = new Map<number, number[]>();
  const usual = (id: number, fallback: Blob) => {
    const s = sizes.get(id);
    if (!s?.length) return [fallback.hw, fallback.hh];
    const sorted = (i: number) => s.filter((_, j) => j % 2 === i).sort((a, b) => a - b);
    const w = sorted(0), h = sorted(1);
    return [w[w.length >> 1], h[h.length >> 1]];
  };
  views.forEach((view, k) => {
    const pairs: { t: Track; b: Blob; d: number }[] = [];
    for (const b of view.blobs) {
      for (const t of tracks) {
        const last = lastSeen.get(t.id);
        if (t.color !== b.color || !last) continue;
        const [w, h] = usual(t.id, last);
        const sizeOff = b.clipped ? 0 : Math.abs(w - b.hw) + Math.abs(h - b.hh);
        pairs.push({ t, b, d: Math.hypot(last.x - b.x, last.y - b.y) + 4 * sizeOff });
      }
    }
    pairs.sort((a, b) => a.d - b.d);
    const usedT = new Set<number>(), usedB = new Set<Blob>();
    for (const { t, b } of pairs) {
      if (usedT.has(t.id) || usedB.has(b)) continue;
      usedT.add(t.id); usedB.add(b);
      t.seen[k] = b;
      lastSeen.set(t.id, b);
      if (!b.clipped) {
        const s = sizes.get(t.id) ?? [];
        s.push(b.hw, b.hh);
        if (s.length > 40) s.splice(0, 2);
        sizes.set(t.id, s);
      }
    }
    for (const b of view.blobs) {
      if (usedB.has(b)) continue;
      const t: Track = { id: tracks.length, color: b.color, seen: Array(k).fill(null) };
      t.seen[k] = b;
      tracks.push(t);
      lastSeen.set(t.id, b);
      usedT.add(t.id);
    }
    for (const t of tracks) if (!usedT.has(t.id)) t.seen[k] = null;
  });
  return tracks;
}
