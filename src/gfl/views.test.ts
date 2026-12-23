import { describe, it, expect } from 'vitest';
import { parseGFL } from './parser';
import { contactSheet, gridCell, literals, refinementSteps, renderOrthographic, renderStep, withGrid } from './views';
import { addressPoint } from './surreal';

describe('anytime refinement', () => {
  it('ends exact and refines something at every step', () => {
    const steps = refinementSteps(5, 128);
    expect(steps[0]).toEqual({ depth: 0, size: 8 });
    expect(steps.at(-1)).toEqual({ depth: 5, size: 128 });
    for (let i = 1; i < steps.length; i++) {
      const [a, b] = [steps[i - 1], steps[i]];
      expect(b.depth > a.depth || b.size > a.size).toBe(true);
    }
    expect(refinementSteps(9, 32).at(-1)).toEqual({ depth: 9, size: 32 });
  });

  it('draws every level, and the last one equals the plain render', () => {
    const src = '(frame :size 2 (scene (camera :position [0 2 6]) (sphere :radius ~+-3 :center @7354)))';
    const steps = refinementSteps(6, 32);
    const images = steps.map((s) => renderStep(src, s));
    expect(images.map((i) => i.width)).toEqual(steps.map((s) => s.size));
    const exact = renderStep(src, { depth: Infinity, size: 32 });
    expect(images.at(-1)!.data).toEqual(exact.data);
  });
});

describe('orthographic views', () => {
  it('put an addressed point in the grid cell its digits name', () => {
    const frame = { center: [0, 0, 0] as [number, number, number], half: 2 };
    for (const digits of ['702', '163', '455']) {
      const p = addressPoint(digits, frame);
      const ast = parseGFL(`(sphere :radius 0.1 :center [${p.join(' ')}])`);
      for (const view of ['top', 'front', 'side'] as const) {
        const size = 64;
        const image = renderOrthographic(ast, view, frame, size);
        const { column, row } = gridCell(digits, view);
        const x = Math.floor((column + 0.5) * size / 8);
        const y = Math.floor((row + 0.5) * size / 8);
        expect(image.data[(y * size + x) * 4 + 1], `${digits} ${view}`).toBeGreaterThan(0);
      }
    }
  });

  it('adds a numbered margin', () => {
    const image = withGrid({ width: 64, height: 64, data: new Uint8ClampedArray(64 * 64 * 4) });
    expect([image.width, image.height]).toEqual([72, 72]);
  });
});

describe('contact sheets', () => {
  it('offers the eight next digits of one literal', () => {
    const src = '(frame :size 2 (union (sphere :radius ~+- :center @7) (box :size [~+-- ~+-- ~+--])))';
    expect(literals(src).map((l) => l.text)).toEqual(['~+-', '@7', '~+--', '~+--', '~+--']);
    const sheet = contactSheet(src, 1, 16);
    expect(sheet.variants[3]).toContain(':center @73)');
    sheet.variants.forEach((v) => expect(() => parseGFL(v)).not.toThrow());
    expect(sheet.image.width).toBeGreaterThan(4 * 16);
    expect(() => contactSheet(src, 9)).toThrow(/no number 9/);
  });
});
