import { describe, it, expect } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { makeRng } from '../gfl/generate';
import { gflChars, minifyGFL } from './charCount';
import { shortProgram, shortLength, shortNumber, SHORT_COLORS } from './shortScene';
import { drawScene, programText, sceneFromProgram, tidyShape, type SearchScene, type Shape } from './photoSearch';
import { budgetSearch, budgetSweep, checkEntry, referenceRGB, rmsError, runRounds } from './budget';
import { BUDGET_TARGETS } from './budgetTargets';
import { COLOR_NAMES, colorToPaletteIndex } from '../gfl/palette';

function randomScene(seed: number, digits = 2): SearchScene {
  const rng = makeRng(seed);
  const shapes: Shape[] = [];
  const n = 1 + Math.floor(rng() * 6);
  for (let i = 0; i < n; i++) {
    const kind = rng() < 0.5 ? 'sphere' : 'box';
    shapes.push(tidyShape({
      kind,
      center: [rng() * 3 - 1.5, rng() * 3 - 1.5, rng() * 2 - 1],
      size: [0.15 + rng() * 0.8, 0.15 + rng() * 0.8, 0.1 + rng() * 0.5],
      angle: kind === 'box' ? rng() * 2 - 1 : 0,
      color: Math.floor(rng() * 16),
    }, digits));
  }
  const backdrop = rng() < 0.7 ? { color: Math.floor(rng() * 16), tilt: Math.floor(rng() * 3) } : null;
  return { backdrop, shapes };
}

describe('character count', () => {
  it('ignores comments and layout but counts every character the parser reads', () => {
    const a = '; a comment\n(union\n  (sphere :radius 0.5)\n  (box))';
    expect(minifyGFL(a)).toBe('(union(sphere :radius 0.5)(box))');
    expect(gflChars(a)).toBe(32);
    expect(gflChars('(sphere :radius .5)')).toBe(gflChars('(sphere :radius 0.5)') - 1);
    expect(gflChars('(material :color "red" (box))')).toBe('(material :color"red"(box))'.length);
  });

  it('minified programs parse to the same tree', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const text = programText(randomScene(seed), 'comment');
      expect(parseGFL(minifyGFL(text))).toEqual(parseGFL(text));
      expect(minifyGFL(minifyGFL(text))).toBe(minifyGFL(text));
    }
  });
});

describe('short printer', () => {
  it('writes numbers without leading zeros', () => {
    expect(shortNumber(0.5)).toBe('.5');
    expect(shortNumber(-0.25)).toBe('-.25');
    expect(shortNumber(-0.001)).toBe('0');
    expect(shortNumber(2)).toBe('2');
    expect(shortNumber(0.46, 1)).toBe('.5');
  });

  it('uses color literals that mean the same palette entry', () => {
    SHORT_COLORS.forEach((text, i) => {
      const value = text.startsWith('"') ? text.slice(1, -1) : JSON.parse(text.replace(/ /g, ',').replace(/(^|[[,-])\./g, '$10.'));
      expect(colorToPaletteIndex(value)).toBe(i);
      expect(text.length).toBeLessThanOrEqual(COLOR_NAMES[i].length + 2);
    });
  });

  it('prints minified programs that parse back to the same scene, and counts them right', () => {
    for (const digits of [1, 2]) {
      for (let seed = 1; seed <= 30; seed++) {
        const scene = randomScene(seed, digits);
        const text = shortProgram(scene, digits);
        expect(minifyGFL(text)).toBe(text);
        expect(gflChars(text)).toBe(shortLength(scene, digits));
        const back = sceneFromProgram(parseGFL(text));
        expect(back.shapes).toEqual(scene.shapes);
        expect(back.backdrop).toEqual(scene.backdrop);
      }
    }
  });

  it('renders like the search draws it', () => {
    const size = 40;
    for (let seed = 1; seed <= 10; seed++) {
      const scene = randomScene(seed);
      const ours = drawScene(scene, size).rgb;
      const reference = referenceRGB(shortProgram(scene), size);
      let off = 0;
      for (let i = 0; i < size * size; i++) {
        const d = Math.max(...[0, 1, 2].map((c) => Math.abs(ours[i * 3 + c] - reference[i * 3 + c])));
        if (d > 4) off++;
      }
      expect(off / (size * size)).toBeLessThan(0.03);
    }
  });
});

describe('budget search', () => {
  const target = BUDGET_TARGETS.find((t) => t.id === 'toys')!;
  const size = 32;

  it('never goes over the budget, and more budget does not do worse', { timeout: 60000 }, () => {
    const pixels = target.paint(size);
    let last = Infinity;
    for (const budget of [60, 150, 400]) {
      const search = budgetSearch(pixels, size, { maxChars: budget, seed: 1 });
      runRounds(search, 300);
      const text = shortProgram(search.scene);
      expect(gflChars(text)).toBeLessThanOrEqual(budget);
      const checked = checkEntry(text, pixels, size);
      expect(checked.rms).toBeLessThan(last + 0.02);
      last = Math.min(last, checked.rms);
    }
  });

  it('sweeps budgets with checked entries whose error never rises', { timeout: 120000 }, () => {
    const result = budgetSweep((s) => target.paint(s), { budgets: [60, 120, 250], seeds: [1], digits: [1, 2], rounds: 200, searchSize: 32, verifySize: 48 });
    expect(result.entries.length).toBe(3);
    for (let i = 0; i < result.entries.length; i++) {
      const e = result.entries[i];
      expect(e.chars).toBeLessThanOrEqual(e.budget);
      expect(gflChars(e.source)).toBe(e.chars);
      expect(e.rms).toBeCloseTo(rmsError(referenceRGB(e.source, 48), target.paint(48)), 9);
      if (i > 0) expect(e.rms).toBeLessThanOrEqual(result.entries[i - 1].rms);
    }
    expect(result.free.chars).toBeGreaterThan(0);
  });
});

describe('published results', () => {
  it('every entry on the budget page parses, fits its budget and scores what the page says', { timeout: 120000 }, async () => {
    const { readFileSync } = await import('node:fs');
    const { checkResults } = await import('./budgetCli');
    const results = JSON.parse(readFileSync('public/budget/results.json', 'utf8'));
    expect(checkResults(results)).toBe(results.targets.length * results.budgets.length);
  });
});
