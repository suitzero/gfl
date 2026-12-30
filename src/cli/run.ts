import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { parseGFL, ParseError } from '../gfl/parser';
import type { ASTNode } from '../gfl/types';
import { GENERATE_DEFAULTS } from '../gfl/generate';
import { renderFrame, type Frame } from '../gfl/cpuRender';
import { colorPng, depthPng, materialPng, motionPng, normalPng } from './frameImages';
import { writeDataset } from './dataset';
import { encodePng } from './png';
import { codeStats, compactProgram, enclosingFrame } from '../gfl/compact';
import { contactSheet, frameViews, type Image } from '../gfl/views';
import { evalCommand } from '../eval/cli';
import { judgeCommand } from '../judge/cli';
import { vmCommand } from '../vm/cli';
import { mlCommand } from '../tensor/cli';
import { benchCommand } from '../bench/cli';
import { relCommand } from '../relational/cli';
import { budgetCommand } from '../inverse/budgetCli';
import { gamesCommand } from '../game/cli';
import { rulesCommand } from '../rules/cli';

const USAGE = `Usage:
  gfl render <scene.gfl> --out <image.png> [--size 64] [--budget N] [--no-maps]
             [--time SECONDS] [--frames N] [--fps 30]
  gfl compact <scene.gfl> [--size 64] [--pixels 0.5] [--plain]
  gfl views <scene.gfl> --out <image.png> [--size 128] [--time SECONDS]
  gfl sheet <scene.gfl> --out <image.png> [--literal 0] [--size 64] [--time SECONDS]
  gfl eval setup|check|sheet|report|baseline ...   (the edit benchmark; gfl eval help)
  gfl judge agree|adversary|loop|tasks|setup ...   (the render judge; gfl judge help)
  gfl vm [<scene.gfl>] [--workers 4] [--crash 1@0.5] ... | gfl vm bench --out <dir>   (the anytime VM; gfl vm help)
  gfl ml tasks|judge|check|adversary|setup|report|bench ...   (ML tasks for the judge; gfl ml help)
  gfl bench build|run|baseline|export|check|collect|report|estimate ...   (GFL-Spatial benchmark; gfl bench help)
  gfl rel solve|export|check|collect|texts ...   (relational GFL and its benchmark run; gfl rel help)
  gfl budget run|merge|check|score|targets ...   (photo → GFL under character budgets; gfl budget help)
  gfl games infer|merge|check ...   (recover tiny games from play; gfl games help)
  gfl rules list|task|run|sim|check ...   (small rule games written by agents; gfl rules help)
  gfl gen --n <pairs> --out <dir> [--seed 0] [--size 64] [--shard-size 1000]
          [--max-depth ${GENERATE_DEFAULTS.maxDepth}] [--max-nodes ${GENERATE_DEFAULTS.maxNodes}] [--workers <CPU count>]

render writes <image>.png plus <image>.depth.png, .normal.png and .material.png.
With --frames it writes <image>_0000.png, <image>_0001.png, ... and adds .motion.png.

compact prints the program with places as octree addresses (@digits) and lengths as
surreal numbers (~signs), each only as precise as a picture of --size pixels can show.

views writes top, front and side orthographic views of the program's frame and the
camera picture, each with an 8 x 8 numbered grid.

sheet writes eight renders of one ~ or @ literal (--literal counts them from 0), one
for each next octal digit 0-7: pick one and append that digit to the literal.

gen writes random (program, image) pairs as shard-*.tar.gz, each pair as .gfl, .png and
.txt (one hex digit per pixel), plus stats.json. The same options give the same shards.`;

/** A mistake in how the command was called; printed without a stack trace. */
class UsageError extends Error {}

export function numberOption(name: string, text: string | undefined, fallback: number, { min = 0, integer = false } = {}): number {
  if (text === undefined) return fallback;
  const value = Number(text);
  if (text.trim() === '' || !Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
    throw new UsageError(`--${name} must be ${integer ? 'a whole number' : 'a number'} of at least ${min}, got '${text}'`);
  }
  return value;
}

function loadProgram(path: string): ASTNode {
  const source = readFileSync(path, 'utf8');
  try {
    return parseGFL(source);
  } catch (e) {
    if (e instanceof ParseError) throw new UsageError(`${path}:${e.line}:${e.column}: ${e.message}`);
    throw e;
  }
}

function writeFrame(frame: Frame, stem: string, maps: boolean, sequence: boolean): string[] {
  const files: [string, Buffer][] = [[`${stem}.png`, colorPng(frame)]];
  if (maps) {
    files.push(
      [`${stem}.depth.png`, depthPng(frame)],
      [`${stem}.normal.png`, normalPng(frame)],
      [`${stem}.material.png`, materialPng(frame)],
    );
    if (sequence) files.push([`${stem}.motion.png`, motionPng(frame)]);
  }
  for (const [path, data] of files) writeFileSync(path, data);
  return files.map(([path]) => path);
}

function render(args: string[], log: (line: string) => void): void {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      size: { type: 'string' },
      budget: { type: 'string' },
      time: { type: 'string' },
      frames: { type: 'string' },
      fps: { type: 'string' },
      'no-maps': { type: 'boolean' },
    },
  });
  if (positionals.length !== 1) throw new UsageError('render needs exactly one .gfl file');
  if (!values.out) throw new UsageError('render needs --out');
  const ast = loadProgram(positionals[0]);
  const width = numberOption('size', values.size, 64, { min: 1, integer: true });
  const budget = numberOption('budget', values.budget, Infinity);
  const start = numberOption('time', values.time, 0);
  const frames = numberOption('frames', values.frames, 0, { min: 1, integer: true });
  const fps = numberOption('fps', values.fps, 30, { min: 0.001 });
  if (values.fps && !frames) throw new UsageError('--fps only makes sense with --frames');
  const maps = !values['no-maps'];
  const stem = values.out.replace(/\.png$/i, '');
  const at = (i: number) => start + i / fps;

  mkdirSync(dirname(stem), { recursive: true });
  for (let i = 0; i < Math.max(frames, 1); i++) {
    // The first frame has nothing before it, so it has no motion.
    const previousTime = maps && i > 0 ? at(i - 1) : undefined;
    const frame = renderFrame(ast, { width, budget, time: at(i), previousTime });
    const name = frames ? `${stem}_${String(i).padStart(4, '0')}` : stem;
    for (const path of writeFrame(frame, name, maps, frames > 0)) log(path);
  }
}

function loadSource(path: string): { source: string; ast: ASTNode } {
  return { source: readFileSync(path, 'utf8'), ast: loadProgram(path) };
}

function writeImage(path: string, image: Image): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, encodePng({ width: image.width, height: image.height, bitDepth: 8, colorType: 6, data: image.data }));
}

function oneFile(command: string, positionals: string[]): string {
  if (positionals.length !== 1) throw new UsageError(`${command} needs exactly one .gfl file`);
  return positionals[0];
}

function compact(args: string[], log: (line: string) => void): void {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: { size: { type: 'string' }, pixels: { type: 'string' }, plain: { type: 'boolean' } },
  });
  const { source, ast } = loadSource(oneFile('compact', positionals));
  const result = compactProgram(ast, {
    size: numberOption('size', values.size, 64, { min: 1, integer: true }),
    pixels: numberOption('pixels', values.pixels, 0.5, { min: 0.001 }),
    plainSigns: values.plain,
  });
  const before = codeStats(source);
  const after = codeStats(result.source);
  log(result.source);
  log(`; ${before.chars} -> ${after.chars} characters, numbers ${before.numberChars} -> ${after.numberChars}, `
    + `tolerance ${result.tolerance.toPrecision(3)} world units`);
}

function views(args: string[], log: (line: string) => void): void {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: { out: { type: 'string' }, size: { type: 'string' }, time: { type: 'string' } },
  });
  if (!values.out) throw new UsageError('views needs --out');
  const { ast } = loadSource(oneFile('views', positionals));
  const frame = enclosingFrame(ast);
  writeImage(values.out, frameViews(ast, frame, numberOption('size', values.size, 128, { min: 8, integer: true }), numberOption('time', values.time, 0)));
  log(`${values.out}: top, front, side (frame half ${frame.half}) and camera`);
}

function sheet(args: string[], log: (line: string) => void): void {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: { out: { type: 'string' }, literal: { type: 'string' }, size: { type: 'string' }, time: { type: 'string' } },
  });
  if (!values.out) throw new UsageError('sheet needs --out');
  const { source } = loadSource(oneFile('sheet', positionals));
  let result;
  try {
    result = contactSheet(source, numberOption('literal', values.literal, 0, { integer: true }),
      numberOption('size', values.size, 64, { min: 8, integer: true }), numberOption('time', values.time, 0));
  } catch (e) {
    if (e instanceof RangeError) throw new UsageError(e.message);
    throw e;
  }
  writeImage(values.out, result.image);
  log(`${values.out}: ${result.literal.text} at line ${result.literal.line}, column ${result.literal.column}, extended by 0-7`);
}

async function gen(args: string[], io: Io): Promise<number> {
  const { values } = parseArgs({
    args,
    options: Object.fromEntries(
      ['n', 'out', 'seed', 'size', 'shard-size', 'max-depth', 'max-nodes', 'workers'].map((name) => [name, { type: 'string' as const }]),
    ),
  });
  const text = (name: string) => values[name] as string | undefined;
  const count = (name: string, fallback: number, min = 1) => numberOption(name, text(name), fallback, { min, integer: true });
  const out = text('out');
  if (!text('n') || !out) throw new UsageError('gen needs --n and --out');
  const workers = count('workers', availableParallelism());
  if (workers > 1 && !io.workerFile) throw new Error('No worker file to start');

  const { stats, failures } = await writeDataset(
    {
      n: count('n', 0), out, seed: count('seed', 0, 0), size: count('size', 64), shardSize: count('shard-size', 1000),
      maxDepth: count('max-depth', GENERATE_DEFAULTS.maxDepth), maxNodes: count('max-nodes', GENERATE_DEFAULTS.maxNodes),
    },
    workers, io.workerFile ?? '', (done, total) => io.log(`shard ${done}/${total}`),
  );
  io.log(`${stats.pairs} pairs in ${stats.seconds} s: ${stats.pairsPerSecond} pairs/s with ${stats.workers} worker(s), `
    + `${stats.failures} failures, ${stats.distinctPrograms} distinct programs`);
  if (failures.length) io.logError(`gfl: ${failures.length} program(s) failed; see failures.json. First: ${failures[0].error}`);
  return failures.length ? 1 : 0;
}

export interface Io {
  log: (line: string) => void;
  logError: (line: unknown) => void;
  /** Script that answers shard numbers with `writeShard` results; needed for more than one worker. */
  workerFile?: string;
  /** Path of the CLI script, written into benchmark tasks as the command to run. */
  cliPath?: string;
}

/** Runs the CLI and returns the exit code. */
export async function run(argv: string[], options: Partial<Io> = {}): Promise<number> {
  const io: Io = { log: console.log, logError: console.error, ...options };
  const { log, logError } = io;
  const [command, ...args] = argv;
  try {
    if (command === 'gen') return await gen(args, io);
    if (command === 'eval') return evalCommand(args, log, io.cliPath ?? process.argv[1]);
    if (command === 'judge') return judgeCommand(args, log, io.cliPath ?? process.argv[1]);
    if (command === 'vm') return await vmCommand(args, log, io.workerFile);
    if (command === 'ml') return await mlCommand(args, log, io.workerFile);
    if (command === 'bench') return await benchCommand(args, log, io.cliPath ?? process.argv[1]);
    if (command === 'rel') return relCommand(args, log, io.cliPath ?? process.argv[1]);
    if (command === 'budget') return budgetCommand(args, log);
    if (command === 'games') return gamesCommand(args, log);
    if (command === 'rules') return await rulesCommand(args, log, io.cliPath ?? process.argv[1]);
    if (command === 'render') render(args, log);
    else if (command === 'compact') compact(args, log);
    else if (command === 'views') views(args, log);
    else if (command === 'sheet') sheet(args, log);
    else if (command === undefined || command === '--help' || command === 'help') log(USAGE);
    else throw new UsageError(`Unknown command '${command}'\n\n${USAGE}`);
    return 0;
  } catch (e) {
    const { code } = e as NodeJS.ErrnoException;
    const expected = e instanceof UsageError || command === 'rules' || code?.startsWith('ERR_PARSE_ARGS') || code === 'ENOENT' || code === 'EEXIST';
    logError(expected ? `gfl: ${(e as Error).message}` : e);
    return 1;
  }
}
