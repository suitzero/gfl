import { describe, it, expect } from 'vitest';
import { interpret, type Vec3 } from './interpreter';
import { renderFrame } from './cpuRender';
import { parseGFL } from './parser';
import { NODE_SPECS } from './schema';
import { COLOR_NAMES } from './palette';
import { FIXTURES } from './fixtures';

const dist = (code: string, p: Vec3, budget?: number) => interpret(parseGFL(code), { budget }).field!.dist(p);
const material = (code: string, p: Vec3) => COLOR_NAMES[interpret(parseGFL(code)).field!.material(p)];

describe('reference interpreter: distances worked out by hand', () => {
  const cases: [string, Vec3, number][] = [
    ['(sphere :radius 2 :center [1 0 0])', [4, 0, 0], 1],
    ['(box :size [1 2 3])', [2, 0, 0], 1],
    ['(box :size [1 1 1])', [4, 5, 1], 5],
    ['(box :size [1 2 3])', [0, 0, 0], -1],
    ['(plane :normal [0 5 0] :offset 1)', [9, 2, 9], 3],
    ['(translate :offset [3 0 0] (sphere))', [3, 0, 2], 1],
    ['(scale :factor 2 (sphere))', [5, 0, 0], 3],
    // +90 degrees about z carries +x to +y
    [`(rotate :axis [0 0 1] :angle ${Math.PI / 2} (sphere :center [2 0 0]))`, [0, 2, 0], -1],
    ['(repeat :count 3 :spacing 4 (sphere))', [8, 0, 0], -1],
    ['(repeat :count 3 :spacing 4 (sphere))', [12, 0, 0], 3],
    ['(repeat :count 3 :spacing 4 (sphere))', [-4, 0, 0], 3],
    ['(mirror :axis [1 0 0] (sphere :center [2 0 0]))', [-2, 0, 0], -1],
    ['(radial-repeat :count 4 (sphere :center [3 0 0]))', [0, 0, 3], -1],
    ['(union (sphere) (sphere :center [5 0 0]))', [5, 0, 0], -1],
    ['(intersect (sphere :radius 3) (box))', [2, 0, 0], 1],
    ['(subtract (box) (sphere :radius 0.5))', [0, 0, 0], 0.5],
    ['(smooth-union :k 1 (sphere) (sphere))', [2, 0, 0], 0.75],
  ];
  it.each(cases)('%s at %j', (code, p, expected) => {
    expect(dist(code, p)).toBeCloseTo(expected, 10);
  });

  it('switches to the fallback below the budget', () => {
    const code = '(refine :cost 20 :fallback (sphere :radius 2) (sphere :radius 1))';
    expect(dist(code, [3, 0, 0], 10)).toBe(1);
    expect(dist(code, [3, 0, 0], 20)).toBe(2);
  });
});

describe('materials', () => {
  it('come from the nearest child, the cutter on cut faces, and the innermost material node', () => {
    const pair = '(material :color "red" (sphere)) (material :color "blue" (sphere :center [1.5 0 0]))';
    expect(material(`(union ${pair})`, [-1, 0, 0])).toBe('red');
    expect(material(`(union ${pair})`, [2.5, 0, 0])).toBe('blue');
    expect(material(`(subtract ${pair})`, [-1, 0, 0])).toBe('red');
    expect(material(`(subtract ${pair})`, [0.5, 0, 0])).toBe('blue');
    expect(material('(material :color "red" (material :color "green" (sphere)))', [1, 0, 0])).toBe('green');
    expect(material('(sphere)', [1, 0, 0])).toBe('white');
  });
});

describe('renderFrame', () => {
  it('writes depth, camera-space normals and materials', () => {
    const f = renderFrame(parseGFL('(material :color "red" (sphere))'), { width: 65 });
    const mid = 32 * 65 + 32;
    expect(f.depth[mid]).toBeCloseTo(1.5, 2);
    expect(f.normal[mid * 3 + 2]).toBeCloseTo(1, 3);
    expect(COLOR_NAMES[f.material[mid]]).toBe('red');
    expect([f.depth[0], f.material[0], f.color[0], f.color[3]]).toEqual([Infinity, -1, 0, 255]);
  });

  it('puts +x right and +y up', () => {
    const f = renderFrame(parseGFL('(sphere :radius 0.3 :center [0.8 0.8 0])'), { width: 32 });
    const hits = [...f.material.keys()].filter((i) => f.material[i] >= 0);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((i) => i % 32 >= 16 && i < 16 * 32)).toBe(true);
  });

  it('has fixtures covering every node in the schema', () => {
    const text = Object.values(FIXTURES).join('\n');
    const missing = Object.keys(NODE_SPECS).filter((t) => !new RegExp(`\\(${t}[\\s)]`).test(text) && !['light', 'refine'].includes(t));
    expect(missing).toEqual([]);
  });
});
