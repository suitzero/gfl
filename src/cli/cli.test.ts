// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from './run';
import { decodePng, encodePng } from './png';
import { colorPng } from './frameImages';
import { renderFrame } from '../gfl/cpuRender';
import { parseGFL } from '../gfl/parser';
import { EXAMPLE_SCENES } from '../gfl/examples';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'gfl-')); });
afterEach(() => rmSync(dir, { recursive: true }));

async function gfl(...argv: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await run(argv, { log: (l) => out.push(l), logError: (l) => err.push(String(l)) });
  return { code, out, err: err.join('\n') };
}

function scene(source: string): string {
  const path = join(dir, 'scene.gfl');
  writeFileSync(path, source);
  return path;
}

describe('gfl render', () => {
  it('writes the image and its depth, normal and material maps', async () => {
    const { code } = await gfl('render', scene('(material :color "red" (sphere))'), '--size', '33', '--out', join(dir, 'out/a.png'));
    expect(code).toBe(0);
    expect(readdirSync(join(dir, 'out')).sort()).toEqual(['a.depth.png', 'a.material.png', 'a.normal.png', 'a.png']);
    const read = (name: string) => decodePng(readFileSync(join(dir, 'out', name)));
    const mid = 16 * 33 + 16;
    expect(read('a.png')).toMatchObject({ width: 33, height: 33, colorType: 6 });
    expect((read('a.depth.png').data[mid] / 65535) * 100).toBeCloseTo(1.5, 1);
    expect(read('a.depth.png').data[0]).toBe(65535);
    expect(read('a.material.png').data[mid]).toBe(8 + 1);
    expect(read('a.material.png').data[0]).toBe(0);
    expect(read('a.normal.png').data[mid * 3 + 2]).toBe(255);
  });

  it('--no-maps writes only the image', async () => {
    await gfl('render', scene('(sphere)'), '--no-maps', '--out', join(dir, 'a.png'));
    expect(readdirSync(dir).filter((f) => f.endsWith('.png'))).toEqual(['a.png']);
  });

  it('reports program errors as file:line:column and writes nothing', async () => {
    const path = scene('(union\n  (sphere :r 1))');
    const { code, err } = await gfl('render', path, '--out', join(dir, 'a.png'));
    expect(code).toBe(1);
    expect(err).toContain(`${path}:2:11:`);
    expect(existsSync(join(dir, 'a.png'))).toBe(false);
  });

  it.each([
    [['render', 'missing.gfl', '--out', 'a.png'], 'missing.gfl'],
    [['render', '--out', 'a.png'], 'exactly one'],
    [['render', 'a.gfl'], '--out'],
    [['render', 'a.gfl', '--sise', '3'], '--sise'],
    [['paint'], "Unknown command 'paint'"],
  ])('explains bad usage: %j', async (argv, text) => {
    const { code, err } = await gfl(...argv);
    expect(code).toBe(1);
    expect(err).toContain(text);
  });

  it('rejects a bad --size', async () => {
    expect((await gfl('render', scene('(sphere)'), '--size', '1.5', '--out', join(dir, 'a.png'))).err).toContain('--size');
  });
});

describe('gfl render --frames: roadmap 1-3 exit criteria', () => {
  const WITH_DEFINE = `
    (define (blade turn color) (rotate :axis [0 0 1] :angle turn (translate :offset [0.9 0 0] (material :color color (box :size [0.8 0.2 0.2])))))
    (rotate :axis [0 1 0] :angle (* 0.5 time) (union (blade 0 "red") (blade (/ tau 3) "green") (blade (* 2 (/ tau 3)) "blue")))`;
  const EXPANDED = `
    (rotate :axis [0 1 0] :angle (* 0.5 time) (union
      (rotate :axis [0 0 1] :angle 0 (translate :offset [0.9 0 0] (material :color "red" (box :size [0.8 0.2 0.2]))))
      (rotate :axis [0 0 1] :angle (/ tau 3) (translate :offset [0.9 0 0] (material :color "green" (box :size [0.8 0.2 0.2]))))
      (rotate :axis [0 0 1] :angle (* 2 (/ tau 3)) (translate :offset [0.9 0 0] (material :color "blue" (box :size [0.8 0.2 0.2]))))))`;

  it('renders 32 frames, byte for byte the same with define and written out', async () => {
    for (const [name, source] of [['a', WITH_DEFINE], ['b', EXPANDED]]) {
      const { code } = await gfl('render', scene(source), '--frames', '32', '--out', join(dir, name, 'f.png'));
      expect(code).toBe(0);
    }
    const files = readdirSync(join(dir, 'a'));
    expect(files.filter((f) => /^f_\d{4}\.png$/.test(f))).toHaveLength(32);
    expect(files).toHaveLength(32 * 5);
    expect(readdirSync(join(dir, 'b'))).toEqual(files);
    const read = (sub: string, f: string) => readFileSync(join(dir, sub, f));
    for (const f of files) expect(read('a', f).equals(read('b', f)), f).toBe(true);
    const looks = new Set(files.filter((f) => /^f_\d{4}\.png$/.test(f)).map((f) => read('a', f).toString('base64')));
    expect(looks.size).toBe(32);

    const motion = (f: string) => decodePng(read('a', f)).data;
    expect(motion('f_0000.motion.png').every((v) => v === 0)).toBe(true);
    expect(motion('f_0001.motion.png').some((v, i) => i % 3 === 0 && v !== 32768)).toBe(true);
  });

  it('--time renders a single moment', async () => {
    const path = scene('(sphere :center [time 0 0])');
    await gfl('render', path, '--time', '0', '--no-maps', '--out', join(dir, 'a.png'));
    await gfl('render', path, '--time', '1', '--no-maps', '--out', join(dir, 'b.png'));
    expect(readFileSync(join(dir, 'a.png')).equals(readFileSync(join(dir, 'b.png')))).toBe(false);
  });
});

describe('reference images', () => {
  // After an intended change to the look, regenerate with: UPDATE_GOLDEN=1 npm test
  it.each(EXAMPLE_SCENES.map((s) => s.id))('%s', (id) => {
    const png = colorPng(renderFrame(parseGFL(EXAMPLE_SCENES.find((s) => s.id === id)!.gfl), { width: 64 }));
    const path = join(import.meta.dirname, 'golden', `${id}.png`);
    if (process.env.UPDATE_GOLDEN) writeFileSync(path, png);
    const actual = decodePng(png).data;
    const golden = decodePng(readFileSync(path)).data;
    expect(actual.length).toBe(golden.length);
    // 1 level of slack for the last bit of sin/cos across Node versions
    let worst = 0;
    for (let i = 0; i < golden.length; i++) worst = Math.max(worst, Math.abs(actual[i] - golden[i]));
    expect(worst).toBeLessThanOrEqual(1);
  });
});

describe('png', () => {
  it.each([[4, 3, 16], [8, 2, 256], [16, 0, 65536]] as const)('round-trips %i-bit samples', (bitDepth, colorType, range) => {
    const n = 5 * 3 * (colorType === 2 ? 3 : 1);
    const data = Array.from({ length: n }, (_, i) => (i * 7919) % range);
    const palette = colorType === 3 ? Array.from({ length: 16 }, (_, i) => [i, i, i]) : undefined;
    expect([...decodePng(encodePng({ width: 5, height: 3, bitDepth, colorType, data, palette })).data]).toEqual(data);
  });
});
