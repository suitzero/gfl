/** `gfl rel ...`: relational GFL, its solver and the relational run of GFL-Spatial. */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { encodeScene } from '../eval/scenes';
import { countTokens } from '../eval/tokens';
import { SYSTEM, startSource, referenceSource, type Setting } from '../bench/prompt';
import { loadBench, type ResultRow } from '../bench/run';
import type { BenchTask } from '../bench/suite';
import { checkRelFolder, collectRelFolders, exportRelFolders, extractRelational, gradeRelational, readRelFolders, relReference, relStart, REL_SYSTEM } from './bench';
import { refineRelational, relationalFromCoordinate } from './refine';
import { extractProgram, gradeAnswer } from '../bench/grade';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { compileRelational, RelationError } from './rgfl';

export const REL_USAGE = `Usage:
  gfl rel solve <program>                      solve a relational program and print the coordinate GFL (or the errors, by line)
  gfl rel export --dir <folder> [--setting single|feedback] [--feedback lines|plain] [--tasks ...] [--only id,id]
  gfl rel check <task folder>                  an agent's check in the feedback setting
  gfl rel collect --dir <folder> --model <label> --out <rows.jsonl>
  gfl rel refine --dir <single-answer run folder> [--budget 300] [--syntax relational|coordinate] [--out refine.json]   refine failed answers' numbers against the judge
  gfl rel texts --out <file.json> [--tasks ...] [--rows a.jsonl,b.jsonl]   the texts to count (guides, scenes, references, answers)`;

/** Lines of b that are not in a (a minimal edit's size, by lines). */
function changedLines(a: string, b: string): string[] {
  const left = a.split('\n').map((l) => l.trim());
  return b.split('\n').map((l) => l.trim()).filter((l) => !left.includes(l));
}

export function relCommand(args: string[], log: (line: string) => void, cli: string): number {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({
    args: rest, allowPositionals: true,
    options: {
      dir: { type: 'string' }, setting: { type: 'string' }, feedback: { type: 'string' }, tasks: { type: 'string' },
      only: { type: 'string' }, budget: { type: 'string' }, syntax: { type: 'string' }, model: { type: 'string' }, out: { type: 'string' }, rows: { type: 'string' },
    },
  });
  const tasksPath = values.tasks ?? 'bench/spatial-v1/tasks.public.json';
  if (sub === 'solve') {
    if (!positionals[0]) throw new Error('solve needs a file');
    try {
      const { scene, warnings } = compileRelational(readFileSync(positionals[0], 'utf8'));
      log(encodeScene(scene, 'decimal'));
      for (const w of warnings) log(`; line ${w.line}: ${w.message}`);
      return 0;
    } catch (e) {
      if (e instanceof RelationError) {
        log(e.message);
        return 1;
      }
      throw e;
    }
  }
  if (sub === 'export') {
    if (!values.dir) throw new Error('export needs --dir');
    const file = loadBench(tasksPath);
    const only = values.only?.split(',');
    const setting = (values.setting ?? 'single') as Setting;
    const feedback = (values.feedback ?? 'lines') as 'lines' | 'plain';
    log(exportRelFolders(file, values.dir, setting, cli, only ? file.tasks.filter((t) => only.includes(t.id)) : file.tasks, feedback).join('\n'));
    return 0;
  }
  if (sub === 'check') {
    if (!positionals[0]) throw new Error('check needs a task folder');
    log(checkRelFolder(positionals[0]));
    return 0;
  }
  if (sub === 'collect') {
    if (!values.dir || !values.model || !values.out) throw new Error('collect needs --dir, --model and --out');
    const rows = collectRelFolders(values.dir, values.model, values.out);
    log(`${rows.filter((r) => r.pass).length}/${rows.length} passed`);
    return 0;
  }
  if (sub === 'refine') {
    if (!values.dir) throw new Error('refine needs --dir');
    const budget = Number(values.budget ?? 300);
    const results = [];
    // A coordinate run (from gfl bench export) is read back into relations first.
    const coordinate = values.syntax === 'coordinate';
    const folders = coordinate ? readCoordinateFolders(values.dir) : readRelFolders(values.dir);
    for (const { task, answer } of folders) {
      if (coordinate ? gradeAnswer(task, answer).pass : gradeRelational(task, answer).pass) continue;
      const found = coordinate ? extractProgram(answer) : extractRelational(answer);
      const program = coordinate ? (found ? relationalFromCoordinate(task, found) : null) : found;
      const r = program ? refineRelational(task, program, budget) : { pass: false, calls: 0, score: 0, startScore: 0 };
      results.push({ task: task.id, tier: task.tier, ...r });
      log(`${task.id}: ${r.pass ? `PASS after ${r.calls} judge calls` : `still FAIL after ${r.calls}`} (score ${r.startScore.toFixed(2)} -> ${r.score.toFixed(2)})`);
    }
    log(`${results.filter((r) => r.pass).length}/${results.length} failed answers refined to a pass within ${budget} judge calls`);
    if (values.out) writeFileSync(values.out, `${JSON.stringify(results, null, 1)}\n`);
    return 0;
  }
  if (sub === 'texts') {
    if (!values.out) throw new Error('texts needs --out');
    const file = loadBench(tasksPath);
    const tasks = file.tasks.map((t) => {
      const c = { start: startSource(t), reference: referenceSource(t) };
      const r = { start: relStart(t), reference: relReference(t) };
      return {
        id: t.id, tier: t.tier,
        coordinate: { ...c, edit: changedLines(c.start, c.reference).join('\n') },
        relational: { ...r, edit: changedLines(r.start, r.reference).join('\n') },
      };
    });
    const answers: { file: string; task: string; tier: string; pass: boolean; program: string }[] = [];
    for (const f of values.rows?.split(',') ?? []) {
      for (const line of readFileSync(f, 'utf8').split('\n').filter(Boolean)) {
        const row = JSON.parse(line) as ResultRow;
        const a = row.answers[0];
        if (a?.program) answers.push({ file: f, task: row.task, tier: row.tier, pass: a.pass, program: a.program });
      }
    }
    const texts = { guides: { coordinate: SYSTEM, relational: REL_SYSTEM }, tasks, answers };
    writeFileSync(values.out, `${JSON.stringify(texts, null, 1)}\n`);
    const sum = (k: 'coordinate' | 'relational', f: 'start' | 'edit') => tasks.reduce((n, t) => n + countTokens(t[k][f]), 0) / tasks.length;
    log(`legacy tokens: guide ${countTokens(SYSTEM)} vs ${countTokens(REL_SYSTEM)}; mean scene ${sum('coordinate', 'start').toFixed(0)} vs ${sum('relational', 'start').toFixed(0)}; mean minimal edit ${sum('coordinate', 'edit').toFixed(0)} vs ${sum('relational', 'edit').toFixed(0)} (coordinate vs relational)`);
    return 0;
  }
  log(REL_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}

/** Tasks and answers of a coordinate run made by `gfl bench export`. */
function readCoordinateFolders(dir: string): { task: BenchTask; answer: string }[] {
  return readdirSync(dir).sort().filter((n) => !n.startsWith('.') && existsSync(join(dir, '.hidden', `${n}.json`))).map((n) => {
    const meta = JSON.parse(readFileSync(join(dir, '.hidden', `${n}.json`), 'utf8')) as { task: BenchTask };
    const answerPath = join(dir, n, 'ANSWER.md');
    return { task: meta.task, answer: existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : '' };
  });
}
