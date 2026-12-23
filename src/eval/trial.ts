/**
 * One benchmark trial: a folder an agent edits, a check command it runs, and
 * a hidden log of every attempt. The agent sees only its folder; the task's
 * answer and the log live next to it in `.hidden`, so a trial can be scored
 * afterwards without trusting the agent's own account.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseGFL, ParseError } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { contactSheet, frameViews, withGrid, type Image } from '../gfl/views';
import { encodePng } from '../cli/png';
import { BASE_GUIDE, REP_GUIDES, ROTATE_GUIDE, feedbackText, type FeedbackMode } from './guides';
import { encodeScene, type Representation, type SceneSpec } from './scenes';
import { taskById } from './tasks';
import { countTokens } from './tokens';
import { judge, verdictText } from '../judge/judge';
import type { Spec } from '../judge/spec';

/** Checks an agent may run before the trial counts as failed. */
export const MAX_CHECKS = 5;
const PICTURE = 256;
const VIEW = 192;

export interface TrialConfig {
  task: string;
  rep: Representation;
  mode: FeedbackMode;
  /** Repeat number, for running the same cell more than once. */
  seed?: number;
}

export interface Attempt {
  n: number;
  at: string;
  pass: boolean;
  parseError?: string;
  reasons: string[];
  source: string;
  tokens: number;
}

interface Hidden extends TrialConfig {
  id: string;
  initialSource: string;
  targetSource: string;
  promptTokens: { guide: number; scene: number; task: number };
  /** Set for tasks the judge grades (generated tasks): the spec replaces the hand-written check. */
  spec?: Spec;
}

/** What a trial needs to know about its task: a benchmark task or a generated one. */
export interface TrialTask {
  id: string;
  instruction: string;
  kind: 'edit' | 'match';
  scene: SceneSpec;
  solved: SceneSpec;
  /** Graded by the judge with this spec instead of a hand-written check. */
  spec?: Spec;
}

/** True when a scene has a turned box, so the agent needs to know rotate. */
const hasTurn = (s: SceneSpec) => s.objects.some((o) => o.parts.some((p) => p.yaw));

function benchmarkTask(id: string): TrialTask {
  const t = taskById(id);
  return { id, instruction: t.instruction, kind: t.kind, scene: t.scene, solved: t.solve(t.scene) };
}

export const trialId = (c: TrialConfig) => `${c.task}.${c.rep}.${c.mode}${c.seed ? `.${c.seed}` : ''}`;
const hiddenDir = (trialDir: string) => join(dirname(resolve(trialDir)), '.hidden');
const hiddenFile = (trialDir: string) => join(hiddenDir(trialDir), `${basename(trialDir)}.json`);
const attemptsFile = (trialDir: string) => join(hiddenDir(trialDir), `${basename(trialDir)}.attempts.jsonl`);

function writePng(path: string, image: Image): void {
  writeFileSync(path, encodePng({ width: image.width, height: image.height, bitDepth: 8, colorType: 6, data: image.data }));
}

function cameraPicture(source: string): Image {
  const frame = renderFrame(parseGFL(source), { width: PICTURE });
  return withGrid({ width: PICTURE, height: PICTURE, data: frame.color });
}

function writeFeedback(dir: string, mode: FeedbackMode, source: string, frameHalf: number): void {
  if (mode === 'render' || mode === 'reasons') writePng(join(dir, 'render.png'), cameraPicture(source));
  if (mode === 'views' || mode === 'sheet') {
    writePng(join(dir, 'views.png'), frameViews(parseGFL(source), { center: [0, 0, 0], half: frameHalf }, VIEW));
  }
}

/** The command an agent runs, written out in full so it works from any folder. */
export function checkCommand(cli: string, dir: string): string {
  return `node ${cli} eval check ${resolve(dir)}`;
}

export function taskText(config: TrialConfig, cli: string, dir: string, task: TrialTask = benchmarkTask(config.task)): { text: string; guide: string } {
  const repGuide = REP_GUIDES[config.rep];
  const base = hasTurn(task.scene) || hasTurn(task.solved) ? `${BASE_GUIDE}\n${ROTATE_GUIDE}` : BASE_GUIDE;
  const guide = [base, repGuide].filter(Boolean).join('\n\n');
  const sheet = config.mode === 'sheet' ? `\nSheet command: node ${cli} eval sheet ${resolve(dir)} <n>` : '';
  const text = `# Task

${task.instruction}

# How to work

- Edit only scene.gfl in this folder. Keep its spelling style (the way it writes numbers).
- To test, run: ${checkCommand(cli, dir)}
  ${config.mode === 'reasons' ? 'It prints PASS, FAIL with a list of what is still wrong, or the parse error if scene.gfl does not parse.' : 'It prints PASS or FAIL, or the parse error if scene.gfl does not parse. It says nothing else about why.'}
- You have at most ${MAX_CHECKS} checks. Stop as soon as one says PASS, or when no checks are left.
- Do not run any other command, write scripts, or render anything yourself, and do not open files outside this folder.
- ${feedbackText(config.mode, task.scene.frameHalf)}${task.kind === 'match' ? '\n- target.png is the picture to match, with the same 8 x 8 grid.' : ''}${sheet}

# The language

${guide}
`;
  return { text, guide };
}

export function setupTrial(runDir: string, config: TrialConfig, cli: string, task: TrialTask = benchmarkTask(config.task)): string {
  const id = trialId(config);
  const dir = join(runDir, id);
  if (existsSync(dir)) throw new Error(`${dir} already exists`);
  mkdirSync(dir, { recursive: true });
  mkdirSync(hiddenDir(dir), { recursive: true });

  const initialSource = encodeScene(task.scene, config.rep);
  const targetSource = encodeScene(task.solved, 'decimal');
  writeFileSync(join(dir, 'scene.gfl'), `${initialSource}\n`);
  const { text, guide } = taskText(config, cli, dir, task);
  writeFileSync(join(dir, 'TASK.md'), text);
  if (task.kind === 'match') writePng(join(dir, 'target.png'), cameraPicture(targetSource));
  writeFeedback(dir, config.mode, initialSource, task.scene.frameHalf);

  const hidden: Hidden = {
    ...config, id, initialSource, targetSource, spec: task.spec,
    promptTokens: { guide: countTokens(guide), scene: countTokens(initialSource), task: countTokens(text) },
  };
  writeFileSync(hiddenFile(dir), JSON.stringify(hidden, null, 2));
  writeFileSync(attemptsFile(dir), '');
  return dir;
}

export function readAttempts(trialDir: string): Attempt[] {
  const text = existsSync(attemptsFile(trialDir)) ? readFileSync(attemptsFile(trialDir), 'utf8') : '';
  return text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Attempt);
}

export function readHidden(trialDir: string): Hidden {
  return JSON.parse(readFileSync(hiddenFile(trialDir), 'utf8')) as Hidden;
}

/** Runs one check and returns what the agent is shown. */
export function checkTrial(trialDir: string): string {
  const hidden = readHidden(trialDir);
  const attempts = readAttempts(trialDir);
  if (attempts.some((a) => a.pass)) return 'PASS (already passed; stop here)';
  if (attempts.length >= MAX_CHECKS) return `No checks left (all ${MAX_CHECKS} used). Stop here.`;
  const frameHalf = hidden.spec ? hidden.spec.scale : taskById(hidden.task).scene.frameHalf;
  const source = readFileSync(join(trialDir, 'scene.gfl'), 'utf8');
  const attempt: Attempt = {
    n: attempts.length + 1, at: new Date().toISOString(), pass: false, reasons: [], source, tokens: countTokens(source),
  };
  let shown: string;
  try {
    const edited = parseGFL(source);
    const initial = parseGFL(hidden.initialSource);
    const target = parseGFL(hidden.targetSource);
    let explained: string;
    if (hidden.spec) {
      const verdict = judge(hidden.spec, edited, { initial, target });
      attempt.pass = verdict.pass;
      attempt.reasons = verdict.clauses.filter((c) => !c.pass).map((c) => `${c.clause}: ${c.detail}`);
      explained = verdictText(verdict);
    } else {
      const result = taskById(hidden.task).check(edited, initial, target);
      attempt.pass = result.pass;
      attempt.reasons = result.reasons;
      explained = ['FAIL', ...result.reasons.map((r) => `- ${r}`)].join('\n');
    }
    writeFeedback(trialDir, hidden.mode, source, frameHalf);
    shown = attempt.pass ? 'PASS' : hidden.mode === 'reasons' ? explained : 'FAIL';
  } catch (e) {
    if (!(e instanceof ParseError)) throw e;
    attempt.parseError = `${e.line}:${e.column}: ${e.message}`;
    shown = `FAIL: scene.gfl does not parse: ${attempt.parseError}`;
  }
  appendFileSync(attemptsFile(trialDir), `${JSON.stringify(attempt)}\n`);
  const left = MAX_CHECKS - attempt.n;
  return attempt.pass ? shown : `${shown} (${left} check${left === 1 ? '' : 's'} left)`;
}

/** Writes sheet.png for the sheet feedback mode. Does not count as a check. */
export function sheetTrial(trialDir: string, index: number): string {
  const hidden = readHidden(trialDir);
  if (hidden.mode !== 'sheet') return 'Sheets are not part of this trial.';
  const source = readFileSync(join(trialDir, 'scene.gfl'), 'utf8');
  try {
    const sheet = contactSheet(source, index, 64);
    writePng(join(trialDir, 'sheet.png'), sheet.image);
    appendFileSync(join(hiddenDir(trialDir), `${basename(trialDir)}.sheets.jsonl`), `${JSON.stringify({ at: new Date().toISOString(), index })}\n`);
    return `sheet.png: literal ${index} (${sheet.literal.text}, line ${sheet.literal.line}) extended by 0-7`;
  } catch (e) {
    if (e instanceof RangeError || e instanceof ParseError) return `No sheet: ${(e as Error).message}`;
    throw e;
  }
}
