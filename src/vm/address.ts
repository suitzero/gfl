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
 *
 * The tree itself (paths, children, rendezvous placement) is StreetVM's
 * (`@suitzero/anytime-vm`); this file adds what a path means for a picture.
 */

export { allPaths, children, hash, level, parent, placementKey, rendezvous, type Path } from '@suitzero/anytime-vm';
import type { Path } from '@suitzero/anytime-vm';

/** Square of one grain, in pixels of its own level. */
export interface TileRect {
  /** Picture width and height at this level: tile * 2^level. */
  resolution: number;
  x: number;
  y: number;
  /** Width and height of the tile in pixels (the same at every level). */
  size: number;
}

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

/** Levels needed so that the last level is `finalSize` pixels with `tile`-pixel grains. */
export function levelCount(finalSize: number, tile: number): number {
  const levels = Math.log2(finalSize / tile);
  if (!Number.isInteger(levels) || levels < 0) {
    throw new Error(`Final size ${finalSize} must be the tile size ${tile} times a power of two`);
  }
  return levels + 1;
}
