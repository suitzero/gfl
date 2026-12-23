import { describe, it, expect } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { makeRng } from '../gfl/generate';
import {
  PhotoSearch, drawScene, programText, sceneFromProgram, tidyShape, shapeCount,
  UnsupportedProgramError, sceneError, type SearchScene, type Shape,
} from './photoSearch';

function randomScene(seed: number): SearchScene {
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
      color: 1 + Math.floor(rng() * 15),
    }));
  }
  const backdrop = rng() < 0.7 ? { color: Math.floor(rng() * 16), tilt: Math.floor(rng() * 3) } : null;
  return { backdrop, shapes };
}

/** Target image from the reference interpreter: what the printed program really looks like. */
function interpreterRGB(scene: SearchScene, size: number): Float32Array {
  const frame = renderFrame(parseGFL(programText(scene)), { width: size });
  const out = new Float32Array(size * size * 3);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = frame.color[i * 4 + c];
  return out;
}

describe('photo search scenes', () => {
  it('prints programs that parse back to the same scene', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const scene = randomScene(seed);
      expect(sceneFromProgram(parseGFL(programText(scene, 'a comment')))).toEqual(scene);
    }
  });

  it('draws the same picture as the reference interpreter', () => {
    const size = 40;
    for (let seed = 1; seed <= 12; seed++) {
      const scene = randomScene(seed);
      const ours = drawScene(scene, size).rgb;
      const reference = interpreterRGB(scene, size);
      let off = 0;
      for (let i = 0; i < size * size; i++) {
        const d = Math.max(...[0, 1, 2].map((c) => Math.abs(ours[i * 3 + c] - reference[i * 3 + c])));
        if (d > 4) off++;
      }
      // Raymarching and exact intersection only disagree along a few silhouette pixels.
      expect(off / (size * size)).toBeLessThan(0.03);
    }
  });

  it('refuses programs it cannot adjust', () => {
    expect(() => sceneFromProgram(parseGFL('(repeat :count 3 (sphere :radius 0.3))'))).toThrow(UnsupportedProgramError);
    expect(() => sceneFromProgram(parseGFL('(rotate :axis [1 0 0] :angle 1 (box))'))).toThrow(UnsupportedProgramError);
  });

  it('reads plain shapes without materials or a scene', () => {
    const scene = sceneFromProgram(parseGFL('(translate :offset [0.5 0 0] (box :size [0.2 0.3 0.1]))'));
    expect(scene.shapes).toHaveLength(1);
    expect(scene.shapes[0]).toMatchObject({ kind: 'box', center: [0.5, 0, 0], color: 7 });
  });
});

describe('PhotoSearch', () => {
  const size = 48;
  const truth: SearchScene = {
    backdrop: { color: 12, tilt: 1 },
    shapes: [
      tidyShape({ kind: 'sphere', center: [-0.8, 0.4, 0], size: [0.6, 0, 0], angle: 0, color: 8 }),
      tidyShape({ kind: 'box', center: [0.9, -0.5, 0.2], size: [0.5, 0.3, 0.2], angle: 0.4, color: 10 }),
    ],
  };
  const target = interpreterRGB(truth, size);
  /** A fake clock that ticks once per call makes each step one round, so the test does the same work on any machine. */
  const run = (search: PhotoSearch, rounds: number) => {
    let clock = 0;
    for (let i = 0; i < rounds; i++) if (!search.step(0, () => clock++)) break;
  };

  it('finds a scene close to one drawn by a known program', { timeout: 30000 }, () => {
    const search = new PhotoSearch(target, size, { maxShapes: 4, seed: 3 });
    run(search, 200);
    expect(search.scene.backdrop?.color).toBe(12);
    // Root mean square error under 8% of full scale.
    expect(Math.sqrt(search.error)).toBeLessThan(0.08);
    // The score it reports is the score of the printed program.
    expect(sceneError(search.scene, target, size)).toBeCloseTo(search.error, 9);
  });

  it('keeps programs shorter as the length penalty rises', { timeout: 30000 }, () => {
    const short = new PhotoSearch(target, size, { maxShapes: 8, seed: 5, lambda: 0.02 });
    run(short, 60);
    const long = new PhotoSearch(target, size, { maxShapes: 8, seed: 5, lambda: 0.0001 });
    run(long, 60);
    expect(shapeCount(short.scene)).toBeLessThan(shapeCount(long.scene));
  });

  it('refines a starting scene instead of starting over', { timeout: 30000 }, () => {
    const guess: SearchScene = {
      backdrop: { color: 12, tilt: 1 },
      shapes: truth.shapes.map((s) => ({ ...s, center: [s.center[0] + 0.2, s.center[1] - 0.15, s.center[2]] })),
    };
    const search = new PhotoSearch(target, size, { maxShapes: 2, seed: 7, start: guess });
    const firstError = sceneError(guess, target, size);
    run(search, 60);
    expect(search.error).toBeLessThan(firstError);
    expect(search.scene.shapes.length).toBeLessThanOrEqual(2);
  });
});
