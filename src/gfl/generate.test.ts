import { describe, it, expect } from 'vitest';
import { GENERATED_TYPES, makeRng, randomProgram } from './generate';
import { formatGFL } from './format';
import { parseGFL } from './parser';
import { NODE_SPECS, validateAST } from './schema';
import { PALETTE } from './palette';
import { paletteText, toPalette } from './paletteImage';
import { renderFrame } from './cpuRender';
import type { ASTNode } from './types';

const programs = Array.from({ length: 3000 }, (_, i) => randomProgram(makeRng(1, i)));
const nodes = (n: ASTNode): ASTNode[] => [n, ...n.children.flatMap(nodes)];
const depth = (n: ASTNode): number => 1 + Math.max(0, ...n.children.map(depth));
const geometry = (n: ASTNode) => (n.type === 'scene' ? n.children[1] : n);

describe('random program generator', () => {
  it('writes valid programs that survive the trip through source text', () => {
    for (const ast of programs) {
      validateAST(ast);
      expect(parseGFL(formatGFL(ast))).toEqual(ast);
    }
  });

  it('respects the depth and node limits, and reaches them', () => {
    const limited = Array.from({ length: 2000 }, (_, i) => geometry(randomProgram(makeRng(2, i), { maxDepth: 4, maxNodes: 7 })));
    expect(Math.max(...limited.map(depth))).toBe(4);
    expect(Math.max(...limited.map((p) => nodes(p).length))).toBe(7);
    expect(Math.max(...programs.map((p) => depth(geometry(p))))).toBeLessThanOrEqual(6);
  });

  it('uses every renderable node and parameter in the schema', () => {
    const seen = new Set(programs.flatMap(nodes).flatMap((n) => [n.type, ...Object.keys(n.params).map((p) => `${n.type}.${p}`)]));
    const expected = [...GENERATED_TYPES, 'scene', 'camera'].flatMap((type) => [
      type, ...Object.entries(NODE_SPECS[type].params).filter(([, p]) => !p.inert && !p.noSample).map(([p]) => `${type}.${p}`),
    ]);
    expect(expected.filter((x) => !seen.has(x))).toEqual([]);
  });

  it('is reproducible, and different for every seed and index', () => {
    const text = (...seeds: number[]) => formatGFL(randomProgram(makeRng(...seeds), { maxNodes: 12 }));
    expect(text(5, 9)).toBe(text(5, 9));
    expect(new Set(Array.from({ length: 200 }, (_, i) => makeRng(i % 20, Math.floor(i / 20))())).size).toBe(200);
  });
});

describe('palette images', () => {
  const frame = renderFrame(parseGFL('(material :color "red" (sphere))'), { width: 32 });
  const image = toPalette(frame);

  it('use 0 for the background and the material color where it is fully lit', () => {
    expect(image.pixels[0]).toBe(0);
    expect(image.pixels).toContain(PALETTE.findIndex((c) => c.name === 'red'));
  });

  it('are written as one hex digit per pixel', () => {
    const lines = paletteText(image).split('\n');
    expect(lines.pop()).toBe('');
    expect(lines).toHaveLength(32);
    expect(lines.every((l) => /^[0-9A-F]{32}$/.test(l))).toBe(true);
    expect([...lines.join('')].map((c) => parseInt(c, 16))).toEqual([...image.pixels]);
  });
});
