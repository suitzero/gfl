/** `gfl judge ...`: the judge's experiments, and benchmark trials made from generated tasks. */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { setupTrial } from '../eval/trial';
import { REPRESENTATIONS, type Representation } from '../eval/scenes';
import { FEEDBACK_MODES, type FeedbackMode } from '../eval/guides';
import { adversary, adversaryTable, agree, agreeTable, loop, loopTable } from './experiments';
import { ALL_OPS, generateSuite, HARD, HARD_OPS, OPS, type GenerateTaskOptions, type Op } from './generate';
import { specText } from './spec';

export const JUDGE_USAGE = `Usage:
  gfl judge agree <run dir> [--out rows.json] [--check]   judge vs hand-written checks on every recorded attempt (--check: exit 1 if they differ)
  gfl judge adversary [--out rows.json] [--check]   edits right or wrong by construction, through five judges (--check: exit 1 on a strict-judge mistake)
  gfl judge loop [--seed 1] [--n 50] [--edits 1] [--ops a,b] [--hard] [--max-calls 3000] [--no-cascade] [--out rows.jsonl]
                                                    generated tasks, edited by search, graded by the judge
  gfl judge tasks [--seed 1] [--n 10] [--edits 1] [--ops a,b] [--hard]   print generated tasks and their specs
  gfl judge setup --run <dir> [--seed 1] [--n 12] [--edits 1] [--ops a,b] [--hard] [--rep decimal] [--mode render,reasons]
                                                    benchmark trial folders from generated tasks (check with gfl eval check)

Edits: ${OPS.join(', ')} (the default set); harder: ${HARD_OPS.join(', ')}.
--lead a,b: the first edit of each task is one of these.
--hard: some boxes start turned, more objects, each task leads with a harder edit, up to ${HARD.edits} edits (--edits sets fewer).`;

function list<T extends string>(text: string | undefined, all: readonly T[], fallback: readonly T[]): T[] {
  if (!text) return [...fallback];
  const names = text.split(',');
  const bad = names.find((x) => !all.includes(x as T));
  if (bad) throw new Error(`Unknown name '${bad}'; expected one of ${all.join(', ')}`);
  return names as T[];
}

function writeOut(path: string | undefined, text: string): void {
  if (!path) return;
  mkdirSync(dirname(resolve(path)), { recursive: true });
  writeFileSync(path, text);
}

const genOptions = {
  seed: { type: 'string' }, n: { type: 'string' }, edits: { type: 'string' }, ops: { type: 'string' }, hard: { type: 'boolean' }, lead: { type: 'string' },
} as const;

export function judgeCommand(args: string[], log: (line: string) => void, cli: string): number {
  const [sub, ...rest] = args;
  if (sub === 'agree') {
    const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { out: { type: 'string' }, check: { type: 'boolean' } } });
    if (!positionals[0]) throw new Error('agree needs a run folder');
    const rows = agree(positionals[0]);
    log(agreeTable(rows));
    const differ = rows.filter((r) => r.spec !== r.hand);
    log(differ.length ? `${differ.length} attempts where the spec and the hand check differ:\n${differ.map((r) => `${r.trial} #${r.n}`).join('\n')}` : 'The spec and the hand check agree on every attempt.');
    writeOut(values.out, `${JSON.stringify(rows, null, 2)}\n`);
    // --check (day 38, for CI): any disagreement fails the run
    return values.check && differ.length ? 1 : 0;
  }
  if (sub === 'adversary') {
    const { values } = parseArgs({ args: rest, options: { out: { type: 'string' }, check: { type: 'boolean' } } });
    const rows = adversary();
    log(adversaryTable(rows));
    writeOut(values.out, `${JSON.stringify(rows, null, 2)}\n`);
    if (!values.check) return 0;
    // --check (day 38, for CI): the strict spec and the spec from the target make no mistake, and no
    // judge rejects a right edit. The task spec's three known misses (docs/judge.md) are not counted.
    const bad = rows.filter((r) => (r.right ? !(r.hand && r.spec && r.strict && r.fromTarget && r.picture) : r.strict || r.fromTarget));
    log(bad.length ? `CHECK FAILED: ${bad.map((r) => `${r.task} ${r.variant} (${r.right ? 'right edit rejected' : 'wrong edit accepted'})`).join('; ')}` : 'CHECK OK: no wrong edit passes the strict judges, no right edit is rejected.');
    return bad.length ? 1 : 0;
  }
  const { values } = parseArgs({
    args: rest,
    options: { ...genOptions, out: { type: 'string' }, run: { type: 'string' }, rep: { type: 'string' }, mode: { type: 'string' }, 'max-calls': { type: 'string' }, 'no-cascade': { type: 'boolean' } },
  });
  const seed = Number(values.seed ?? 1);
  const hard = Boolean(values.hard);
  const edits = Number(values.edits ?? (hard ? HARD.edits : 1));
  const ops = list<Op>(values.ops, ALL_OPS, hard ? HARD.ops : OPS);
  const lead = values.lead ? list<Op>(values.lead, ALL_OPS, []) : undefined;
  const gen: GenerateTaskOptions = hard ? { ...HARD, edits, ops, ...(lead ? { lead } : {}) } : { edits, ops, lead };
  if (sub === 'loop') {
    const n = Number(values.n ?? 50);
    if (values.out) writeOut(values.out, '');
    const result = loop(seed, n, {
      ...gen, maxCalls: values['max-calls'] ? Number(values['max-calls']) : undefined, cascade: !values['no-cascade'],
      log: (row) => {
        log(`${row.id} ${row.ops.join('+')}: ${row.pass ? 'PASS' : 'FAIL'} after ${row.calls} judge calls, ${row.renders} renders, ${(row.ms / 1000).toFixed(1)} s`);
        if (values.out) appendFileSync(values.out, `${JSON.stringify(row)}\n`);
      },
    });
    log(`Generated ${result.rows.length} tasks from ${result.tried} seeds in ${(result.generateMs / 1000).toFixed(1)} s: ${result.noFit} drew an edit the scene had nothing for, ${result.failedSelfCheck} failed their own check.`);
    log(loopTable(result));
    return 0;
  }
  if (sub === 'tasks') {
    const suite = generateSuite(seed, Number(values.n ?? 10), gen);
    log(`${suite.tasks.length} tasks from ${suite.tried} seeds: ${suite.noFit} drew an edit the scene had nothing for, ${suite.failedSelfCheck} failed their own check.\n`);
    for (const t of suite.tasks) log(`# ${t.id} (${t.ops.join(' + ')})\n${t.instruction}\n${specText(t.spec)}\n`);
    return 0;
  }
  if (sub === 'setup') {
    if (!values.run) throw new Error('setup needs --run');
    const suite = generateSuite(seed, Number(values.n ?? 12), gen);
    const reps = list<Representation>(values.rep, REPRESENTATIONS, ['decimal']);
    if (hard && reps.some((r) => r === 'tree' || r === 'relational')) throw new Error('Turned boxes can only be written in the decimal and frame-decimal spellings');
    const modes = list<FeedbackMode>(values.mode, FEEDBACK_MODES, ['render', 'reasons']);
    for (const t of suite.tasks) {
      for (const rep of reps) {
        for (const mode of modes) {
          log(setupTrial(values.run, { task: t.id, rep, mode }, resolve(cli), {
            id: t.id, instruction: t.instruction, kind: t.kind, scene: t.scene, solved: t.solved, spec: t.spec,
          }));
        }
      }
    }
    return 0;
  }
  log(JUDGE_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}
