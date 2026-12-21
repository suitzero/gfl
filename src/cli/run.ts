import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { parseGFL, ParseError } from '../gfl/parser';
import type { ASTNode } from '../gfl/types';
import { renderFrame, type Frame } from '../gfl/cpuRender';
import { colorPng, depthPng, materialPng, motionPng, normalPng } from './frameImages';

const USAGE = `Usage:
  gfl render <scene.gfl> --out <image.png> [--size 64] [--budget N] [--no-maps]
             [--time SECONDS] [--frames N] [--fps 30]

render writes <image>.png plus <image>.depth.png, .normal.png and .material.png.
With --frames it writes <image>_0000.png, <image>_0001.png, ... and adds .motion.png.`;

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

/** Runs the CLI and returns the exit code. */
export async function run(argv: string[], log = console.log, logError = console.error): Promise<number> {
  const [command, ...args] = argv;
  try {
    if (command === 'render') render(args, log);
    else if (command === undefined || command === '--help' || command === 'help') log(USAGE);
    else throw new UsageError(`Unknown command '${command}'\n\n${USAGE}`);
    return 0;
  } catch (e) {
    const { code } = e as NodeJS.ErrnoException;
    const expected = e instanceof UsageError || code?.startsWith('ERR_PARSE_ARGS') || code === 'ENOENT';
    logError(expected ? `gfl: ${(e as Error).message}` : e);
    return 1;
  }
}
