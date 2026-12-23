import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { REPRESENTATIONS, encodeScene } from '../eval/scenes';
import { TASKS } from '../eval/tasks';
import { TASK_SPECS, STRICT_SPECS } from '../eval/specs';
import { checkTrial, readAttempts, setupTrial } from '../eval/trial';
import { intervalError, judge, softScore } from './judge';
import { specFromTarget } from './derive';
import { generateSuite, selfCheck, tryTask } from './generate';
import { searchEdit } from './search';
import { adversary, agree, variants } from './experiments';

describe('judge basics', () => {
  it('scores an interval as 0 in the middle and 1 at the ends', () => {
    expect(intervalError(0.5, [0, 1])).toBe(0);
    expect(intervalError(1, [0, 1])).toBe(1);
    expect(intervalError(2, [0, 1])).toBe(3);
    expect(softScore(0.5)).toBe(1);
    expect(softScore(4)).toBe(0.25);
    expect(softScore(Infinity)).toBe(0);
  });
});

describe('task specs say what the hand-written checks say', () => {
  for (const task of TASKS) {
    it(`${task.id}: start fails and reference passes in every spelling`, () => {
      const target = parseGFL(encodeScene(task.solve(task.scene), 'decimal'));
      for (const rep of REPRESENTATIONS) {
        const initial = parseGFL(encodeScene(task.scene, rep));
        const ctx = { initial, target };
        expect(judge(TASK_SPECS[task.id], initial, ctx).pass, `${rep} start`).toBe(false);
        const solved = judge(TASK_SPECS[task.id], parseGFL(encodeScene(task.solve(task.scene), rep)), ctx);
        expect(solved.clauses.filter((c) => !c.pass), `${rep} solved`).toEqual([]);
        expect(solved.score).toBe(1);
      }
    });
  }

  it('agree with the hand checks on every attempt of the 2026-12-23 run', () => {
    const rows = agree('bench/edit-2026-12-23');
    expect(rows.length).toBe(69);
    expect(rows.filter((r) => r.spec !== r.hand).map((r) => `${r.trial} #${r.n}`)).toEqual([]);
  }, 120_000);
});

describe('wrong edits', () => {
  it('a box moved toward the camera and shrunk fools the picture, not the strict spec', () => {
    const task = TASKS.find((t) => t.id === 'match-table')!;
    const v = variants('match-table').find((x) => x.name === 'depth x0.85')!;
    const initial = parseGFL(encodeScene(task.scene, 'decimal'));
    const target = parseGFL(encodeScene(task.solve(task.scene), 'decimal'));
    const edited = parseGFL(encodeScene(v.scene, 'decimal'));
    expect(task.check(edited, initial, target).pass).toBe(true);
    expect(judge(STRICT_SPECS['match-table'], edited, { initial, target }).pass).toBe(false);
  });

  it('the strict specs accept every right edit and reject every wrong one', () => {
    const rows = adversary();
    expect(rows.filter((r) => r.strict !== r.right).map((r) => `${r.task} ${r.variant}`)).toEqual([]);
  }, 120_000);

  it('a spec read off the target rejects a correct nudge that went a different distance', () => {
    const task = TASKS.find((t) => t.id === 'nudge-left')!;
    const initial = parseGFL(encodeScene(task.scene, 'decimal'));
    const target = parseGFL(encodeScene(task.solve(task.scene), 'decimal'));
    const other = parseGFL(encodeScene(task.scene, 'decimal').replace('[-1.1 -0.7 0.9]', '[-1.3 -0.7 0.9]'));
    const ctx = { initial, target };
    expect(judge(TASK_SPECS['nudge-left'], other, ctx).pass).toBe(true);
    expect(judge(specFromTarget(initial, target, { scale: 2, floor: 'dark-green' }), other, ctx).pass).toBe(false);
  });
});

describe('generated tasks', () => {
  it('are the same for the same seed and pass their own check', () => {
    const a = generateSuite(5, 6);
    const b = generateSuite(5, 6);
    expect(a.tasks.map((t) => t.instruction)).toEqual(b.tasks.map((t) => t.instruction));
    for (const t of a.tasks) expect(selfCheck(t), t.id).toBe(true);
  }, 120_000);

  it('a hidden object is measured as hidden', () => {
    let task = null;
    for (let i = 0; !task && i < 200; i++) task = tryTask(9, i, { ops: ['unhide'] });
    expect(task).not.toBeNull();
    const initial = parseGFL(encodeScene(task!.scene, 'decimal'));
    const v = judge(task!.spec, initial, { initial });
    const visible = v.clauses.find((c) => c.clause.startsWith('(visible'))!;
    expect(visible.pass).toBe(false);
    expect(v.renders).toBe(2);
  }, 60_000);

  it('the search editor solves an on task without rendering', () => {
    let task = null;
    for (let i = 0; !task && i < 200; i++) task = tryTask(4, i, { ops: ['on'] });
    const r = searchEdit(task!.scene, task!.spec, null);
    expect(r.pass).toBe(true);
    expect(r.renders).toBe(0);
  }, 60_000);

  it('run as benchmark trials, graded by the judge, with reasons in reasons mode', () => {
    let task = null;
    for (let i = 0; !task && i < 200; i++) task = tryTask(4, i, { ops: ['on'] });
    const run = mkdtempSync(join(tmpdir(), 'judge-'));
    const t = task!;
    const dir = setupTrial(run, { task: t.id, rep: 'decimal', mode: 'reasons' }, '/gfl.js', {
      id: t.id, instruction: t.instruction, kind: t.kind, scene: t.scene, solved: t.solved, spec: t.spec,
    });
    expect(readFileSync(join(dir, 'TASK.md'), 'utf8')).toContain('on top of the');
    const first = checkTrial(dir);
    expect(first).toMatch(/^FAIL\n- \(rests-on /);
    writeFileSync(join(dir, 'scene.gfl'), encodeScene(t.solved, 'decimal'));
    expect(checkTrial(dir)).toBe('PASS');
    expect(readAttempts(dir).map((a) => a.pass)).toEqual([false, true]);
  }, 60_000);
});
