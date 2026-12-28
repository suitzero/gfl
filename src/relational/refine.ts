/**
 * VALUE then REFINE: a model's relational answer is the coarse value, and a
 * solver refines its numbers against the judge's score, anytime: every call
 * leaves a program at least as good as the last, and the loop can stop at any
 * budget.
 *
 * The refinement moves only what the relations leave as numbers: each object's
 * picture point (:at) and each box's heading (:turn). Supports, colors and
 * sizes stay as the model wrote them, so an object on the floor stays on the
 * floor whatever the search does. This is the StreetVM shape
 * (docs/anytime-vm.md): the model proposes, refinement steps improve, and the
 * caller decides when the answer is good enough.
 */
import { parseGFL } from '../gfl/parser';
import { encodeScene } from '../eval/scenes';
import { judge, JUDGE_SIZE } from '../judge/judge';
import { referenceSource, startSource } from '../bench/prompt';
import type { BenchTask } from '../bench/suite';
import { sceneGeometry } from '../eval/geometry';
import { encodeRelational, readRelational, solveRelational, type RelScene } from './rgfl';

export interface RefineResult {
  pass: boolean;
  /** Judge calls used until the first pass, or the whole budget. */
  calls: number;
  score: number;
  /** Judge score of the model's own answer. */
  startScore: number;
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function refineRelational(task: BenchTask, program: string, maxCalls = 300): RefineResult {
  const initial = parseGFL(startSource(task));
  const target = task.kind === 'match' ? parseGFL(referenceSource(task)) : undefined;
  const cache = new Map<string, Int8Array>();
  let rel: RelScene;
  try {
    rel = readRelational(program);
  } catch {
    return { pass: false, calls: 0, score: 0, startScore: 0 };
  }
  // A box written without a heading can still be turned by refinement, from 0.
  for (const o of rel.objects) if (o.shape === 'box' && !o.heading) o.heading = { kind: 'deg', deg: 0 };
  let calls = 0;
  let passed = false;
  const evaluate = (r: RelScene): number => {
    calls++;
    let solved;
    try {
      solved = solveRelational(r, task.scene.id, task.scene.frameHalf).scene;
    } catch {
      return -1;
    }
    const ast = parseGFL(encodeScene(solved, 'decimal'));
    const small = judge(task.spec, ast, { initial, target, size: 48, cascade: true, cache });
    if (!small.pass) return small.score;
    const full = judge(task.spec, ast, { initial, target, size: JUDGE_SIZE });
    if (full.pass) passed = true;
    return full.pass ? 2 : small.score;
  };

  // The numbers refinement may move: [object index, 'x' | 'y' | 'turn'].
  const knobs: [number, 'x' | 'y' | 'turn'][] = [];
  rel.objects.forEach((o, i) => {
    if (o.where.kind === 'at') knobs.push([i, 'x'], [i, 'y']);
    if (o.shape === 'box' && o.heading?.kind === 'deg') knobs.push([i, 'turn']);
  });
  const get = (r: RelScene, [i, k]: (typeof knobs)[number]) => {
    const o = r.objects[i];
    if (k === 'turn') return (o.heading as { deg: number }).deg;
    return (o.where as { at: [number, number] }).at[k === 'x' ? 0 : 1];
  };
  const set = (r: RelScene, [i, k]: (typeof knobs)[number], v: number) => {
    const o = r.objects[i];
    if (k === 'turn') (o.heading as { deg: number }).deg = v;
    else (o.where as { at: [number, number] }).at[k === 'x' ? 0 : 1] = v;
  };

  let best = clone(rel);
  let current = evaluate(best);
  const startScore = Math.min(current, 1);
  // Steps in grid cells (and degrees, x 20), halved when no knob improves: a coarse-to-fine descent.
  let step = 0.5;
  while (!passed && calls < maxCalls && step > 0.01) {
    let improved = false;
    for (const knob of knobs) {
      if (passed || calls >= maxCalls) break;
      for (const sign of [1, -1]) {
        const trial = clone(best);
        set(trial, knob, get(trial, knob) + sign * step * (knob[1] === 'turn' ? 20 : 1));
        const s = evaluate(trial);
        if (s > current + 1e-9) {
          best = trial;
          current = s;
          improved = true;
          break;
        }
      }
    }
    if (!improved) step /= 2;
  }
  return { pass: passed, calls, score: Math.min(current, 1), startScore };
}

/**
 * A coordinate answer, read back into the relational form with the start scene's
 * supports, so the same refinement can start from it. This separates what the
 * relational form buys from what starting at a model's answer buys.
 */
export function relationalFromCoordinate(task: BenchTask, source: string): string | null {
  let geo;
  try {
    geo = sceneGeometry(parseGFL(source));
  } catch {
    return null;
  }
  const scene = clone(task.scene);
  for (const o of scene.objects) {
    const g = geo.objects.get(o.color);
    if (!g || !g.known) return null;
    const p = o.parts[0];
    p.center = [...g.center] as [number, number, number];
    if (p.shape === 'sphere') p.size = g.size[0] / 2;
    else {
      p.size = g.size.map((s) => s / 2) as [number, number, number];
      p.yaw = g.yaw;
    }
  }
  return encodeRelational(scene);
}
