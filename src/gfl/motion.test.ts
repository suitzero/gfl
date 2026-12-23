import { describe, it, expect } from 'vitest';
import { renderFrame, type Frame } from './cpuRender';
import { parseGFL } from './parser';
import { FIXTURES } from './fixtures';
import { focalLength } from './camera';

const SIZE = 64;
const DT = 1 / 30;
const pair = (code: string, time = 1): [Frame, Frame] => {
  const ast = parseGFL(code);
  return [
    renderFrame(ast, { width: SIZE, time: time - DT }),
    renderFrame(ast, { width: SIZE, time, previousTime: time - DT }),
  ];
};
const at = (f: Frame, col: number, row: number) => {
  const i = row * SIZE + col;
  return [f.motion![i * 2], f.motion![i * 2 + 1]];
};

describe('motion vectors', () => {
  it('are zero in a still scene', () => {
    const [, now] = pair('(union (box) (plane :offset 1))');
    expect(Math.max(...now.motion!.map(Math.abs))).toBeLessThan(1e-3);
  });

  it('match hand-computed screen motion', () => {
    // Front face at z = 1, default camera at z = 2.5: depth 1.5. Moves right by 0.3 and up by 0.6 per second.
    const [, now] = pair('(translate :offset [(* 0.3 time) (* 0.6 time) 0] (box))');
    const pixelsPerUnit = (SIZE * focalLength(45)) / 1.5;
    const [dx, dy] = at(now, 34, 24);
    expect(dx).toBeCloseTo(-0.3 * DT * pixelsPerUnit, 2);
    expect(dy).toBeCloseTo(0.6 * DT * pixelsPerUnit, 2);
  });

  it('move the background with the camera', () => {
    const [, now] = pair('(scene (camera :position [(* 5 (sin time)) 0 (* 5 (cos time))]) (sphere :radius 0.1))', 0);
    // Orbiting by DT radians turns the view by DT; near the center that is focal * DT * height pixels.
    const [dx, dy] = at(now, 32, 0);
    expect(Math.abs(dx)).toBeGreaterThan(1);
    expect(Math.abs(Math.abs(dx) - DT * SIZE * focalLength(45))).toBeLessThan(0.3);
    expect(Math.abs(dy)).toBeLessThan(0.1);
  });

  const moving: Record<string, string> = {
    'fixture': FIXTURES.animated,
    'repeat': '(rotate :axis [0 0 1] :angle (* 0.4 time) (repeat :count 3 :spacing (+ 0.8 (* 0.3 time)) (material :color "red" (box :size [0.3 0.3 0.3]))))',
    'mirror': '(mirror :axis [1 0 0] (translate :offset [time 0 0] (material :color "blue" (box :size [0.4 0.6 0.4]))))',
    'radial-repeat': '(rotate :axis [1 0 0] :angle 1.2 (radial-repeat :count 5 (translate :offset [(+ 1 (* 0.4 time)) 0 0] (box :size [0.4 0.3 0.2]))))',
    'subtract': '(subtract (box :size [1.2 1.2 1.2]) (material :color "red" (translate :offset [(* 0.5 time) 0 0] (sphere :radius (+ 1.3 (* 0.1 time))))))',
    'growing box': '(box :size [(* 0.8 time) 0.5 (* 0.3 time)])',
  };
  it.each(Object.entries(moving))('point at the same surface in the previous frame: %s', (_name, code) => {
    const [before, now] = pair(code);
    let checked = 0;
    let wrong = 0;
    let longest = 0;
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (now.material[i] < 0) continue;
      const col = (i % SIZE) + now.motion![i * 2];
      const row = Math.floor(i / SIZE) + now.motion![i * 2 + 1];
      if (col < 0 || row < 0 || col >= SIZE - 1 || row >= SIZE - 1) continue;
      checked++;
      longest = Math.max(longest, Math.hypot(now.motion![i * 2], now.motion![i * 2 + 1]));
      // The point falls between pixels; one of the four around it must show the same surface.
      const j = Math.floor(row) * SIZE + Math.floor(col);
      const found = [j, j + 1, j + SIZE, j + SIZE + 1].some(
        (k) => before.material[k] === now.material[i] && Math.abs(before.depth[k] - now.depth[i]) < 0.15);
      if (!found) wrong++;
    }
    expect(checked).toBeGreaterThan(200);
    expect(longest).toBeGreaterThan(0.2);
    // What is left are points that were hidden behind something in the previous frame.
    expect(wrong / checked).toBeLessThan(0.02);
  });
});
