/**
 * GFL-Spatial in relational form: the same tasks, pictures and judge, with
 * the scene written as relations and the agent answering in relations. An
 * answer is solved into an ordinary scene and graded exactly like a
 * coordinate answer, so the two syntaxes can be compared task by task.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { encodeScene } from '../eval/scenes';
import { gradeAnswer, type Graded } from '../bench/grade';
import { MAX_ANSWERS, pictureOf, png, referenceSource, type Setting } from '../bench/prompt';
import { rowOf, type AnswerRecord, type ResultRow } from '../bench/run';
import type { BenchFile, BenchTask } from '../bench/suite';
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { colorToPaletteIndex } from '../gfl/palette';
import { compileRelational, direction, encodeRelational, GRID, RelationError, type Note } from './rgfl';

export const REL_GUIDE = `Relational GFL: you say how objects stand; a solver works out the coordinates.
- (scene ...) holds one (camera :position [x y z] :fov degrees), one (floor color :y height) and the objects. The camera looks at the origin; y is up.
- (ball color :radius r ...) and (box color :size [hx hy hz] ...); :size is HALF the width, height and depth. Each object has its own color, and other lines name it by that color.
- What holds it up: :on floor, :on <box color> (resting on that box's top), or :height y (world height of its center, for an object in the air). The solver keeps it exactly on its support.
- Where it is, one of:
  - :at [x y]: the point in the picture where it stands, the middle of its base on its support (for an object in the air, its center), in grid units, x from 0 (left edge) to 8 (right), y from 0 (top) to 8 (bottom), a little past an edge for an object cut off by the frame. Cell 3 spans 3 to 4.
  - :left-of / :right-of <color> (beside it in the picture), :in-front-of <color> (nearer the camera), :behind <color> (straight behind it along the line of sight, hidden by it). Touching; :gap g adds g world units.
  An object :on a box with no place is centered on its top.
- Boxes: :turn degrees (counter-clockwise seen from above; 0 has the box's x side along world x), :turn across (long sides run straight across the picture) or :turn along (long sides point into the picture).
- :fill f scales an object so its height is share f of the picture height, keeping its center (a ball with :fill needs no :radius).`;

export const REL_SYSTEM = `You edit 3D scenes written in Relational GFL, a small language. You will get a scene, an instruction or a target picture, and a picture of the scene now. Answer with the whole edited program.

${REL_GUIDE}`;

const ANSWER_RULE = 'Keep every object\'s color: objects are told apart by color. Write the program in Relational GFL as above.';

export const relStart = (t: BenchTask) => encodeRelational(t.scene);
export const relReference = (t: BenchTask) => encodeRelational(t.solved);

/** The program in an answer: the last fenced block that holds a scene, or the whole answer if it is one. */
export function extractRelational(answer: string): string | null {
  const blocks = [...answer.matchAll(/```[a-zA-Z-]*\s*\n([\s\S]*?)```/g)].map((m) => m[1]).filter((b) => b.includes('(scene'));
  if (blocks.length) return blocks[blocks.length - 1].trim();
  const at = answer.indexOf('(scene');
  return at < 0 ? null : answer.slice(at).trim();
}

export interface RelGraded extends Graded {
  /** The coordinate program the relations solved to. */
  solved?: string;
  warnings?: Note[];
}

export function gradeRelational(task: BenchTask, answer: string): RelGraded {
  const program = extractRelational(answer);
  if (program === null) return { pass: false, failure: 'no-program', failed: [], reasons: [], noProgram: true, score: 0 };
  let solved;
  try {
    solved = compileRelational(program, task.scene.id, task.scene.frameHalf);
  } catch (e) {
    if (!(e instanceof RelationError)) return { pass: false, failure: 'invalid', failed: [], reasons: [], parseError: (e as Error).message, score: 0, program };
    return { pass: false, failure: 'invalid', failed: [], reasons: [], parseError: e.message, score: 0, program };
  }
  const coordinate = encodeScene(solved.scene, 'decimal');
  const g = gradeAnswer(task, `\`\`\`gfl\n${coordinate}\n\`\`\``);
  return { ...g, program, solved: coordinate, warnings: solved.warnings };
}

// ---------------------------------------------------------------------------
// Agent folders, as `gfl bench export / check / collect` but relational

interface FolderMeta {
  bench: string;
  split: BenchFile['split'];
  setting: Setting;
  task: BenchTask;
  /** 'plain': FAIL and a picture, as the coordinate benchmark. 'lines': also the solver's per-line notes. */
  feedback: 'plain' | 'lines';
}

const hiddenDir = (taskDir: string) => join(dirname(resolve(taskDir)), '.hidden');
const metaFile = (taskDir: string) => join(hiddenDir(taskDir), `${basename(taskDir)}.json`);
const attemptsFile = (taskDir: string) => join(hiddenDir(taskDir), `${basename(taskDir)}.attempts.jsonl`);

export function relPromptText(t: BenchTask, answerHow: string): string {
  const goal = t.kind === 'match' ? `${t.instruction} Nothing else tells you where things should go.` : t.instruction;
  return `${REL_SYSTEM}

# Task

${goal}

# The scene now

\`\`\`gfl
${relStart(t)}
\`\`\`

start.png is the camera picture of this scene with an 8 x 8 grid (columns and rows numbered 0 to 7).${t.kind === 'match' ? ' target.png has the same grid.' : ''}

# Answer

${answerHow} ${ANSWER_RULE}`;
}

export function exportRelFolders(file: BenchFile, dir: string, setting: Setting, cli: string, tasks: BenchTask[], feedback: FolderMeta['feedback'] = 'lines'): string[] {
  return tasks.map((task) => {
    const taskDir = join(dir, task.id);
    if (existsSync(taskDir)) throw new Error(`${taskDir} already exists`);
    mkdirSync(taskDir, { recursive: true });
    mkdirSync(hiddenDir(taskDir), { recursive: true });
    const check = `node ${resolve(cli)} rel check ${resolve(taskDir)}`;
    const how = setting === 'single'
      ? 'Write your answer to ANSWER.md in this folder: the whole edited program in one ```gfl code block. You get one answer and no check.'
      : `Write your answer to ANSWER.md in this folder: the whole edited program in one \`\`\`gfl code block. Then run: ${check}\nIt prints PASS, or FAIL and draws your program's camera picture to feedback.png (same grid)${feedback === 'lines' ? ', with any notes the solver has on your lines' : ''}. You have ${MAX_ANSWERS} answers in all; stop at PASS or when none are left.`;
    const rules = setting === 'single'
      ? 'Rules: use only the Read and Write tools, on files in this folder. Do not run commands or write scripts: work it out yourself.'
      : 'Rules: use only the Read and Write tools on files in this folder, and the check command above. Do not run other commands or write scripts: work it out yourself.';
    writeFileSync(join(taskDir, 'PROMPT.md'), `${relPromptText(task, how)}\n\n${rules}\n`);
    writeFileSync(join(taskDir, 'start.png'), png(pictureOf(encodeScene(task.scene, 'decimal'))));
    if (task.kind === 'match') writeFileSync(join(taskDir, 'target.png'), png(pictureOf(referenceSource(task))));
    const meta: FolderMeta = { bench: file.bench, split: file.split, setting, task, feedback };
    writeFileSync(metaFile(taskDir), JSON.stringify(meta));
    writeFileSync(attemptsFile(taskDir), '');
    return taskDir;
  });
}

const record = (n: number, g: RelGraded): AnswerRecord => ({
  n, pass: g.pass, failure: g.failure, failed: g.failed, reasons: g.reasons, parseError: g.parseError, program: g.program,
});

function readAttempts(taskDir: string): AnswerRecord[] {
  const p = attemptsFile(taskDir);
  return existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AnswerRecord) : [];
}

export function checkRelFolder(taskDir: string): string {
  const meta = JSON.parse(readFileSync(metaFile(taskDir), 'utf8')) as FolderMeta;
  if (meta.setting !== 'feedback') return 'This task has no checks: write ANSWER.md and stop.';
  const attempts = readAttempts(taskDir);
  if (attempts.some((a) => a.pass)) return 'PASS (already passed; stop here)';
  if (attempts.length >= MAX_ANSWERS) return `No answers left (all ${MAX_ANSWERS} used). Stop here.`;
  const answerPath = join(taskDir, 'ANSWER.md');
  const g = gradeRelational(meta.task, existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : '');
  const n = attempts.length + 1;
  appendFileSync(attemptsFile(taskDir), `${JSON.stringify(record(n, g))}\n`);
  if (g.pass) return 'PASS';
  const left = `${MAX_ANSWERS - n} answer${MAX_ANSWERS - n === 1 ? '' : 's'} left. Write the whole program again to ANSWER.md and run the check.`;
  if (g.noProgram) return `FAIL: no program was found in ANSWER.md. ${left}`;
  if (g.parseError) return `FAIL: the program does not solve:\n${g.parseError}\n${left}`;
  if (g.solved) writeFileSync(join(taskDir, 'feedback.png'), png(pictureOf(g.solved)));
  const lineNotes = meta.feedback === 'lines' ? [...(g.warnings ?? []), ...(meta.task.kind === 'match' ? pictureNotes(meta.task, g.program!, g.solved!) : [])] : [];
  const notes = lineNotes.length ? `\nNotes by line:\n${lineNotes.sort((a, b) => a.line - b.line).map((w) => `line ${w.line}: ${w.message}`).join('\n')}` : '';
  return `FAIL. feedback.png is the camera picture of your program, with the same grid.${notes}\n${left}`;
}

export function collectRelFolders(dir: string, model: string, out: string): ResultRow[] {
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, '');
  const rows: ResultRow[] = [];
  for (const name of readdirSync(dir).sort()) {
    const taskDir = join(dir, name);
    if (name.startsWith('.') || !existsSync(metaFile(taskDir))) continue;
    const meta = JSON.parse(readFileSync(metaFile(taskDir), 'utf8')) as FolderMeta;
    const answerPath = join(taskDir, 'ANSWER.md');
    let answers = meta.setting === 'feedback' ? readAttempts(taskDir) : [];
    if (!answers.length) answers = [record(1, gradeRelational(meta.task, existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : ''))];
    const row = rowOf({ bench: meta.bench, split: meta.split } as BenchFile, model, meta.setting, meta.task, answers);
    rows.push(row);
    appendFileSync(out, `${JSON.stringify(row)}\n`);
  }
  return rows;
}

const NOTE_SIZE = 96;

/**
 * Per-line notes for a picture task: for each object whose pixels sit in the wrong
 * place against the target, its line and which way to move it in the picture.
 * This is the line-by-line grading the relational form makes possible: every
 * object is one line, and :at is in the same units as the note.
 */
export function pictureNotes(task: BenchTask, program: string, solved: string): Note[] {
  const mine = renderFrame(parseGFL(solved), { width: NOTE_SIZE }).material;
  const want = renderFrame(parseGFL(referenceSource(task)), { width: NOTE_SIZE }).material;
  const lines = program.split('\n');
  const notes: Note[] = [];
  for (const o of task.solved.objects) {
    const m = colorToPaletteIndex(o.color);
    const stats = (mat: Uint8Array | Int32Array | number[]) => {
      let n = 0; let x = 0; let y = 0;
      for (let i = 0; i < mat.length; i++) if (mat[i] === m) { n++; x += i % NOTE_SIZE; y += Math.floor(i / NOTE_SIZE); }
      return n ? { n, at: [((x / n + 0.5) / NOTE_SIZE) * GRID, ((y / n + 0.5) / NOTE_SIZE) * GRID] as [number, number] } : { n: 0, at: null };
    };
    const a = stats(mine as unknown as number[]);
    const b = stats(want as unknown as number[]);
    let inter = 0; let union = 0;
    for (let i = 0; i < mine.length; i++) {
      const p = mine[i] === m; const q = want[i] === m;
      if (p && q) inter++;
      if (p || q) union++;
    }
    const iou = union ? inter / union : 1;
    if (iou >= 0.8) continue;
    const line = lines.findIndex((l) => new RegExp(`\\((ball|box)\\s+${o.color}(\\s|\\))`).test(l)) + 1;
    if (!line) continue;
    if (!a.at || !b.at) {
      notes.push({ line, message: a.at ? `the ${o.color} object should not show in the picture (overlap ${iou.toFixed(2)})` : `the ${o.color} object does not show in your picture but does in the target` });
      continue;
    }
    const size = b.n / a.n;
    const sizeNote = size > 1.3 ? '; in the target it covers more of the picture (nearer the camera, or turned)' : size < 0.77 ? '; in the target it covers less of the picture (farther away, partly hidden, or turned)' : '';
    notes.push({ line, message: `the ${o.color} object's pixels overlap the target's by ${iou.toFixed(2)}: ${direction(a.at, b.at)}${sizeNote}` });
  }
  return notes;
}

/** The task and answer of every folder in a run, for tools that work on finished answers. */
export function readRelFolders(dir: string): { task: BenchTask; answer: string }[] {
  return readdirSync(dir).sort().filter((n) => !n.startsWith('.') && existsSync(metaFile(join(dir, n)))).map((n) => {
    const taskDir = join(dir, n);
    const meta = JSON.parse(readFileSync(metaFile(taskDir), 'utf8')) as FolderMeta;
    const answerPath = join(taskDir, 'ANSWER.md');
    return { task: meta.task, answer: existsSync(answerPath) ? readFileSync(answerPath, 'utf8') : '' };
  });
}
