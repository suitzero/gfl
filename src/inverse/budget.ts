/**
 * Photo → GFL under a character budget.
 *
 * For each budget (100, 200, 300 ... characters), the photo search looks for
 * the program that looks most like the target without its minified source
 * (charCount.ts) going over the budget. Every entry is then checked the hard
 * way: its text is parsed by the reference parser, rendered by the reference
 * CPU renderer at the judge's size, and scored against the target there. The
 * search's own fast score is never the reported one.
 *
 * Budgets are run from small to large, and each run also starts from the best
 * program found under the budget below it, like an anytime algorithm: a bigger
 * budget refines a smaller answer. The entry for a budget is the best checked
 * program that fits, so error never rises as the budget grows.
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { JUDGE_SIZE } from '../judge/judge';
import { PhotoSearch, sceneFromProgram, SEARCH_DEFAULTS, type SearchScene } from './photoSearch';
import { shortLength, shortProgram } from './shortScene';
import { gflChars } from './charCount';

export const BUDGETS: readonly number[] = [60, 100, 150, 200, 300, 400, 600, 800];
/** Size the search scores candidates at. */
export const BUDGET_SEARCH_SIZE = 48;
/** Size entries are checked at: the render judge's. */
export const VERIFY_SIZE = JUDGE_SIZE;

export interface BudgetSearchOptions {
  maxChars: number;
  digits?: number;
  seed?: number;
  start?: SearchScene;
}

/** A photo search that never accepts a program longer than `maxChars`. */
export function budgetSearch(target: Float32Array, size: number, o: BudgetSearchOptions): PhotoSearch {
  const digits = o.digits ?? 2;
  return new PhotoSearch(target, size, {
    maxChars: o.maxChars,
    measure: (scene) => shortLength(scene, digits),
    digits,
    seed: o.seed ?? 1,
    start: o.start,
    // The budget does the limiting; a tiny per-shape cost still drops shapes that do nothing.
    lambda: 0.00002,
    maxShapes: 40,
  });
}

/**
 * Runs a search for a fixed number of rounds (or until it stops), on a clock
 * that ticks once per round, so results are the same on every machine.
 */
export function runRounds(search: PhotoSearch, rounds: number): void {
  let clock = 0;
  for (let i = 0; i < rounds; i++) if (!search.step(0, () => clock++)) break;
}

export interface Checked {
  /** Minified source, exactly what was counted. */
  source: string;
  chars: number;
  /** Root mean square error of the reference render against the target, 0..1 of full scale. */
  rms: number;
}

/** Root mean square error between two RGB images (0..255), as a fraction of full scale. */
export function rmsError(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum / a.length) / 255;
}

/** RGB (3 per pixel) of a program's reference render. Throws if the program does not parse. */
export function referenceRGB(source: string, size: number): Float32Array {
  const frame = renderFrame(parseGFL(source), { width: size });
  const out = new Float32Array(size * size * 3);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = frame.color[i * 4 + c];
  return out;
}

/** Parses, counts, renders and scores a program the way the budget table does. */
export function checkEntry(source: string, verifyTarget: Float32Array, size = VERIFY_SIZE): Checked {
  const chars = gflChars(source);
  return { source, chars, rms: rmsError(referenceRGB(source, size), verifyTarget) };
}

export interface BudgetEntry extends Checked {
  budget: number;
  /** Shapes in the program, counting the backdrop. */
  shapes: number;
  /** Decimals the winning run rounded to. */
  digits: number;
  /** True when no run under this budget beat the entry of a smaller budget, so that program is reused. */
  carried: boolean;
  /** Search runs tried under this budget. */
  runs: number;
}

export interface SweepOptions {
  budgets?: readonly number[];
  seeds?: readonly number[];
  digits?: readonly number[];
  rounds?: number;
  searchSize?: number;
  verifySize?: number;
  /** Called after each budget, for progress output. */
  onEntry?: (entry: BudgetEntry) => void;
}

export interface SweepResult {
  entries: BudgetEntry[];
  /** The plain photo search with its default length penalty and no character cap, for reference. */
  free: Checked & { shapes: number };
}

const countShapes = (s: SearchScene) => s.shapes.length + (s.backdrop ? 1 : 0);

/** Runs every budget on one target. `paint(size)` gives the target at any size. */
export function budgetSweep(paint: (size: number) => Float32Array, options: SweepOptions = {}): SweepResult {
  const budgets = [...(options.budgets ?? BUDGETS)].sort((a, b) => a - b);
  const seeds = options.seeds ?? [1, 2];
  const digitsList = options.digits ?? [1, 2];
  const rounds = options.rounds ?? 1500;
  const searchSize = options.searchSize ?? BUDGET_SEARCH_SIZE;
  const verifySize = options.verifySize ?? VERIFY_SIZE;
  const target = paint(searchSize);
  const verifyTarget = paint(verifySize);

  const entries: BudgetEntry[] = [];
  type Best = { checked: Checked; scene: SearchScene; digits: number };
  let best = null as Best | null;
  for (const budget of budgets) {
    const runs: { scene: SearchScene; digits: number }[] = [];
    for (const digits of digitsList) {
      for (const seed of seeds) {
        const search = budgetSearch(target, searchSize, { maxChars: budget, digits, seed });
        runRounds(search, rounds);
        runs.push({ scene: search.scene, digits });
      }
    }
    if (best) {
      const search = budgetSearch(target, searchSize, { maxChars: budget, digits: best.digits, seed: 7, start: best.scene });
      runRounds(search, rounds);
      runs.push({ scene: search.scene, digits: best.digits });
    }
    let improved = false;
    for (const run of runs) {
      const source = shortProgram(run.scene, run.digits);
      if (!source) continue;
      const checked = checkEntry(source, verifyTarget, verifySize);
      if (checked.chars > budget) throw new Error(`A run went over its budget: ${checked.chars} > ${budget}`);
      if (!best || checked.rms < best.checked.rms) {
        best = { checked, scene: run.scene, digits: run.digits };
        improved = true;
      }
    }
    if (!best) continue;
    const entry: BudgetEntry = {
      budget, ...best.checked, shapes: countShapes(best.scene), digits: best.digits, carried: !improved, runs: runs.length,
    };
    entries.push(entry);
    options.onEntry?.(entry);
  }

  const free = new PhotoSearch(target, searchSize, { seed: 1, lambda: SEARCH_DEFAULTS.lambda, maxShapes: SEARCH_DEFAULTS.maxShapes });
  runRounds(free, rounds);
  const freeSource = shortProgram(free.scene);
  return { entries, free: { ...checkEntry(freeSource, verifyTarget, verifySize), shapes: countShapes(free.scene) } };
}

/** The scene an entry's program describes, for drawing it quickly on a page. */
export const entryScene = (source: string): SearchScene => sceneFromProgram(parseGFL(source));
