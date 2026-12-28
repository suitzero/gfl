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
import { run, type Value } from '@suitzero/anytime-vm';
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

/** One number refinement may move: an object's picture point (x or y) or a box's heading. */
type Knob = [index: number, kind: 'x' | 'y' | 'turn'];

/** What one refinement run shares between its values: the task, the judge's fixed inputs and the call count. */
interface Context {
  task: BenchTask;
  initial: ReturnType<typeof parseGFL>;
  target?: ReturnType<typeof parseGFL>;
  cache: Map<string, Int8Array>;
  knobs: Knob[];
  calls: number;
  startScore: number;
}

/** The judge's score of a relational scene, 2 for a full-size pass (above any soft score), -1 if it does not solve. */
function evaluate(ctx: Context, r: RelScene): number {
  ctx.calls++;
  let solved;
  try {
    solved = solveRelational(r, ctx.task.scene.id, ctx.task.scene.frameHalf).scene;
  } catch {
    return -1;
  }
  const ast = parseGFL(encodeScene(solved, 'decimal'));
  const { initial, target, cache } = ctx;
  const small = judge(ctx.task.spec, ast, { initial, target, size: 48, cascade: true, cache });
  if (!small.pass) return small.score;
  const full = judge(ctx.task.spec, ast, { initial, target, size: JUDGE_SIZE });
  return full.pass ? 2 : small.score;
}

function getKnob(r: RelScene, [i, k]: Knob): number {
  const o = r.objects[i];
  if (k === 'turn') return (o.heading as { deg: number }).deg;
  return (o.where as { at: [number, number] }).at[k === 'x' ? 0 : 1];
}

function setKnob(r: RelScene, [i, k]: Knob, v: number): void {
  const o = r.objects[i];
  if (k === 'turn') (o.heading as { deg: number }).deg = v;
  else (o.where as { at: [number, number] }).at[k === 'x' ? 0 : 1] = v;
}

/**
 * A relational answer as a StreetVM Value. current() is the best scene so
 * far, quality() its judge score (2 once it passes), and refine() one judge
 * call: it tries the next knob one step up or down, keeps the trial if the
 * score rose, and halves the step after a full sweep that found nothing.
 * Quality never falls, so the core invariant quality(refine(V)) >= quality(V)
 * holds by construction, and StreetVM's run(value, budget) drives it unchanged
 * with the budget counted in judge calls.
 */
export class RefinedScene implements Value<RelScene> {
  private readonly ctx: Context;
  private readonly scene: RelScene;
  private readonly score: number;
  /**
   * Sweep position: knob index, direction, step, and whether this sweep improved anything.
   * When the local search runs out of step without a pass, one global sweep tries every
   * box at headings 15 degrees apart (turn: [box knob, multiple of 15]), then the local
   * search starts again from the best scene. Local steps cannot cross a wrong half or
   * quarter turn; the sweep can.
   */
  private readonly at: { knob: number; sign: 1 | -1; step: number; improved: boolean; turn?: [number, number]; swept?: boolean };

  private constructor(ctx: Context, scene: RelScene, score: number, at: RefinedScene['at']) {
    this.ctx = ctx;
    this.scene = scene;
    this.score = score;
    this.at = at;
  }

  /** The model's answer as the VALUE. Reading its score costs one judge call, counted in calls(). */
  static start(task: BenchTask, program: string): RefinedScene | null {
    let rel: RelScene;
    try {
      rel = readRelational(program);
    } catch {
      return null;
    }
    // A box written without a heading can still be turned by refinement, from 0.
    for (const o of rel.objects) if (o.shape === 'box' && !o.heading) o.heading = { kind: 'deg', deg: 0 };
    const knobs: Knob[] = [];
    rel.objects.forEach((o, i) => {
      if (o.where.kind === 'at') knobs.push([i, 'x'], [i, 'y']);
      if (o.shape === 'box' && o.heading?.kind === 'deg') knobs.push([i, 'turn']);
    });
    const ctx: Context = {
      task, knobs, calls: 0, startScore: 0, cache: new Map(),
      initial: parseGFL(startSource(task)),
      target: task.kind === 'match' ? parseGFL(referenceSource(task)) : undefined,
    };
    const score = evaluate(ctx, rel);
    ctx.startScore = Math.min(score, 1);
    return new RefinedScene(ctx, rel, score, { knob: 0, sign: 1, step: 0.5, improved: false });
  }

  current(): RelScene {
    return this.scene;
  }

  quality(): number {
    return this.score;
  }

  passed(): boolean {
    return this.score >= 2;
  }

  calls(): number {
    return this.ctx.calls;
  }

  startScore(): number {
    return this.ctx.startScore;
  }

  refine(): { value: Value<RelScene>; cost: number } {
    const { knobs } = this.ctx;
    if (this.passed() || !knobs.length) return { value: this, cost: 0 };
    const turnKnobs = knobs.map((k, i) => (k[1] === 'turn' ? i : -1)).filter((i) => i >= 0);
    if (this.at.step <= 0.01 && !this.at.swept && turnKnobs.length) {
      // The local search has stalled: sweep headings, one judge call per trial.
      const [t, m] = this.at.turn ?? [0, 1];
      const k = knobs[turnKnobs[t]];
      const trial = clone(this.scene);
      setKnob(trial, k, getKnob(trial, k) + 15 * m);
      const s = evaluate(this.ctx, trial);
      const better = s > this.score + 1e-9;
      // Next heading for this box, then the next box; boxes repeat every half turn, so 11 trials each.
      let next: RefinedScene['at'];
      if (m < 11) next = { ...this.at, turn: [t, m + 1] };
      else if (t + 1 < turnKnobs.length) next = { ...this.at, turn: [t + 1, 1] };
      else next = { knob: 0, sign: 1, step: 0.5, improved: false, swept: true };
      // A better heading for a box restarts that box's sweep from it.
      if (better && next.turn) next = { ...next, turn: m < 11 ? [t, 1] : next.turn };
      return { value: new RefinedScene(this.ctx, better ? trial : this.scene, better ? s : this.score, next), cost: 1 };
    }
    // Done: the step is below a hundredth of a cell (after the heading sweep, if there are boxes).
    if (this.at.step <= 0.01) return { value: this, cost: 0 };
    const { knob, sign, step } = this.at;
    const k = knobs[knob];
    const trial = clone(this.scene);
    // Steps are grid cells for picture points and degrees x 20 for headings.
    setKnob(trial, k, getKnob(trial, k) + sign * step * (k[1] === 'turn' ? 20 : 1));
    const s = evaluate(this.ctx, trial);
    const better = s > this.score + 1e-9;
    // After a rise, or after trying both directions, move to the next knob; after a sweep, halve the step if nothing rose.
    let next: RefinedScene['at'];
    if (better || sign === -1) {
      const improved = this.at.improved || better;
      next = knob + 1 < knobs.length
        ? { ...this.at, knob: knob + 1, sign: 1 as const, step, improved }
        : { ...this.at, knob: 0, sign: 1 as const, step: improved ? step : step / 2, improved: false };
    } else next = { ...this.at, sign: -1 as const };
    return { value: new RefinedScene(this.ctx, better ? trial : this.scene, better ? s : this.score, next), cost: 1 };
  }
}

/** Refines a relational answer with StreetVM's budget runner, at most maxCalls judge calls in all. */
export function refineRelational(task: BenchTask, program: string, maxCalls = 300): RefineResult {
  const start = RefinedScene.start(task, program);
  if (!start) return { pass: false, calls: 0, score: 0, startScore: 0 };
  // The VALUE's own reading was one call; the rest is REFINE.
  const end = run(start, maxCalls - 1) as RefinedScene;
  return { pass: end.passed(), calls: end.calls(), score: Math.min(end.quality(), 1), startScore: end.startScore() };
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
