/**
 * A non-model editor for the picture-matching tasks: coordinate search over
 * every object's position and size, scored by how well the picture overlaps
 * the target. It is the photo search's idea in its plainest form, and it puts
 * the model's few checks next to the hundreds of renders a blind search needs.
 */
import { parseGFL } from '../gfl/parser';
import { CHECK_SIZE, type Task } from './tasks';
import { maskIoU, materialMask, paletteIndex } from './geometry';
import { clone, encodeScene, type SceneSpec } from './scenes';
import type { Vec3 } from '../gfl/surreal';

export interface BaselineResult {
  task: string;
  pass: boolean;
  /** Pictures rendered by the search (each one costs one render of the scene). */
  renders: number;
  /** Times the full task check ran. */
  checks: number;
  score: number;
}

const SEARCH_SIZE = 48;

/** The scene with object k moved by offsets[k] and scaled by factors[k] about its first part's center. */
function variant(scene: SceneSpec, offsets: Vec3[], factors: number[]): SceneSpec {
  const s = clone(scene);
  s.objects.forEach((o, k) => {
    const anchor = o.parts[0].center;
    for (const p of o.parts) {
      p.center = p.center.map((c, a) => anchor[a] + (c - anchor[a]) * factors[k] + offsets[k][a]) as Vec3;
      p.size = typeof p.size === 'number' ? p.size * factors[k] : (p.size.map((x) => x * factors[k]) as Vec3);
    }
  });
  return s;
}

export function runBaseline(task: Task, { maxRenders = 10000 } = {}): BaselineResult {
  const scene = task.scene;
  const initial = parseGFL(encodeScene(scene, 'decimal'));
  const target = parseGFL(encodeScene(task.solve(scene), 'decimal'));
  const targetMask = materialMask(target, SEARCH_SIZE);
  const colors = [scene.floor.color, ...scene.objects.map((o) => o.color)].map(paletteIndex);

  const offsets: Vec3[] = scene.objects.map(() => [0, 0, 0]);
  const factors = scene.objects.map(() => 1);
  let renders = 0;
  let checks = 0;
  const score = (): number => {
    renders++;
    const mask = materialMask(parseGFL(encodeScene(variant(scene, offsets, factors), 'decimal')), SEARCH_SIZE);
    return colors.reduce((n, c) => n + maskIoU(mask, targetMask, c), 0) / colors.length;
  };
  const passes = (): boolean => {
    checks++;
    renders++;
    return task.check(parseGFL(encodeScene(variant(scene, offsets, factors), 'decimal')), initial, target).pass;
  };

  // Coordinate descent with step halving; when the step bottoms out, jump one object to a random
  // place and size (a restart) and keep the jump only if descent from there ends higher.
  let seed = 12345;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const descend = (): number => {
    let current = score();
    let step = scene.frameHalf / 2;
    while (renders < maxRenders && step > scene.frameHalf / 256) {
      let improved = false;
      for (let k = 0; k < scene.objects.length; k++) {
        for (let a = 0; a < 4; a++) {
          for (const sign of [1, -1]) {
            const before = a < 3 ? offsets[k][a] : factors[k];
            const next = a < 3 ? before + sign * step : before * (1 + (sign * step) / scene.frameHalf);
            if (a < 3) offsets[k][a] = next;
            else factors[k] = next;
            const s = score();
            if (s > current + 1e-9) {
              current = s;
              improved = true;
              break;
            }
            if (a < 3) offsets[k][a] = before;
            else factors[k] = before;
          }
        }
      }
      if (!improved) step /= 2;
    }
    return current;
  };
  let best = descend();
  while (renders < maxRenders) {
    if (passes()) return { task: task.id, pass: true, renders, checks, score: best };
    const savedOffsets = offsets.map((o) => [...o] as Vec3);
    const savedFactors = [...factors];
    const k = Math.floor(random() * scene.objects.length);
    offsets[k] = [0, 1, 2].map(() => (random() * 2 - 1) * scene.frameHalf) as Vec3;
    factors[k] = 0.5 + random();
    const s = descend();
    if (s > best) best = s;
    else {
      offsets.splice(0, offsets.length, ...savedOffsets);
      factors.splice(0, factors.length, ...savedFactors);
    }
  }
  return { task: task.id, pass: passes(), renders, checks, score: best };
}

export { CHECK_SIZE };
