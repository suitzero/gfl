import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { parseGFL, ParseError } from '../gfl/parser';
import type { ASTNode } from '../gfl/types';
import { renderFrame, type Frame } from '../gfl/cpuRender';
import { colorPng, depthPng, materialPng, normalPng } from './frameImages';

const USAGE = `Usage:
  gfl render <scene.gfl> --out <image.png> [--size 64] [--budget N] [--no-maps]

render writes <image>.png plus <image>.depth.png, .normal.png and .material.png.`;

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

function writeFrame(frame: Frame, out: string, maps: boolean): string[] {
  const stem = out.replace(/\.png$/i, '');
  const files: [string, Buffer][] = [[`${stem}.png`, colorPng(frame)]];
  if (maps) {
    files.push(
      [`${stem}.depth.png`, depthPng(frame)],
      [`${stem}.normal.png`, normalPng(frame)],
      [`${stem}.material.png`, materialPng(frame)],
    );
  }
  mkdirSync(dirname(out), { recursive: true });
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
      'no-maps': { type: 'boolean' },
    },
  });
  if (positionals.length !== 1) throw new UsageError('render needs exactly one .gfl file');
  if (!values.out) throw new UsageError('render needs --out');
  const ast = loadProgram(positionals[0]);
  const frame = renderFrame(ast, {
    width: numberOption('size', values.size, 64, { min: 1, integer: true }),
    budget: numberOption('budget', values.budget, Infinity),
  });
  for (const path of writeFrame(frame, values.out, !values['no-maps'])) log(path);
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
