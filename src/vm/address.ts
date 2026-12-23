/**
 * Grain addresses for the anytime VM.
 *
 * A grain is one small computation with a name. Here the name is a quadtree
 * path over the picture: each digit 0-3 picks a quarter of the current
 * square (bit 0 = right half, bit 1 = bottom half). The empty path is the
 * whole picture. The path alone says three things:
 *
 * - where: the square of the picture the grain covers,
 * - how precise: every grain is TILE x TILE pixels, so one more digit is a
 *   quarter of the area at the same pixel count, which is twice the
 *   resolution; the path length is also how many levels the program's
 *   `~`/`@` literals are read at (docs/surreal-coordinates.md),
 * - where it runs: the first digits pick the worker (rendezvous hashing), so
 *   a subtree stays on one machine until that machine goes away.
 *
 * Screens are 2D, so this is the quadtree cousin of the octree places in
 * GFL's literals: the same "one digit deeper = one level finer" rule.
 */

export type Path = string;

/** Square of one grain, in pixels of its own level. */
export interface TileRect {
  /** Picture width and height at this level: tile * 2^level. */
  resolution: number;
  x: number;
  y: number;
  /** Width and height of the tile in pixels (the same at every level). */
  size: number;
}

export const level = (path: Path): number => path.length;

export function tileRect(path: Path, tile: number): TileRect {
  let x = 0;
  let y = 0;
  for (const digit of path) {
    const d = digit.charCodeAt(0) - 48;
    if (d < 0 || d > 3) throw new Error(`Bad grain path '${path}'`);
    x = x * 2 + (d & 1);
    y = y * 2 + (d >> 1);
  }
  return { resolution: tile * 2 ** path.length, x: x * tile, y: y * tile, size: tile };
}

/** Square of a grain in pixels of the final picture. */
export function finalRect(path: Path, finalSize: number): { x: number; y: number; size: number } {
  const size = finalSize / 2 ** path.length;
  const r = tileRect(path, 1);
  return { x: r.x * size, y: r.y * size, size };
}

export const children = (path: Path): Path[] => ['0', '1', '2', '3'].map((d) => path + d);

export const parent = (path: Path): Path | null => (path === '' ? null : path.slice(0, -1));

/** Levels needed so that the last level is `finalSize` pixels with `tile`-pixel grains. */
export function levelCount(finalSize: number, tile: number): number {
  const levels = Math.log2(finalSize / tile);
  if (!Number.isInteger(levels) || levels < 0) {
    throw new Error(`Final size ${finalSize} must be the tile size ${tile} times a power of two`);
  }
  return levels + 1;
}

/** Every grain path up to `maxLevel`, coarse first. */
export function allPaths(maxLevel: number): Path[] {
  const out: Path[] = [''];
  for (let i = 0; i < out.length; i++) {
    if (out[i].length < maxLevel) out.push(...children(out[i]));
  }
  return out;
}

/** 32-bit FNV-1a. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Rendezvous (highest random weight) hashing: the node with the highest
 * hash(key, node) owns the key. When a node leaves, only its keys move, and
 * they spread over the survivors. This is how Orleans-style directories can
 * place a grain without a central table.
 */
export function rendezvous(key: string, nodes: readonly number[]): number {
  let best = -1;
  let bestScore = -1;
  for (const node of nodes) {
    const score = hash(`${key}/${node}`);
    if (score > bestScore) {
      bestScore = score;
      best = node;
    }
  }
  return best;
}

/** The part of a path that decides placement: its first `digits` digits. */
export const placementKey = (path: Path, digits: number): string => path.slice(0, digits);
