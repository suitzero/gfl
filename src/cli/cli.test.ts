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
  const code = await run(argv, (l) => out.push(String(l)), (l) => err.push(String(l)));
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
    expect((read('a.depth.png').data[mid] / 65535) * 100).toBeCloseTo(4, 1);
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
