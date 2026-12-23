/** `gfl eval ...`: set up, check, sheet and report benchmark trials. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { REPRESENTATIONS, type Representation } from './scenes';
import { TASKS } from './tasks';
import { FEEDBACK_MODES, type FeedbackMode } from './guides';
import { checkTrial, setupTrial, sheetTrial, trialId } from './trial';
import { collectRun, gridTable, summarize, summaryTable } from './report';
import { runBaseline } from './baseline';

export const EVAL_USAGE = `Usage:
  gfl eval setup --run <dir> [--task id,...|all] [--rep name,...|all] [--mode name,...] [--seed N]
  gfl eval check <trial dir>
  gfl eval sheet <trial dir> <literal number>
  gfl eval report <run dir> [--out summary.md]
  gfl eval baseline [--out baseline.json]

Representations: ${REPRESENTATIONS.join(', ')}. Feedback modes: ${FEEDBACK_MODES.join(', ')}.
Tasks: ${TASKS.map((t) => t.id).join(', ')}.`;

function pick<T extends string>(text: string | undefined, all: readonly T[], fallback: readonly T[]): T[] {
  if (!text) return [...fallback];
  if (text === 'all') return [...all];
  const names = text.split(',');
  const bad = names.find((n) => !all.includes(n as T));
  if (bad) throw new Error(`Unknown name '${bad}'; expected one of ${all.join(', ')}`);
  return names as T[];
}

export function evalCommand(args: string[], log: (line: string) => void, cli: string): number {
  const [sub, ...rest] = args;
  if (sub === 'check') {
    log(checkTrial(rest[0]));
    return 0;
  }
  if (sub === 'sheet') {
    log(sheetTrial(rest[0], Number(rest[1] ?? 0)));
    return 0;
  }
  if (sub === 'setup') {
    const { values } = parseArgs({
      args: rest,
      options: { run: { type: 'string' }, task: { type: 'string' }, rep: { type: 'string' }, mode: { type: 'string' }, seed: { type: 'string' } },
    });
    if (!values.run) throw new Error('setup needs --run');
    const tasks = pick(values.task, TASKS.map((t) => t.id), TASKS.map((t) => t.id));
    const reps = pick<Representation>(values.rep, REPRESENTATIONS, REPRESENTATIONS);
    const modes = pick<FeedbackMode>(values.mode, FEEDBACK_MODES, ['render']);
    const seed = values.seed ? Number(values.seed) : 0;
    for (const task of tasks) {
      for (const rep of reps) {
        for (const mode of modes) {
          if (mode === 'sheet' && rep !== 'tree') continue;
          log(setupTrial(values.run, { task, rep, mode, seed }, resolve(cli)));
        }
      }
    }
    return 0;
  }
  if (sub === 'report') {
    const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { out: { type: 'string' } } });
    const runDir = positionals[0];
    if (!runDir) throw new Error('report needs a run folder');
    const rows = collectRun(runDir);
    const text = [
      '## By representation', summaryTable(summarize(rows, (r) => r.rep), 'representation'),
      '## By feedback', summaryTable(summarize(rows, (r) => `${r.rep} / ${r.mode}`), 'representation / feedback'),
      '## Checks to pass (x = failed)', gridTable(rows, (r) => r.task, (r) => `${r.rep} / ${r.mode}`),
    ].join('\n\n');
    log(text);
    if (values.out) {
      writeFileSync(values.out, `${text}\n`);
      writeFileSync(join(runDir, 'trials.json'), `${JSON.stringify(rows, null, 2)}\n`);
    }
    return 0;
  }
  if (sub === 'baseline') {
    const { values } = parseArgs({ args: rest, options: { out: { type: 'string' } } });
    const results = TASKS.filter((t) => t.kind === 'match').map((t) => runBaseline(t));
    for (const r of results) log(`${r.task}: ${r.pass ? 'PASS' : 'FAIL'} after ${r.renders} renders, ${r.checks} checks (overlap ${r.score.toFixed(3)})`);
    if (values.out) {
      mkdirSync(resolve(values.out, '..'), { recursive: true });
      writeFileSync(values.out, `${JSON.stringify(results, null, 2)}\n`);
    }
    return 0;
  }
  log(EVAL_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}

export { trialId };
