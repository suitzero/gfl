// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from './run';
import { decodePng } from './png';
import { renderFrame } from '../gfl/cpuRender';
import { paletteText, toPalette } from '../gfl/paletteImage';
import { parseGFL } from '../gfl/parser';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'gfl-')); });
afterEach(() => rmSync(dir, { recursive: true }));

const log: string[] = [];
const io = { log: (l: string) => log.push(l), logError: (l: unknown) => log.push(String(l)) };
const gen = (out: string, ...extra: string[]) =>
  run(['gen', '--out', join(dir, out), '--workers', '1', '--size', '32', ...extra], io);

describe('gfl gen', () => {
  it('writes shards whose image, text and program agree', async () => {
    expect(await gen('d', '--n', '25', '--shard-size', '10')).toBe(0);
    expect(readdirSync(join(dir, 'd'))).toEqual(['shard-00000.tar.gz', 'shard-00001.tar.gz', 'shard-00002.tar.gz', 'stats.json']);
    // Unpack with the system tar, to check the archive against something other than our own code.
    for (const i of [0, 1, 2]) execFileSync('tar', ['xzf', join(dir, `d/shard-0000${i}.tar.gz`), '-C', dir]);
    const read = (i: number, ext: string) => readFileSync(join(dir, `${String(i).padStart(9, '0')}.${ext}`));
    for (let i = 0; i < 25; i++) {
      const text = read(i, 'txt').toString();
      expect(text).toBe(paletteText(toPalette(renderFrame(parseGFL(read(i, 'gfl').toString()), { width: 32 }))));
      const png = decodePng(read(i, 'png'));
      expect(png).toMatchObject({ width: 32, height: 32, bitDepth: 4, colorType: 3 });
      expect([...png.data].map((v) => v.toString(16).toUpperCase()).join('')).toBe(text.replaceAll('\n', ''));
    }
    const stats = JSON.parse(readFileSync(join(dir, 'd/stats.json'), 'utf8'));
    expect(stats).toMatchObject({ pairs: 25, failures: 0, options: { n: 25, seed: 0 } });
    expect(stats.pairsPerSecond).toBeGreaterThan(0);
  });

  it('gives the same bytes for the same seed, and others for another seed', async () => {
    await gen('a', '--n', '10');
    await gen('b', '--n', '10');
    await gen('c', '--n', '10', '--seed', '1');
    const shard = (d: string) => readFileSync(join(dir, d, 'shard-00000.tar.gz'));
    expect(shard('a').equals(shard('b'))).toBe(true);
    expect(shard('a').equals(shard('c'))).toBe(false);
  });

  it('refuses to mix two datasets in one directory', async () => {
    await gen('a', '--n', '2');
    expect(await gen('a', '--n', '2')).toBe(1);
    expect(log.at(-1)).toContain('already holds a dataset');
  });

  it('checks its options', async () => {
    expect(await gen('a')).toBe(1);
    expect(log.at(-1)).toContain('--n');
    expect(await gen('a', '--n', '0')).toBe(1);
  });
});
