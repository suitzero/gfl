/**
 * Running the benchmark: a model through an API, a baseline, or agents
 * working in folders, all ending as the same result rows.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { encodeScene } from '../eval/scenes';
import { searchEdit } from '../judge/search';
import type { ClauseKind } from '../judge/spec';
import { gradeAnswer, type Failure, type Graded } from './grade';
import { callModel, type ModelConfig, type Turn } from './models';
import { feedbackPrompt, MAX_ANSWERS, pictureOf, png, referenceSource, startSource, taskPrompt, type Picture, type Setting } from './prompt';
import type { BenchFile, BenchTask, Split } from './suite';

export interface AnswerRecord {
  n: number;
  pass: boolean;
  failure?: Failure;
  failed: ClauseKind[];
  reasons: string[];
  parseError?: string;
  inputTokens?: number;
  outputTokens?: number;
  ms?: number;
  program?: string;
}

export interface ResultRow {
  bench: string;
  split: Split;
  model: string;
  setting: Setting;
  task: string;
  tier: string;
  ops: string[];
  pass: boolean;
  firstPass: boolean;
  answers: AnswerRecord[];
  /** The last answer's failure type. */
  failure?: Failure;
  /** The first answer's failure type. */
  firstFailure?: Failure;
  /** A call that broke (network, key, refusal of the request): the task is left out of scores and can be run again. */
  error?: string;
  at: string;
}

export function loadBench(path: string): BenchFile {
  return JSON.parse(readFileSync(path, 'utf8')) as BenchFile;
}

const record = (n: number, g: Graded, extra: Partial<AnswerRecord> = {}): AnswerRecord => ({
  n, pass: g.pass, failure: g.failure, failed: g.failed, reasons: g.reasons, parseError: g.parseError, program: g.program, ...extra,
});

export function rowOf(file: BenchFile, model: string, setting: Setting, task: BenchTask, answers: AnswerRecord[], error?: string): ResultRow {
  // Held-out rows are published, so they keep verdicts and failure types but not programs or measured coordinates.
  if (file.split === 'heldout') answers = answers.map(({ program: _p, reasons: _r, ...a }) => ({ ...a, reasons: [] }));
  const last = answers[answers.length - 1];
  return {
    bench: file.bench, split: file.split, model, setting, task: task.id, tier: task.tier, ops: task.ops,
    pass: answers.some((a) => a.pass), firstPass: Boolean(answers[0]?.pass), answers,
    failure: last && !last.pass ? last.failure : undefined, firstFailure: answers[0] && !answers[0].pass ? answers[0].failure : undefined,
    ...(error ? { error } : {}), at: new Date().toISOString(),
  };
}

/** A picture of an answer's program for the feedback turn, if it can be drawn. */
function answerPicture(g: Graded): Picture[] {
  if (!g.program || g.parseError) return [];
  try {
    return [{ name: 'feedback.png', png: png(pictureOf(g.program)) }];
  } catch {
    return [];
  }
}

export async function runModelTask(config: ModelConfig, setting: Setting, task: BenchTask): Promise<{ answers: AnswerRecord[]; error?: string }> {
  const prompt = taskPrompt(task);
  const turns: Turn[] = [{ role: 'user', text: prompt.text, pictures: prompt.pictures }];
  const answers: AnswerRecord[] = [];
  const max = setting === 'single' ? 1 : MAX_ANSWERS;
  for (let n = 1; n <= max; n++) {
    const t0 = Date.now();
    let reply;
    try {
      reply = await callModel(config, prompt.system, turns);
    } catch (e) {
      return { answers, error: (e as Error).message };
    }
    const g = gradeAnswer(task, reply.text);
    answers.push(record(n, g, { inputTokens: reply.inputTokens, outputTokens: reply.outputTokens, ms: Date.now() - t0 }));
    if (g.pass || n === max) break;
    turns.push({ role: 'model', text: reply.text });
    turns.push({ role: 'user', text: feedbackPrompt(g, max - n), pictures: answerPicture(g) });
  }
  return { answers };
}

export function doneTasks(out: string): Set<string> {
  if (!existsSync(out)) return new Set();
  return new Set(readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as ResultRow).filter((r) => !r.error).map((r) => r.task));
}

export async function runModel(file: BenchFile, config: ModelConfig, setting: Setting, out: string, opts: { name?: string; concurrency?: number; limit?: number; log?: (s: string) => void } = {}): Promise<ResultRow[]> {
  mkdirSync(dirname(resolve(out)), { recursive: true });
  const done = doneTasks(out);
  const todo = file.tasks.filter((t) => !done.has(t.id)).slice(0, opts.limit ?? Infinity);
  const name = opts.name ?? config.model;
  const rows: ResultRow[] = [];
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const task = todo[next++];
      const { answers, error } = await runModelTask(config, setting, task);
      const row = rowOf(file, name, setting, task, answers, error);
      appendFileSync(out, `${JSON.stringify(row)}\n`);
      rows.push(row);
      opts.log?.(`${task.id}: ${error ? `ERROR ${error}` : row.pass ? `PASS (answer ${row.answers.findIndex((a) => a.pass) + 1})` : `FAIL ${row.failure}`}`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 4) }, worker));
  return rows;
}

export const BASELINES = ['reference', 'noop', 'search'] as const;
export type Baseline = (typeof BASELINES)[number];

const fence = (source: string) => `\`\`\`gfl\n${source}\n\`\`\``;

/** Baselines: the reference answer (should pass everything), the unedited scene (nothing), and blind search that reads the judge's score. */
export function runBaseline(file: BenchFile, which: Baseline, out: string, log?: (s: string) => void): ResultRow[] {
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, '');
  const name = { reference: 'reference answer (sanity check)', noop: 'unchanged scene', search: 'blind search with the judge\'s score' }[which];
  return file.tasks.map((task) => {
    let answer: string;
    let ms = 0;
    if (which === 'reference') answer = referenceSource(task);
    else if (which === 'noop') answer = startSource(task);
    else {
      const t0 = Date.now();
      const r = searchEdit(task.scene, task.spec, task.kind === 'match' ? task.solved : null, { allObjects: task.kind === 'match' });
      ms = Date.now() - t0;
      answer = encodeScene(r.final, 'decimal');
    }
    const row = rowOf(file, name, 'single', task, [record(1, gradeAnswer(task, fence(answer)), { ms })]);
    appendFileSync(out, `${JSON.stringify(row)}\n`);
    log?.(`${task.id}: ${row.pass ? 'PASS' : `FAIL ${row.failure}`}`);
    return row;
  });
}

// ---------- agents in folders ----------

interface FolderMeta {
  bench: string;
  split: Split;
  setting: Setting;
  task: BenchTask;
}

const hiddenDir = (taskDir: string) => join(dirname(resolve(taskDir)), '.hidden');
const metaFile = (taskDir: string) => join(hiddenDir(taskDir), `${basename(taskDir)}.json`);
const attemptsFile = (taskDir: string) => join(hiddenDir(taskDir), `${basename(taskDir)}.attempts.jsonl`);

export function exportFolders(file: BenchFile, dir: string, setting: Setting, cli: string, tasks: BenchTask[] = file.tasks): string[] {
  return tasks.map((task) => {
    const taskDir = join(dir, task.id);
    if (existsSync(taskDir)) throw new Error(`${taskDir} already exists`);
    mkdirSync(taskDir, { recursive: true });
    mkdirSync(hiddenDir(taskDir), { recursive: true });
    const check = `node ${resolve(cli)} bench check ${resolve(taskDir)}`;
    const how = setting === 'single'
      ? 'Write your answer to ANSWER.md in this folder: the whole edited program in one ```gfl code block. You get one answer and no check.'
      : `Write your answer to ANSWER.md in this folder: the whole edited program in one \`\`\`gfl code block. Then run: ${check}\nIt prints PASS, or FAIL and draws your program's camera picture to feedback.png (same grid). You have ${MAX_ANSWERS} answers in all; stop at PASS or when none are left.`;
    const prompt = taskPrompt(task, how);
    const rules = setting === 'single'
      ? 'Rules: use only the Read and Write tools, on files in this folder. Do not run commands or write scripts: work it out yourself.'
      : 'Rules: use only the Read and Write tools on files in this folder, and the check command above. Do not run other commands or write scripts: work it out yourself.';
    writeFileSync(join(taskDir, 'PROMPT.md'), `${prompt.system}\n\n${prompt.text.replace(/Picture 1/g, 'start.png').replace(/Picture 2/g, 'target.png')}\n\n${rules}\n`);
    for (const p of prompt.pictures) writeFileSync(join(taskDir, p.name), p.png);
    const meta: FolderMeta = { bench: file.bench, split: file.split, setting, task };
    writeFileSync(metaFile(taskDir), JSON.stringify(meta));
    writeFileSync(attemptsFile(taskDir), '');
    return taskDir;
  });
}

function readAttempts(taskDir: string): AnswerRecord[] {
  const p = attemptsFile(taskDir);
  return existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AnswerRecord) : [];
}

/** One check in the feedback setting: grades ANSWER.md, logs it out of the agent's sight, draws feedback.png. */
export function checkFolder(taskDir: string): string {
  const meta = JSON.parse(readFileSync(metaFile(taskDir), 'utf8')) as FolderMeta;
  if (meta.setting !== 'feedback') return 'This task has no checks: write ANSWER.md and stop.';
  const attempts = readAttempts(taskDir);
  if (attempts.some((a) => a.pass)) return 'PASS (already passed; stop here)';
  if (attempts.length >= MAX_ANSWERS) return `No answers left (all ${MAX_ANSWERS} used). Stop here.`;
  const answerPath = join(taskDir, 'ANSWER.md');
  const g = gradeAnswer(meta.task, existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : '');
  const n = attempts.length + 1;
  appendFileSync(attemptsFile(taskDir), `${JSON.stringify(record(n, g, { ms: 0 }))}\n`);
  if (g.pass) return 'PASS';
  const pic = answerPicture(g)[0];
  if (pic) writeFileSync(join(taskDir, 'feedback.png'), pic.png);
  return feedbackPrompt(g, MAX_ANSWERS - n, 'Write the whole program again to ANSWER.md and run the check.').replace('Picture 1', 'feedback.png');
}

/** Grades a folder of agent answers into result rows. */
export function collectFolders(dir: string, model: string, out: string): ResultRow[] {
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, '');
  const rows: ResultRow[] = [];
  for (const name of readdirSync(dir).sort()) {
    const taskDir = join(dir, name);
    if (name.startsWith('.') || !existsSync(metaFile(taskDir))) continue;
    const meta = JSON.parse(readFileSync(metaFile(taskDir), 'utf8')) as FolderMeta;
    const answerPath = join(taskDir, 'ANSWER.md');
    let answers = meta.setting === 'feedback' ? readAttempts(taskDir) : [];
    // An answer written but never checked still counts as the agent's answer.
    if (!answers.length) answers = [record(1, gradeAnswer(meta.task, existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : ''))];
    const file = { bench: meta.bench, split: meta.split } as BenchFile;
    const row = rowOf(file, model, meta.setting, meta.task, answers);
    rows.push(row);
    appendFileSync(out, `${JSON.stringify(row)}\n`);
  }
  return rows;
}
