/**
 * Choosing how to play. The agent that recovers carts (infer.ts) learns only
 * from the runs it watches, and how those runs are spent matters: random
 * presses in three short runs, one long random run, or one long run where the
 * agent picks its own buttons as it goes.
 *
 * The picking agent plays blind for a warm-up, finds which object its buttons
 * move (an object whose x fits the "moved by two buttons" rule), and from then
 * on steers that object toward whichever other moving object is nearest above
 * or below it: it looks for contact, since contact is where the rules it cannot
 * see yet happen (a ball caught, a block hit, a bar that grows). One decision in
 * five is still random, so the button rule keeps being tested.
 *
 * The budget is the same for every way of playing: the same number of frames.
 */
import { stepCart, type Cart, type Input } from './cart';
import { CARTS, type CartInfo } from './carts';
import { parseCart } from './cart';
import { compareCarts, drawCartFrame, randomInputs } from './play';
import { viewFrame, trackBlobs, type Blob } from './perceive';
import { bestUnder, fitCoordinate, infer, watch, type Play } from './infer';
import { gflChars } from '../inverse/charCount';

export type Strategy = 'random-short' | 'random-long' | 'seek';
export const STRATEGIES: readonly Strategy[] = ['random-short', 'random-long', 'seek'];

export interface PlaySettings {
  /** Frames the agent may watch, in all. */
  frames: number;
  /** Short runs for random-short. */
  shortRuns: number;
  warmup: number;
  size: number;
  budget: number;
  /** Held-out runs: random presses, as long as the long run. */
  heldSeeds: number[];
}

export const PLAY_DEFAULTS: PlaySettings = { frames: 1440, shortRuns: 3, warmup: 240, size: 48, budget: 800, heldSeeds: [101, 102] };

const STRETCH = 6;

/** Plays a hidden cart, choosing each stretch of buttons from what is on screen. */
export function playSeeking(hidden: Cart, frames: number, size: number, seed: number, warmup: number): Play & { controlled: number | null } {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const randomHeld = (): Input => {
    const held: Input = {};
    for (const b of ['L', 'R', 'A'] as const) if (rnd() < 0.35) held[b] = true;
    if (held.L && held.R) delete held[rnd() < 0.5 ? 'L' : 'R'];
    return held;
  };
  let state = hidden.start.slice();
  const pictures: Uint8ClampedArray[] = [];
  const inputs: Input[] = [];
  let held: Input = {};
  let control: { color: number; plus: 'L' | 'R'; minus: 'L' | 'R' } | null = null;
  let movers = new Set<number>();
  let ownX = 0;
  for (let k = 0; k <= frames; k++) {
    pictures.push(drawCartFrame(hidden, state, k, size, 'fast'));
    if (k === frames) break;
    if (k === warmup) {
      // Which object do the buttons move? Fit the button rule to every object's x seen so far.
      const tracks = trackBlobs(pictures.map((p) => viewFrame(p, size)));
      let best = Infinity;
      for (const t of tracks) {
        const values = Float64Array.from(t.seen, (b) => (b && !b.clipped ? b.x : NaN));
        const xs = [...values].filter((v) => !Number.isNaN(v));
        if (xs.length > 20 && Math.max(...xs) - Math.min(...xs) > 0.15) movers.add(t.color);
        const fit = fitCoordinate({ inputs: [inputs.slice()], values: [values] }).find((f) => f.rule.kind === 'drive');
        if (fit && fit.rule.kind === 'drive' && fit.error < 0.05 && fit.error < best) {
          best = fit.error;
          control = { color: t.color, plus: fit.rule.plus as 'L' | 'R', minus: fit.rule.minus as 'L' | 'R' };
          ownX = xs[xs.length - 1] ?? 0;
        }
      }
      if (control) movers.delete(control.color);
      if (!movers.size) movers = new Set();
    }
    if (k % STRETCH === 0) {
      held = randomHeld();
      if (control && k >= warmup && movers.size && rnd() >= 0.2) {
        const view = viewFrame(pictures[k], size);
        const mine = view.blobs.filter((b) => b.color === control!.color).sort((a, b) => Math.abs(a.x - ownX) - Math.abs(b.x - ownX))[0];
        if (mine) ownX = mine.x;
        const others = view.blobs.filter((b) => movers.has(b.color) && !b.clipped);
        // The object to meet: the one nearest in height, which is the one about to arrive or leave.
        const target: Blob | undefined = others.sort((a, b) => Math.abs(a.y - (mine?.y ?? 0)) - Math.abs(b.y - (mine?.y ?? 0)))[0];
        if (target) {
          delete held.L; delete held.R;
          if (target.x > ownX + 0.05) held[control.plus] = true;
          else if (target.x < ownX - 0.05) held[control.minus] = true;
        }
      }
    }
    inputs.push({ ...held });
    state = stepCart(hidden, state, held, k);
  }
  return { inputs: [inputs], frames: [pictures], size, controlled: control ? (control as { color: number }).color : null };
}

/** The runs a strategy watches, for one cart. */
export function playFor(hidden: Cart, strategy: Strategy, settings: PlaySettings = PLAY_DEFAULTS): Play {
  if (strategy === 'random-short') {
    const n = settings.shortRuns, len = Math.floor(settings.frames / n);
    return watch(hidden, Array.from({ length: n }, (_, i) => randomInputs(len, i + 1)), settings.size);
  }
  if (strategy === 'random-long') return watch(hidden, [randomInputs(settings.frames, 1)], settings.size);
  const p = playSeeking(hidden, settings.frames, settings.size, 1, settings.warmup);
  return { inputs: p.inputs, frames: p.frames, size: p.size };
}

export interface StrategyResult {
  strategy: Strategy;
  chars: number;
  source: string;
  trainError: number;
  heldError: number;
  heldMax: number;
  /** The hidden cart's score (its last number) summed over the runs it watched, read only to report how much happened; null for a cart with no score. */
  hits: number | null;
  rules: string[];
}

export interface CartPlayResult {
  id: string;
  name: string;
  results: StrategyResult[];
}

export function comparePlay(info: CartInfo, settings: PlaySettings = PLAY_DEFAULTS, log: (s: string) => void = () => {}): CartPlayResult {
  const hidden = parseCart(info.source);
  const held = settings.heldSeeds.map((s) => randomInputs(settings.frames, s));
  const results = STRATEGIES.map((strategy) => {
    const t = Date.now();
    const play = playFor(hidden, strategy, settings);
    const inferred = infer(play);
    const best = bestUnder(inferred.path, settings.budget)!;
    const cmp = compareCarts(hidden, parseCart(best.source), held, settings.size, 'reference');
    // How much happened in the runs it watched, by the hidden cart's own score (its last number).
    const scored = !/^No buttons/.test(info.controls);
    let hits: number | null = scored ? 0 : null;
    if (scored) for (const run of play.inputs) {
      let st = hidden.start.slice();
      run.forEach((inp, k) => { st = stepCart(hidden, st, inp, k); });
      hits! += st[st.length - 1];
    }
    const r: StrategyResult = {
      strategy, chars: gflChars(best.source), source: best.source, trainError: best.trainError,
      heldError: cmp.meanError, heldMax: cmp.maxError, hits,
      rules: best.model.objects.flatMap((o) => [o.x.kind, o.y.kind, ...(o.grow ? ['count'] : [])]),
    };
    log(`${info.id} ${strategy}: ${r.chars} chars, held-out ${(r.heldError * 100).toFixed(2)}%, hits seen ${hits} [${r.rules.join(' ')}] ${((Date.now() - t) / 1000).toFixed(0)} s`);
    return r;
  });
  return { id: info.id, name: info.name, results };
}

export interface PlayResults {
  version: 1;
  settings: PlaySettings;
  carts: CartPlayResult[];
}

export function runPlayCompare(ids?: string[], settings: PlaySettings = PLAY_DEFAULTS, log: (s: string) => void = () => {}): PlayResults {
  const carts = (ids ? CARTS.filter((c) => ids.includes(c.id)) : CARTS).map((info) => comparePlay(info, settings, log));
  return { version: 1, settings, carts };
}

/** Throws unless every entry parses as a cart within the budget. */
export function checkPlay(results: PlayResults): number {
  let n = 0;
  for (const c of results.carts) for (const r of c.results) {
    parseCart(r.source);
    if (gflChars(r.source) !== r.chars || r.chars > results.settings.budget) throw new Error(`${c.id} ${r.strategy}: ${r.chars} characters`);
    n++;
  }
  return n;
}
