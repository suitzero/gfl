/**
 * Grades an agent's version of a rule game against the reference in games.ts:
 * a GFL cart (with a table saying which buttons each move holds), a Python
 * module, and the agent's answers to the designer's questions.
 */
import { spawnSync } from 'node:child_process';
import { BUTTONS, parseCart, stepCart, type Cart, type Input } from '../game/cart';
import { answers, runMoves, type Answers, type Game } from './games';
import { applyMove, parseRuleGame, valueOf, type Provided, type RuleGame } from './lang';

/** A fixed-seed generator, so every grader sees the same move runs. */
export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The held-out runs that grade a simulation: 40 runs of 30 moves; hidden games get 100 runs of 200, so rarely reached parts count. */
export function moveRuns(g: Game, runs = g.observeOnly ? 100 : 40, length = g.observeOnly ? 200 : 30, seed = 7): string[][] {
  const rand = mulberry(seed);
  return Array.from({ length: runs }, () => Array.from({ length }, () => g.moves[Math.floor(rand() * g.moves.length)]));
}

export interface SimResult {
  ok: boolean;
  /** Moves checked and moves whose observation (and won flag) matched the reference. */
  steps: number;
  matched: number;
  /** The shortest failing prefix over all runs (fewest moves from the start to a wrong observation). */
  first?: string;
  /** How many of the runs went wrong somewhere, out of how many. */
  runsFailed?: number;
  runs?: number;
  /** (game ...) rules against a known reference: the fewest moves after which the two can be told apart (see distinguish). */
  shortest?: string;
  /** When no such moves were found: how many pairs of positions were searched, and whether that was all of them. */
  agreed?: { pairs: number; all: boolean };
  error?: string;
}

const eq = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/**
 * Keeps the shortest failing prefix seen so far, over every run, and which runs failed. A random
 * run that goes wrong at move 27 usually went wrong for a reason a 3-move prefix of another run
 * also shows; agents asked which move goes wrong first (docs/rules.md, counterexamples).
 */
class Mismatches {
  first?: string;
  private best = Infinity;
  private failed = new Set<number>();
  note(run: number, moves: readonly string[], k: number, want: number[], got: number[], names: readonly string[]) {
    this.failed.add(run);
    if (k + 1 >= this.best) return;
    this.best = k + 1;
    const diff = names.map((n, j) => (eq(want[j], got[j]) ? null : `${n} ${got[j]} (should be ${want[j]})`)).filter(Boolean);
    this.first = `after ${moves.slice(0, k + 1).join(' ')} (${k + 1} move${k ? 's' : ''}, run ${run + 1}): ${diff.join(', ')}`;
  }
  result(runs: number) { return { first: this.first, runsFailed: this.failed.size, runs }; }
}

/** Length of a cart's rules alone: the (state ...) and (step ...) forms, minified. The picture is not counted. */
export function parseMoveTable(g: Game, table: Record<string, string[]>): Map<string, Input> {
  const out = new Map<string, Input>();
  for (const m of g.moves) {
    const held = table[m];
    if (!Array.isArray(held) || !held.length) throw new Error(`moves.json: move '${m}' needs a non-empty list of buttons`);
    const input: Input = {};
    for (const b of held) {
      if (!(BUTTONS as readonly string[]).includes(b)) throw new Error(`moves.json: '${b}' is not a button (${BUTTONS.join(' ')})`);
      input[b as keyof Input] = true;
    }
    out.set(m, input);
  }
  return out;
}

export function checkCart(g: Game, cartSource: string, table: Record<string, string[]>, runs = moveRuns(g)): SimResult {
  let cart: Cart;
  let inputs: Map<string, Input>;
  try {
    cart = parseCart(cartSource);
    inputs = parseMoveTable(g, table);
  } catch (e) {
    return { ok: false, steps: 0, matched: 0, error: (e as Error).message };
  }
  const idx = [...g.observe, 'won'].map((n) => cart.names.indexOf(n));
  const missing = [...g.observe, 'won'].filter((_, k) => idx[k] < 0);
  if (missing.length) return { ok: false, steps: 0, matched: 0, error: `the cart has no state named ${missing.join(', ')}` };
  let steps = 0, matched = 0;
  const mm = new Mismatches();
  const names = [...g.observe, 'won'];
  for (const [r, run] of runs.entries()) {
    let s = cart.start.slice();
    let ref = g.start;
    try {
      for (let k = 0; k < run.length; k++) {
        s = stepCart(cart, s, inputs.get(run[k])!, k);
        ref = g.apply(ref, run[k]);
        const want = [...g.look(ref), g.won(ref) ? 1 : 0];
        const got = idx.map((i) => s[i]);
        steps++;
        if (want.every((w, j) => eq(w, got[j]))) matched++;
        else mm.note(r, run, k, want, got, names);
      }
    } catch (e) {
      return { ok: false, steps, matched, ...mm.result(runs.length), error: (e as Error).message };
    }
  }
  return { ok: matched === steps, steps, matched, ...mm.result(runs.length) };
}

const HARNESS = String.raw`
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location('game', sys.argv[1])
mod = importlib.util.module_from_spec(spec)
req = json.load(sys.stdin)
try:
    spec.loader.exec_module(mod)
except Exception as e:
    json.dump({'error': f'{type(e).__name__}: {e}'}, sys.stdout); sys.exit(0)
out = []
try:
    for run in req['runs']:
        s = mod.start()
        rows = []
        for m in run:
            s = mod.move(s, m)
            o = mod.observe(s)
            rows.append([float(o[n]) for n in req['names']] + ([] if req.get('noWon') else [1.0 if mod.won(s) else 0.0]))
        out.append(rows)
except Exception as e:
    json.dump({'error': f'{type(e).__name__}: {e}', 'rows': out}, sys.stdout); sys.exit(0)
json.dump({'rows': out}, sys.stdout)
`;

export function checkPython(g: Game, file: string, runs = moveRuns(g)): SimResult & { ms?: number } {
  const t0 = performance.now();
  const r = spawnSync('python3', ['-I', '-B', '-c', HARNESS, file], { input: JSON.stringify({ runs, names: g.observe, noWon: !!g.observeOnly }), encoding: 'utf8', maxBuffer: 1 << 26 });
  const ms = performance.now() - t0;
  if (r.status !== 0) return { ok: false, steps: 0, matched: 0, error: r.stderr.slice(-400) };
  const res = JSON.parse(r.stdout) as { rows?: number[][][]; error?: string };
  if (res.error && !res.rows) return { ok: false, steps: 0, matched: 0, error: res.error };
  let steps = 0, matched = 0;
  const mm = new Mismatches();
  const names = g.observeOnly ? g.observe : [...g.observe, 'won'];
  runs.forEach((run, i) => {
    let ref = g.start;
    run.forEach((m, k) => {
      ref = g.apply(ref, m);
      const want = g.observeOnly ? g.look(ref) : [...g.look(ref), g.won(ref) ? 1 : 0];
      const got = res.rows?.[i]?.[k];
      if (!got) return;
      steps++;
      if (want.every((w, j) => eq(w, got[j]))) matched++;
      else mm.note(i, run, k, want, got, names);
    });
  });
  const total = runs.reduce((a, r) => a + r.length, 0);
  return { ok: matched === total && !res.error, steps: total, matched, ...mm.result(runs.length), error: res.error, ms };
}

export interface AnswerScore {
  /** One entry per question: shortest, reachable, each pair, canReach, and winningMove for two-player games. */
  marks: Record<string, boolean | null>;
  right: number;
  asked: number;
}

/** Exact comparison of a count given as a number or a decimal string with the reference. */
function sameInteger(v: unknown, ref: number | bigint): boolean {
  const text = typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isInteger(v) ? (Math.abs(v) <= Number.MAX_SAFE_INTEGER ? String(v) : null) : null;
  if (text === null || !/^-?\d+$/.test(text)) return typeof v === 'number' && v === Number(ref);
  return BigInt(text) === BigInt(ref);
}

/** Scores answers.json. A missing answer counts as wrong; `null` in marks means the question was not answered. */
export function scoreAnswers(g: Game, given: Partial<Answers> & { winningMove?: string }): AnswerScore {
  const ref = answers(g);
  const marks: Record<string, boolean | null> = {};
  const mark = (k: string, v: unknown, ok: (v: unknown) => boolean) => { marks[k] = v === undefined || v === null ? null : ok(v); };
  const num = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v);
  mark('shortest', given.shortest, (v) => num(v) === ref.shortest);
  mark('reachable', given.reachable, (v) => sameInteger(v, ref.reachable));
  ref.same.forEach((s, i) => mark(`same${i + 1}`, given.same?.[i], (v) => v === s));
  mark('canReach', given.canReach, (v) => v === ref.canReach);
  if (ref.winningMoves) mark('winningMove', given.winningMove, (v) => ref.winningMoves!.includes(String(v)));
  const vals = Object.values(marks);
  return { marks, right: vals.filter((v) => v === true).length, asked: vals.length };
}

/** The observation after each move, for `gfl rules run`. */
export function traceCart(cartSource: string, table: Record<string, string[]>, moves: string[]): { names: string[]; rows: number[][] } {
  const cart = parseCart(cartSource);
  const rows = [cart.start.slice()];
  let s = cart.start.slice();
  moves.forEach((m, k) => {
    const held = table[m];
    if (!held) throw new Error(`moves.json has no move '${m}'`);
    const input: Input = {};
    for (const b of held) input[b as keyof Input] = true;
    s = stepCart(cart, s, input, k);
    rows.push(s);
  });
  return { names: cart.names, rows };
}

export { runMoves };

/** Grades a (game ...) form: moves by name, observed values and won by state or let name. */
export function checkRuleGame(g: Game, source: string, runs = moveRuns(g), provided: Provided = {}): SimResult {
  let rg: RuleGame;
  try {
    rg = parseRuleGame(source, provided);
  } catch (e) {
    return { ok: false, steps: 0, matched: 0, error: (e as Error).message };
  }
  const want = g.observeOnly ? [...g.observe] : [...g.observe, 'won'];
  const known = new Set([...rg.names, ...rg.lets]);
  const missing = want.filter((n) => !known.has(n));
  if (missing.length) return { ok: false, steps: 0, matched: 0, error: `the game has no state or let named ${missing.join(', ')}` };
  const absent = g.moves.filter((m) => !rg.moves.some((x) => x.name === m));
  if (absent.length) return { ok: false, steps: 0, matched: 0, error: `the game has no move named ${absent.join(', ')}` };
  let steps = 0, matched = 0;
  const mm = new Mismatches();
  for (const [r, run] of runs.entries()) {
    let s = rg.start.slice();
    let ref = g.start;
    try {
      for (let k = 0; k < run.length; k++) {
        s = applyMove(rg, s, run[k]);
        ref = g.apply(ref, run[k]);
        const exp = g.observeOnly ? g.look(ref) : [...g.look(ref), g.won(ref) ? 1 : 0];
        const got = want.map((n) => valueOf(rg, s, n));
        steps++;
        if (exp.every((w, j) => eq(w, got[j]))) matched++;
        else mm.note(r, run, k, exp, got, want);
      }
    } catch (e) {
      return { ok: false, steps, matched, ...mm.result(runs.length), error: (e as Error).message };
    }
  }
  return { ok: matched === steps, steps, matched, ...mm.result(runs.length) };
}

/**
 * The fewest moves after which (game ...) rules and a reference game can be told apart: a search
 * over pairs of positions, one in each, from the two starts. Null when they agree on every pair
 * reachable within the limit. Rules written as data can be searched like this; Python rules can
 * only be replayed. Graders use it; a hidden game's agent never sees it (it would be a free probe).
 */
export function distinguish(g: Game, rg: RuleGame, limit = 200_000): { moves: string[]; text: string } | { moves: null; pairs: number; truncated: boolean } {
  const want = g.observeOnly ? [...g.observe] : [...g.observe, 'won'];
  const look = (ref: number[]) => (g.observeOnly ? g.look(ref) : [...g.look(ref), g.won(ref) ? 1 : 0]);
  const key = (s: readonly number[], ref: number[]) => `${s.join(',')}|${JSON.stringify(ref)}`;
  const prev = new Map<string, [string, string] | null>([[key(rg.start, g.start), null]]);
  const queue: [number[], number[]][] = [[rg.start, g.start]];
  for (let i = 0; i < queue.length; i++) {
    const [s, ref] = queue[i];
    for (const m of g.moves) {
      const s2 = applyMove(rg, s, m), r2 = g.apply(ref, m);
      const k2 = key(s2, r2);
      if (prev.has(k2)) continue;
      prev.set(k2, [key(s, ref), m]);
      const exp = look(r2), got = want.map((n) => valueOf(rg, s2, n));
      if (!exp.every((w, j) => eq(w, got[j]))) {
        const moves: string[] = [];
        for (let k: string | undefined = k2, p = prev.get(k2); p; k = p[0], p = prev.get(k)) moves.unshift(p[1]);
        const diff = want.map((n, j) => (eq(exp[j], got[j]) ? null : `${n} ${got[j]} (should be ${exp[j]})`)).filter(Boolean);
        return { moves, text: `after ${moves.join(' ')} (${moves.length} move${moves.length === 1 ? '' : 's'}): ${diff.join(', ')}` };
      }
      if (queue.length >= limit) return { moves: null, pairs: queue.length, truncated: true };
      queue.push([s2, r2]);
    }
  }
  return { moves: null, pairs: queue.length, truncated: false };
}

/** Grades game.gfl in whichever form it is written: a (game ...) form, or a cart with a moves.json table. */
export function checkGFL(g: Game, source: string, table: Record<string, string[]> | null, runs = moveRuns(g), provided: Provided = {}): SimResult {
  return /\(\s*game\b/.test(source) ? checkRuleGame(g, source, runs, provided) : checkCart(g, source, table ?? {}, runs);
}

/**
 * checkGFL, plus for (game ...) rules a search against the reference: the fewest moves that tell
 * them apart, which fails rules that random runs passed; or, when the search covers every pair of
 * positions, a proof that the rules are the same game.
 */
export function gradeGFL(g: Game, source: string, table: Record<string, string[]> | null, runs = moveRuns(g), provided: Provided = {}, limit = 100_000): SimResult {
  const r = checkGFL(g, source, table, runs, provided);
  if (r.error || !/\(\s*game\b/.test(source)) return r;
  const d = distinguish(g, parseRuleGame(source, provided), limit);
  return d.moves ? { ...r, ok: false, shortest: d.text } : { ...r, agreed: { pairs: d.pairs, all: !d.truncated } };
}
