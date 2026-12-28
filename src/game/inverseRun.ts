/**
 * The inverse task, end to end: an agent watches a hidden cart being played
 * on runs of buttons it chose, recovers carts (infer.ts), and each budget's
 * best cart is scored on runs of buttons it never saw, against the hidden
 * cart, frame by frame with the reference renderer.
 */
import { parseCart, type Input } from './cart';
import { CARTS, cartChars, type CartInfo } from './carts';
import { compareCarts, randomInputs } from './play';
import { bestUnder, infer, watch, type Rule } from './infer';
import { gflChars } from '../inverse/charCount';

export const GAME_BUDGETS: readonly number[] = [100, 150, 200, 300, 400, 500, 600, 800];

export interface GameEntry {
  budget: number;
  chars: number;
  source: string;
  /** Mean frame error on the agent's own runs (fast drawing, every 3rd frame). */
  trainError: number;
  /** Mean and worst frame error on the held-out runs, reference renderer. */
  heldError: number;
  heldMax: number;
  /** Rule kind of each coordinate in the cart, object by object. */
  rules: string[];
  carried: boolean;
}

export interface GameResult {
  id: string;
  name: string;
  knownChars: number;
  /** Objects the agent saw. */
  objects: number;
  entries: GameEntry[];
  /** Error of a cart that draws only the backdrop, for scale. */
  backdropOnly: number;
}

export interface InverseSettings {
  trainSeeds: number[];
  heldSeeds: number[];
  frames: number;
  size: number;
  budgets: number[];
}

export const INVERSE_DEFAULTS: InverseSettings = { trainSeeds: [1, 2, 3], heldSeeds: [101, 102], frames: 480, size: 48, budgets: [...GAME_BUDGETS] };

const runsFor = (seeds: number[], frames: number): Input[][] => seeds.map((s) => randomInputs(frames, s));

export function inverseCart(info: CartInfo, settings: InverseSettings = INVERSE_DEFAULTS): GameResult {
  const hidden = parseCart(info.source);
  const play = watch(hidden, runsFor(settings.trainSeeds, settings.frames), settings.size);
  const result = infer(play);
  const held = runsFor(settings.heldSeeds, settings.frames);
  const entries: GameEntry[] = [];
  let lastSource = '';
  let last: GameEntry | null = null;
  for (const budget of settings.budgets) {
    const best = bestUnder(result.path, budget);
    if (!best) continue;
    if (best.source === lastSource && last) {
      entries.push({ ...last, budget, carried: true });
      continue;
    }
    const cmp = compareCarts(hidden, parseCart(best.source), held, settings.size, 'reference');
    const rules = best.model.objects.flatMap((o) => [o.x.kind, o.y.kind, ...(o.grow ? ['count'] : [])]);
    last = { budget, chars: best.chars, source: best.source, trainError: best.trainError, heldError: cmp.meanError, heldMax: cmp.maxError, rules, carried: false };
    lastSource = best.source;
    entries.push(last);
  }
  const backdrop = result.path[0];
  return {
    id: info.id, name: info.name, knownChars: cartChars(info), objects: result.seen.tracks.length, entries,
    backdropOnly: compareCarts(hidden, parseCart(backdrop.source), held, settings.size, 'reference').meanError,
  };
}

export interface InverseResults {
  version: 1;
  settings: InverseSettings;
  carts: GameResult[];
}

export function runInverse(ids?: string[], settings: InverseSettings = INVERSE_DEFAULTS, log: (s: string) => void = () => {}): InverseResults {
  const carts = (ids ? CARTS.filter((c) => ids.includes(c.id)) : CARTS).map((info) => {
    const t = Date.now();
    const r = inverseCart(info, settings);
    log(`${info.id}: ${r.objects} objects seen, ${((Date.now() - t) / 1000).toFixed(0)} s`);
    for (const e of r.entries) log(`  ≤${e.budget}: ${e.chars} chars, held-out error ${(e.heldError * 100).toFixed(1)}% [${e.rules.join(' ')}]${e.carried ? ' (carried)' : ''}`);
    return r;
  });
  return { version: 1, settings, carts };
}

/** Throws unless every entry is a cart that parses, fits its budget and has the length the file says. */
export function checkInverse(results: InverseResults): number {
  let n = 0;
  for (const c of results.carts) {
    for (const e of c.entries) {
      parseCart(e.source);
      const chars = gflChars(e.source);
      if (chars !== e.chars || chars > e.budget) throw new Error(`${c.id} @${e.budget}: ${chars} characters`);
      n++;
    }
  }
  return n;
}

export type { Rule };
