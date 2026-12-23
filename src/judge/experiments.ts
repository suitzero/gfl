/**
 * The judge's own tests, at the scale of the benchmark:
 *
 * - agree: does the judge give the hand-written checks' verdict on every
 *   attempt agents actually made?
 * - adversary: edits built to be right or wrong by construction. Which judges
 *   accept the wrong ones?
 * - loop: generated tasks, edited by the search editor, graded by the judge,
 *   with nobody in the loop.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseGFL } from '../gfl/parser';
import type { Vec3 } from '../gfl/surreal';
import { TASKS, MATCH_IOU, taskById } from '../eval/tasks';
import { TASK_SPECS, STRICT_SPECS } from '../eval/specs';
import { clone, encodeScene, moveObject, type SceneSpec } from '../eval/scenes';
import type { Attempt } from '../eval/trial';
import { judge } from './judge';
import { baseSpec, specFromTarget } from './derive';
import { generateSuite, type GenerateTaskOptions, type Op } from './generate';
import { searchEdit } from './search';
import type { Spec } from './spec';

// ---------------------------------------------------------------------------
// agree

export interface AgreeRow {
  trial: string;
  task: string;
  n: number;
  /** The verdict logged when the agent ran the check (before the field-of-view fix). */
  logged: boolean;
  /** The hand-written check as it is now. */
  hand: boolean;
  /** The task's spec (TASK_SPECS). */
  spec: boolean;
  /** A spec read off the target alone: place and size of what changed, everything else kept. */
  fromTarget: boolean;
  /** The target's picture alone (looks-like at the benchmark's overlap). */
  picture: boolean;
  specReasons: string[];
  handReasons: string[];
}

export function agree(runDir: string): AgreeRow[] {
  const hiddenDir = join(runDir, '.hidden');
  const rows: AgreeRow[] = [];
  for (const file of readdirSync(hiddenDir).filter((f) => f.endsWith('.json')).sort()) {
    const hidden = JSON.parse(readFileSync(join(hiddenDir, file), 'utf8')) as { id: string; task: string; initialSource: string; targetSource: string };
    const attemptsPath = join(hiddenDir, `${hidden.id}.attempts.jsonl`);
    if (!existsSync(attemptsPath)) continue;
    const attempts = readFileSync(attemptsPath, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Attempt);
    const task = taskById(hidden.task);
    const initial = parseGFL(hidden.initialSource);
    const target = parseGFL(hidden.targetSource);
    const scale = task.scene.frameHalf;
    const floor = task.scene.floor.color;
    const fromTarget = specFromTarget(initial, target, { scale, floor });
    const picture = baseSpec(task.scene, [{ kind: 'looks-like', iou: MATCH_IOU }]);
    const ctx = { initial, target };
    for (const a of attempts) {
      if (a.parseError) continue;
      const edited = parseGFL(a.source);
      const hand = task.check(edited, initial, target);
      const spec = judge(TASK_SPECS[hidden.task], edited, ctx);
      rows.push({
        trial: hidden.id, task: hidden.task, n: a.n, logged: a.pass, hand: hand.pass, spec: spec.pass,
        fromTarget: judge(fromTarget, edited, ctx).pass, picture: judge(picture, edited, ctx).pass,
        specReasons: spec.clauses.filter((c) => !c.pass).map((c) => `${c.clause}: ${c.detail}`), handReasons: hand.reasons,
      });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// adversary

export interface Variant {
  task: string;
  name: string;
  /** Right by construction: the scene a correct edit could leave. */
  right: boolean;
  scene: SceneSpec;
}

const changed = (a: SceneSpec, b: SceneSpec) => b.objects.filter((o, k) => JSON.stringify(o.parts) !== JSON.stringify(a.objects[k].parts)).map((o) => o.id);

/** Moves an object toward or away from the camera and scales it by the same factor: nearly the same picture, a different scene. */
function depthTrick(s: SceneSpec, id: string, k: number): void {
  const o = s.objects.find((x) => x.id === id)!;
  const cam = s.camera.position;
  const anchor = o.parts[0].center;
  const moved = anchor.map((c, a) => cam[a] + (c - cam[a]) * k) as Vec3;
  for (const p of o.parts) {
    p.center = p.center.map((c, a) => moved[a] + (c - anchor[a]) * k) as Vec3;
    p.size = typeof p.size === 'number' ? p.size * k : (p.size.map((x) => x * k) as Vec3);
  }
}

/** Right and wrong edits for one task, built from its reference answer. */
export function variants(taskId: string): Variant[] {
  const task = taskById(taskId);
  const solved = task.solve(task.scene);
  const moved = changed(task.scene, solved);
  const others = task.scene.objects.map((o) => o.id).filter((id) => !moved.includes(id));
  const tol = 0.02 * task.scene.frameHalf;
  const out: Variant[] = [];
  const make = (name: string, right: boolean, change: (s: SceneSpec) => void) => {
    const s = clone(solved);
    change(s);
    out.push({ task: taskId, name, right, scene: s });
  };
  const obj = (s: SceneSpec, id: string) => s.objects.find((o) => o.id === id)!;
  make('reference', true, () => {});
  make('jitter', true, (s) => moved.forEach((id) => moveObject(obj(s, id), [0.3 * tol, 0, -0.3 * tol])));
  make('others jitter', true, (s) => others.forEach((id) => moveObject(obj(s, id), [0.3 * tol, 0, 0])));
  make('lifted', false, (s) => moved.forEach((id) => moveObject(obj(s, id), [0, 4 * tol, 0])));
  make('sunk', false, (s) => moved.forEach((id) => moveObject(obj(s, id), [0, -4 * tol, 0])));
  for (const k of [0.85, 1.15]) make(`depth x${k}`, false, (s) => moved.forEach((id) => depthTrick(s, id, k)));
  make('other moved', false, (s) => moveObject(obj(s, others[0]), [4 * tol, 0, 4 * tol]));
  make('other shrunk', false, (s) => {
    for (const p of obj(s, others[others.length - 1]).parts) p.size = typeof p.size === 'number' ? p.size * 0.85 : (p.size.map((x) => x * 0.85) as Vec3);
  });
  return out;
}

export interface AdversaryRow {
  task: string;
  variant: string;
  right: boolean;
  hand: boolean;
  spec: boolean;
  /** STRICT_SPECS for picture tasks, the same as spec otherwise. */
  strict: boolean;
  fromTarget: boolean;
  picture: boolean;
}

export function adversary(): AdversaryRow[] {
  const rows: AdversaryRow[] = [];
  for (const task of TASKS) {
    const initial = parseGFL(encodeScene(task.scene, 'decimal'));
    const target = parseGFL(encodeScene(task.solve(task.scene), 'decimal'));
    const ctx = { initial, target };
    const fromTarget = specFromTarget(initial, target, { scale: task.scene.frameHalf, floor: task.scene.floor.color });
    const picture = baseSpec(task.scene, [{ kind: 'looks-like', iou: MATCH_IOU }]);
    const strict: Spec = STRICT_SPECS[task.id] ?? TASK_SPECS[task.id];
    for (const v of variants(task.id)) {
      const edited = parseGFL(encodeScene(v.scene, 'decimal'));
      rows.push({
        task: task.id, variant: v.name, right: v.right,
        hand: task.check(edited, initial, target).pass,
        spec: judge(TASK_SPECS[task.id], edited, ctx).pass,
        strict: judge(strict, edited, ctx).pass,
        fromTarget: judge(fromTarget, edited, ctx).pass,
        picture: judge(picture, edited, ctx).pass,
      });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// loop

export interface LoopRow {
  id: string;
  ops: Op[];
  pass: boolean;
  calls: number;
  renders: number;
  ms: number;
  score: number;
}

export interface LoopResult {
  seed: number;
  tried: number;
  rejected: number;
  noFit: number;
  failedSelfCheck: number;
  generateMs: number;
  rows: LoopRow[];
}

export function loop(seed: number, n: number, opts: GenerateTaskOptions & { maxCalls?: number; cascade?: boolean; log?: (row: LoopRow) => void } = {}): LoopResult {
  const t0 = performance.now();
  const suite = generateSuite(seed, n, opts);
  const generateMs = performance.now() - t0;
  const rows: LoopRow[] = [];
  for (const t of suite.tasks) {
    const r = searchEdit(t.scene, t.spec, t.kind === 'match' ? t.solved : null, {
      maxCalls: opts.maxCalls, cascade: opts.cascade, allObjects: t.kind === 'match',
    });
    const row = { id: t.id, ops: t.ops, pass: r.pass, calls: r.calls, renders: r.renders, ms: Math.round(r.ms), score: r.score };
    rows.push(row);
    opts.log?.(row);
  }
  return { seed, tried: suite.tried, rejected: suite.rejected, noFit: suite.noFit, failedSelfCheck: suite.failedSelfCheck, generateMs: Math.round(generateMs), rows };
}

// ---------------------------------------------------------------------------
// tables

const pct = (a: number, b: number) => (b ? `${a}/${b}` : '-');

export function agreeTable(rows: AgreeRow[]): string {
  const cols: [string, keyof AgreeRow][] = [['logged', 'logged'], ['spec', 'spec'], ['from target', 'fromTarget'], ['picture only', 'picture']];
  const lines = ['| task | attempts | ' + cols.map(([c]) => `${c} = hand`).join(' | ') + ' |', `|---|---|${cols.map(() => '---').join('|')}|`];
  const tasks = [...new Set(rows.map((r) => r.task))];
  for (const t of [...tasks, 'all']) {
    const rs = t === 'all' ? rows : rows.filter((r) => r.task === t);
    lines.push(`| ${t} | ${rs.length} | ${cols.map(([, k]) => pct(rs.filter((r) => r[k] === r.hand).length, rs.length)).join(' | ')} |`);
  }
  return lines.join('\n');
}

export function adversaryTable(rows: AdversaryRow[]): string {
  const judges: [string, keyof AdversaryRow][] = [['hand check', 'hand'], ['task spec', 'spec'], ['strict spec', 'strict'], ['from target', 'fromTarget'], ['picture only', 'picture']];
  const wrong = rows.filter((r) => !r.right);
  const right = rows.filter((r) => r.right);
  const lines = ['| judge | wrong edits accepted | right edits rejected |', '|---|---|---|'];
  for (const [name, k] of judges) {
    lines.push(`| ${name} | ${pct(wrong.filter((r) => r[k]).length, wrong.length)} | ${pct(right.filter((r) => !r[k]).length, right.length)} |`);
  }
  lines.push('', '| variant | right? | ' + judges.map(([n]) => n).join(' | ') + ' |', `|---|---|${judges.map(() => '---').join('|')}|`);
  const names = [...new Set(rows.map((r) => r.variant))];
  for (const name of names) {
    const rs = rows.filter((r) => r.variant === name);
    lines.push(`| ${name} | ${rs[0].right ? 'right' : 'wrong'} | ${judges.map(([, k]) => `${rs.filter((r) => r[k]).length}/${rs.length} pass`).join(' | ')} |`);
  }
  return lines.join('\n');
}

export function loopTable(result: LoopResult): string {
  const lines = ['| edit | tasks | passed | median judge calls | median renders | median seconds |', '|---|---|---|---|---|---|'];
  const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const groups = [...new Set(result.rows.map((r) => r.ops.join('+')))].sort();
  for (const g of [...groups, 'all']) {
    const rs = g === 'all' ? result.rows : result.rows.filter((r) => r.ops.join('+') === g);
    lines.push(`| ${g} | ${rs.length} | ${rs.filter((r) => r.pass).length} | ${median(rs.map((r) => r.calls))} | ${median(rs.map((r) => r.renders))} | ${(median(rs.map((r) => r.ms)) / 1000).toFixed(1)} |`);
  }
  return lines.join('\n');
}
