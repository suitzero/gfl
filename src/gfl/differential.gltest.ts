import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShaderRunner, TOLERANCE, compareImages } from './browserGL';
import { compileToGLSL } from './compiler';
import { renderFrame } from './cpuRender';
import { formatGFL } from './format';
import { makeRng, randomProgram } from './generate';
import { FIXTURES } from './fixtures';
import { parseGFL } from './parser';

let gl: ShaderRunner;
beforeAll(async () => { gl = await ShaderRunner.launch(); });
afterAll(() => gl?.close());

describe('GLSL output matches the reference interpreter', () => {
  it.each(Object.entries(FIXTURES))('%s', async (name, source) => {
    const ast = parseGFL(source);
    const diff = compareImages(await gl.draw(compileToGLSL(ast), 64), renderFrame(ast, { width: 64 }).color);
    console.log(`${name}: ${(diff.offPixels * 100).toFixed(2)}% pixels off, mean ${diff.mean.toFixed(4)}`);
    expect(diff.offPixels).toBeLessThanOrEqual(TOLERANCE.offPixels);
    expect(diff.mean).toBeLessThanOrEqual(TOLERANCE.mean);
  });

  it('200 random programs', async () => {
    const off: string[] = [];
    let mean = 0;
    for (let i = 0; i < 200; i++) {
      const ast = randomProgram(makeRng(4, i));
      const diff = compareImages(await gl.draw(compileToGLSL(ast), 64), renderFrame(ast, { width: 64 }).color);
      mean += diff.mean / 200;
      if (diff.offPixels > TOLERANCE.offPixels || diff.mean > TOLERANCE.mean) off.push(`${JSON.stringify(diff)} ${formatGFL(ast)}`);
    }
    console.log(`random programs: ${off.length} outside tolerance, mean ${mean.toFixed(4)}\n${off.join('\n')}`);
    expect(off).toEqual([]);
  });

  it.each([0.4, 1, 2.75])('animated at time %d', async (time) => {
    const ast = parseGFL(FIXTURES.animated);
    const diff = compareImages(await gl.draw(compileToGLSL(ast), 64, time), renderFrame(ast, { width: 64, time }).color);
    expect(diff.offPixels).toBeLessThanOrEqual(TOLERANCE.offPixels);
    expect(diff.mean).toBeLessThanOrEqual(TOLERANCE.mean);
  });

  it('notices a wrong shader', async () => {
    const [a, b] = ['(rotate :axis [0 0 1] :angle 0.3 (box :size [1 0.3 0.3]))', '(rotate :axis [0 0 1] :angle -0.3 (box :size [1 0.3 0.3]))'].map((source) => parseGFL(source));
    const diff = compareImages(await gl.draw(compileToGLSL(a), 64), renderFrame(b, { width: 64 }).color);
    expect(diff.offPixels).toBeGreaterThan(TOLERANCE.offPixels);
  });
});
