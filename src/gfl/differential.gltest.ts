import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShaderRunner, TOLERANCE, compareImages } from './browserGL';
import { compileToGLSL } from './compiler';
import { renderFrame } from './cpuRender';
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

  it.each([0.4, 1, 2.75])('animated at time %d', async (time) => {
    const ast = parseGFL(FIXTURES.animated);
    const diff = compareImages(await gl.draw(compileToGLSL(ast), 64, time), renderFrame(ast, { width: 64, time }).color);
    expect(diff.offPixels).toBeLessThanOrEqual(TOLERANCE.offPixels);
    expect(diff.mean).toBeLessThanOrEqual(TOLERANCE.mean);
  });

  it('notices a wrong shader', async () => {
    const [a, b] = ['(rotate :axis [0 0 1] :angle 0.3 (box :size [1 0.3 0.3]))', '(rotate :axis [0 0 1] :angle -0.3 (box :size [1 0.3 0.3]))'].map(parseGFL);
    const diff = compareImages(await gl.draw(compileToGLSL(a), 64), renderFrame(b, { width: 64 }).color);
    expect(diff.offPixels).toBeGreaterThan(TOLERANCE.offPixels);
  });
});
