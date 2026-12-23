/**
 * The picture as the VM's results arrive: every finished grain is painted
 * over its square, scaled up to the final size. A deeper grain always arrives
 * after its parent, so the finest level painted so far wins, and a square
 * whose worker died simply keeps its coarser level.
 */
import { finalRect, type Path } from './address';

export class Picture {
  readonly data: Uint8ClampedArray;
  /** Level painted at each final pixel; -1 until the first grain arrives. */
  readonly levels: Int8Array;

  readonly size: number;
  readonly tile: number;

  constructor(size: number, tile: number) {
    this.size = size;
    this.tile = tile;
    this.data = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) this.data[i * 4 + 3] = 255;
    this.levels = new Int8Array(size * size).fill(-1);
  }

  paint(path: Path, pixels: Uint8ClampedArray): void {
    const rect = finalRect(path, this.size);
    const scale = this.tile / rect.size;
    for (let y = 0; y < rect.size; y++) {
      const ty = Math.floor(y * scale);
      for (let x = 0; x < rect.size; x++) {
        const tx = Math.floor(x * scale);
        const to = (rect.y + y) * this.size + rect.x + x;
        if (this.levels[to] > path.length) continue;
        this.levels[to] = path.length;
        this.data.set(pixels.subarray((ty * this.tile + tx) * 4, (ty * this.tile + tx) * 4 + 4), to * 4);
      }
    }
  }

  /** Share of the picture painted at `level` or finer. */
  coverage(level: number): number {
    let n = 0;
    for (const l of this.levels) if (l >= level) n++;
    return n / this.levels.length;
  }
}
