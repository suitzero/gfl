import { describe, it, expect } from 'vitest';
import { parseGFL } from './parser';
import { renderFrame } from './cpuRender';
import { codeStats, compactProgram, literalDepth } from './compact';
import { programText, tidyShape, type Shape } from '../inverse/photoSearch';
import { makeRng } from './generate';

function searchProgram(seed: number): string {
  const rng = makeRng(seed);
  const shapes: Shape[] = [];
  for (let i = 0; i < 5; i++) {
    const kind = rng() < 0.5 ? 'sphere' : 'box';
    shapes.push(tidyShape({
      kind,
      center: [rng() * 3 - 1.5, rng() * 3 - 1.5, rng() * 2 - 1],
      size: [0.15 + rng() * 0.8, 0.15 + rng() * 0.8, 0.1 + rng() * 0.5],
      angle: kind === 'box' ? rng() * 2 - 1 : 0,
      color: 1 + Math.floor(rng() * 15),
    }));
  }
  return programText({ backdrop: { color: 3, tilt: 1 }, shapes });
}

/** Share of pixels whose color differs by more than 24 levels in any channel. */
function difference(a: string, b: string, size: number): number {
  const fa = renderFrame(parseGFL(a), { width: size });
  const fb = renderFrame(parseGFL(b), { width: size });
  let off = 0;
  for (let i = 0; i < size * size; i++) {
    let d = 0;
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(fa.color[i * 4 + c] - fb.color[i * 4 + c]));
    if (d > 24) off++;
  }
  return off / (size * size);
}

describe('compact frame-relative programs', () => {
  it('draw the same picture at the size they were made for', () => {
    // Half a pixel of movement still flips some pixels along silhouettes, so allow a few.
    const differences: number[] = [];
    for (const seed of [3, 7, 11]) {
      const source = searchProgram(seed);
      for (const size of [32, 64]) {
        const compact = compactProgram(parseGFL(source), { size }).source;
        expect(compact).toMatch(/@\d|\[~/);
        differences.push(difference(source, compact, size));
      }
    }
    expect(Math.max(...differences)).toBeLessThan(0.05);
    expect(differences.reduce((a, b) => a + b) / differences.length).toBeLessThan(0.02);
  });

  it('get longer only as the picture gets bigger', () => {
    const ast = parseGFL(searchProgram(7));
    const lengths = [16, 64, 256].map((size) => codeStats(compactProgram(ast, { size }).source).numberChars);
    expect(lengths[0]).toBeLessThan(lengths[1]);
    expect(lengths[1]).toBeLessThan(lengths[2]);
  });

  it("write places on the frame's middle planes exactly", () => {
    const { source } = compactProgram(parseGFL('(sphere :radius 0.5 :center [0 0.75 0])'), { size: 64 });
    expect(source).toContain(':center [~ ~+-+ ~]');
  });

  it('count refinement levels', () => {
    expect(literalDepth('(frame :size ~++ (sphere :radius ~+-5 :center @123))')).toBe(5);
    expect(literalDepth('(sphere)')).toBe(0);
  });
});
