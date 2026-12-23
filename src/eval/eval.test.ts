import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { REPRESENTATIONS, SCENES, encodeScene } from './scenes';
import { sceneGeometry } from './geometry';
import { TASKS } from './tasks';
import { MAX_CHECKS, checkTrial, readAttempts, setupTrial, sheetTrial } from './trial';
import { collectRun } from './report';

describe('spellings', () => {
  for (const scene of Object.values(SCENES)) {
    it(`write ${scene.id} as the same scene in every spelling`, () => {
      const reference = sceneGeometry(parseGFL(encodeScene(scene, 'decimal')));
      for (const rep of REPRESENTATIONS) {
        const g = sceneGeometry(parseGFL(encodeScene(scene, rep)));
        for (const [color, o] of reference.objects) {
          const other = g.objects.get(color)!;
          // The tree spelling rounds to half a pixel at 128 px, so allow a little.
          other.center.forEach((c, a) => expect(Math.abs(c - o.center[a]), `${rep} ${color}`).toBeLessThan(0.02 * scene.frameHalf));
          other.size.forEach((s, a) => expect(Math.abs(s - o.size[a]), `${rep} ${color}`).toBeLessThan(0.02 * scene.frameHalf));
        }
      }
    });
  }
});

describe('tasks', () => {
  for (const task of TASKS) {
    it(`${task.id}: the start fails and the reference edit passes, in every spelling`, () => {
      const solved = task.solve(task.scene);
      const target = parseGFL(encodeScene(solved, 'decimal'));
      for (const rep of REPRESENTATIONS) {
        const initial = parseGFL(encodeScene(task.scene, rep));
        expect(task.check(initial, initial, target).pass, `${rep} start`).toBe(false);
        const result = task.check(parseGFL(encodeScene(solved, rep)), initial, target);
        expect(result.reasons, `${rep} solved`).toEqual([]);
      }
    });
  }

  it('fail an edit that also moves something else', () => {
    const task = TASKS.find((t) => t.id === 'ball-on-table')!;
    const solved = task.solve(task.scene);
    solved.objects.find((o) => o.id === 'cube')!.parts[0].center[0] += 0.5;
    const initial = parseGFL(encodeScene(task.scene, 'decimal'));
    const result = task.check(parseGFL(encodeScene(solved, 'decimal')), initial, initial);
    expect(result.reasons).toContain('cube moved');
  });
});

describe('trials', () => {
  it('log every check, hide the reason and stop at a pass', () => {
    const run = mkdtempSync(join(tmpdir(), 'gfl-eval-'));
    const dir = setupTrial(run, { task: 'box-on-crate', rep: 'decimal', mode: 'render' }, '/gfl.js');
    expect(readFileSync(join(dir, 'TASK.md'), 'utf8')).toContain('node /gfl.js eval check');
    expect(existsSync(join(dir, 'render.png'))).toBe(true);
    expect(checkTrial(dir)).toBe('FAIL (4 checks left)');

    const task = TASKS.find((t) => t.id === 'box-on-crate')!;
    writeFileSync(join(dir, 'scene.gfl'), encodeScene(task.solve(task.scene), 'decimal'));
    expect(checkTrial(dir)).toBe('PASS');
    expect(checkTrial(dir)).toMatch(/already passed/);
    expect(readAttempts(dir).map((a) => a.pass)).toEqual([false, true]);

    const [row] = collectRun(run);
    expect(row).toMatchObject({ task: 'box-on-crate', pass: true, checks: 2, parseErrors: 0 });
  });

  it('count parse errors as checks and stop after the last one', () => {
    const run = mkdtempSync(join(tmpdir(), 'gfl-eval-'));
    const dir = setupTrial(run, { task: 'nudge-left', rep: 'tree', mode: 'code' }, '/gfl.js');
    expect(existsSync(join(dir, 'render.png'))).toBe(false);
    writeFileSync(join(dir, 'scene.gfl'), '(scene');
    for (let i = 0; i < MAX_CHECKS; i++) expect(checkTrial(dir)).toMatch(/does not parse/);
    expect(checkTrial(dir)).toMatch(/No checks left/);
    expect(collectRun(run)[0]).toMatchObject({ pass: false, checks: MAX_CHECKS, parseErrors: MAX_CHECKS });
    expect(sheetTrial(dir, 0)).toMatch(/not part of this trial/);
  });

  it('write contact sheets in the sheet mode without using a check', () => {
    const run = mkdtempSync(join(tmpdir(), 'gfl-eval-'));
    const dir = setupTrial(run, { task: 'match-yard', rep: 'tree', mode: 'sheet' }, '/gfl.js');
    expect(existsSync(join(dir, 'target.png'))).toBe(true);
    expect(sheetTrial(dir, 2)).toMatch(/extended by 0-7/);
    expect(existsSync(join(dir, 'sheet.png'))).toBe(true);
    expect(readAttempts(dir)).toEqual([]);
  });
});
