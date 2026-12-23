import { describe, expect, it } from 'vitest';
import { parseGFL } from './parser';
import { renderFrame } from './cpuRender';
import { focalLength } from './camera';

/** Rows of a square picture that show any geometry. */
function coveredRows(source: string, size: number): number {
  const { material } = renderFrame(parseGFL(source), { width: size });
  let rows = 0;
  for (let r = 0; r < size; r++) if (material.subarray(r * size, (r + 1) * size).some((m) => m >= 0)) rows++;
  return rows;
}

describe(':fov', () => {
  it('is the vertical angle from the top of the picture to the bottom', () => {
    // A box seen straight on whose top and bottom edges sit at +-tan(fov/2) * d fills the picture exactly.
    for (const fov of [30, 45, 60, 90]) {
      const half = 10 * Math.tan((fov * Math.PI) / 360);
      const fill = (scale: number) => coveredRows(
        `(scene (camera :position [0 0 10] :fov ${fov}) (box :size [0.5 ${half * scale} 0.001]))`, 64,
      );
      expect(fill(1.02), `fov ${fov}`).toBe(64);
      expect(fill(0.5), `fov ${fov}`).toBeGreaterThan(30);
      expect(fill(0.5), `fov ${fov}`).toBeLessThan(34);
    }
  });

  it('has one focal length for every part that uses it', () => {
    expect(focalLength(90)).toBeCloseTo(0.5, 12);
    expect(focalLength(45)).toBeCloseTo(0.5 / Math.tan(Math.PI / 8), 12);
  });
});
