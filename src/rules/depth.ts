/**
 * Day 6: games with short rules and long solutions. The searcher is cheap on
 * purpose: breadth first over every position reachable from the start, stopping
 * at a fixed number, so a game counts only if it can be searched whole. Depth is
 * the fewest moves to a won position; random play (fixed seed) shows how hard the
 * game is to stumble through. The same searcher runs on GFL rules in TypeScript
 * and on game.py in Python.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateIn, parseRuleGame, successors, valueOf, varying, type Provided, type RuleGame } from './lang';
import { printForm } from '../game/cart';
import type { SExpr } from '../gfl/reader';
import { StateIndex } from './states';
import { pulse } from './beat';
import { mulberry } from './judge';
import { gflRuleText, gflDesignText } from './report';
import { lengthOf, stripPython } from './measure';
import { cheapPlayers, type Cheap } from './cheap';
import { learnability, learntDepth, naturalOrder, skillLadder, type Learnt, type Skill, MIN_GAIN } from './learn';
import { DESIGN_MAX_TOKENS } from './task';

export const DEPTH_LIMIT = 300_000;
/** How many of the farthest positions a measurement keeps. */
const FAR_KEEP = 20;
/** How long game.py may take to be searched whole. */
const PY_TIMEOUT_MS = 20 * 60_000;
export const PLAYOUTS = { runs: 200, length: 500, seed: 1 };

export interface Depth {
  positions: number;
  /** More than DEPTH_LIMIT positions: the game does not count. */
  tooBig: boolean;
  /** Fewest moves to a won position; null if none is reachable (0 if the start is won). */
  shortest: number | null;
  solution: string[];
  /** Random playouts that reached a won position, of PLAYOUTS.runs. */
  randomWins: number;
  tokens: number;
  /** Number literals above 9 in the rules (reported; round one did not count such games). */
  bigNumbers: string[];
  moves: string[];
  /** Moves that appear in no shortest win. */
  unused: string[];
  /** Share of positions that lie on no shortest win: places a player can go wrong. */
  offPath: number;
  /** Share of positions off every shortest win that can still win without going back through the start (wrong turns ahead of the start, not the corridor behind it). */
  wrongTurns: number;
  /** Over those positions, the average number of extra moves a win through them costs. */
  wrongTurnCost: number;
  /** Day 10: how many positions cheap players look at before they hold a win, against the best win (cheap.ts). */
  cheap?: Cheap;
  /** Day 12: how much a small learner's rule, studied on half the positions, beats the best fixed move on the other half. */
  learnt?: Learnt | null;
  /** Day 13: the same, with a learner that splits on short GFL expressions. */
  learntGfl?: Learnt | null;
  /** Day 14: the same, with whole-board reductions as well (two levels of GFL). */
  learntGfl2?: Learnt | null;
  /** Day 18: the same, with lets the learner builds from what its tree leaned on. */
  learntOwn?: Learnt | null;
  /** Day 21: the skill ladder: how many questions the shortest good rule needs. */
  skill?: Skill | null;
  /** Skill depth in bits for each of `depthSettings.seeds` ways of splitting positions into studied and tested (seed 1 first). */
  skillSeeds?: number[];
  /** Day 51: each split's ladder (the first is skill's), so a designer can see how close each cut was. */
  skillSplits?: SplitLadder[];
  /** The positions farthest from the start (fewest moves to reach them), farthest first, with their values when known. */
  far?: { distance: number; values: number[] | null; won: boolean }[];
  error?: string;
  /** Day 50: when no won position is reachable, what every reachable position keeps from the start. */
  kept?: string;
}

/** Literals above MAX_LITERAL in rule text (comments already stripped). */
const MAX_LITERAL = 9;
const bigLiterals = (text: string) => (text.match(/(?<![\w.])\d+(?:\.\d+)?(?![\w.])/g) ?? []).filter((n) => Number(n) > MAX_LITERAL);

/** The searched game: position 0 is the start; edges[i * moves + m] is where move m leads (-1: not expanded, a won position). */
interface Graph { moves: string[]; edges: Int32Array; won: Uint8Array; count: number; tooBig: boolean; /** Each position's values, for the greedy cheap player (null if a Python state is not made of numbers). */ vecs?: (number[] | null)[]; extra?: { text: string; at: (x: number[]) => number }[]; names?: string[] }

/** Everything the score needs, from the graph alone, so GFL and Python are measured the same way. */
/**
 * Day 23: every expression in a game's lets, guards and assigned values that reads only the
 * position, as a feature for the skill learner. Two red-team games hid their whole strategy in an
 * expression the learner could not say (a hash with sin; "is this the tallest tower"), so the
 * learner may now say anything the rules say.
 */
function ruleFeatures(g: RuleGame, cap = 300): { text: string; at: (x: number[]) => number }[] {
  const forms: SExpr[] = [];
  const walk = (f: SExpr) => { if (f.kind !== 'list' || f.open !== '(') return; forms.push(f); f.items.forEach(walk); };
  for (const f of g.letSrc.values()) walk(f);
  for (const m of g.moves) { if (m.src.guard) walk(m.src.guard); for (const [, f] of m.src.assigns) walk(f); }
  const out: { text: string; at: (x: number[]) => number }[] = [];
  const seen = new Set<string>();
  for (const f of forms) {
    const text = printForm(f);
    if (seen.has(text)) continue;
    seen.add(text);
    let fn;
    try { fn = g.compile(f); fn && evaluateIn(g, g.start, fn); } catch { continue; }
    out.push({ text, at: (x) => evaluateIn(g, x, fn!) });
    if (out.length >= cap) break;
  }
  return [...familyConditions(g), ...out];
}

const CONDITION = new Set(['=', '!=', '<', '>', '<=', '>=', 'and', 'or', 'not']);

/**
 * Day 38: in a family of moves written once (m<j>x<k> :for ...), each member's own conditions, as
 * "the first member, in the order of the names, whose condition holds here". A red-team lock gave
 * every button the guard "the dial shows my number": the rules said which button works, but the
 * learner could only ask about one dial value at a time and wrote out 133 questions. Pointing at
 * the member whose condition holds says it in one.
 */
function familyConditions(g: RuleGame): { text: string; at: (x: number[]) => number }[] {
  const order = naturalOrder(g.moves.map((m) => m.name));
  const rank = new Map<number, number>();
  order.forEach((m, r) => rank.set(m, r));
  const groups = new Map<string, number[]>();
  g.moves.forEach((m, i) => { const key = m.name.replace(/\d+/g, '#'); if (key.includes('#')) groups.set(key, [...(groups.get(key) ?? []), i]); });
  const out: { text: string; at: (x: number[]) => number }[] = [];
  for (const [key, members] of groups) {
    if (members.length < 3) continue;
    const conds = members.map((i) => {
      const found: SExpr[] = [];
      const walk = (f: SExpr) => { if (f.kind !== 'list' || f.open !== '(') return; const h = f.items[0]; if (h?.kind === 'symbol' && CONDITION.has(h.value)) found.push(f); f.items.forEach(walk); };
      const m = g.moves[i];
      if (m.src.guard) walk(m.src.guard);
      for (const [, f] of m.src.assigns) walk(f);
      return found;
    });
    const slots = conds[0].length;
    if (!slots || conds.some((c) => c.length !== slots) || members.length * Math.min(slots, 4) > 4096) continue;
    const sorted = [...members].sort((a, b) => rank.get(a)! - rank.get(b)!);
    for (let k = 0; k < Math.min(slots, 4); k++) {
      let fns;
      try { fns = sorted.map((i) => ({ r: rank.get(i)!, fn: g.compile(conds[members.indexOf(i)][k]) })); } catch { continue; }
      out.push({
        text: `(first ${key} whose ${printForm(conds[0][k])} holds)`,
        at: (x) => { for (const { r, fn } of fns) if (evaluateIn(g, x, fn) !== 0) return r; return -1; },
      });
    }
  }
  return out;
}

/** Whether `depth` runs the learners (day 20: 3 of 4 design runs asked to skip them while scanning variants). */
/**
 * split: which split's ladder, rule and mistakes are shown in full (day 54; the score is still the middle of all).
 * oldLearners: also run the learners of rounds 5 to 8 (day 55: round 9 scores only the skill ladder, and the four
 * old learners were most of each measurement's first split).
 */
export const depthSettings = { learn: true, seeds: 5, split: 1, oldLearners: true };
/** The order in which splits are measured: the one shown in full first, then the others. */
export const splitOrder = (seeds: number, split: number): number[] => [split, ...Array.from({ length: Math.max(seeds, split) }, (_, k) => k + 1).filter((k) => k !== split)].slice(0, Math.max(seeds, 1));

/**
 * Day 50: what every reachable position keeps from the start, said when no won position can be reached.
 * Three designers lost runs to "no won position is reachable" with no hint: a start holding other values
 * than the won pattern, a start in the other half of the orders, a sum kept modulo the ring size.
 */
export function keptFromStart(vecs: (number[] | null)[] | undefined): string | undefined {
  if (!vecs?.length || vecs.some((v) => !v) || !vecs[0]!.length) return undefined;
  const all = vecs as number[][], x0 = all[0];
  const sorted = (x: number[]) => [...x].sort((a, b) => a - b).join(' ');
  const s0 = sorted(x0);
  if (all.every((x) => sorted(x) === s0)) {
    let said = `every reachable position holds the start's values (${s0}) in some order`;
    if (new Set(x0).size === x0.length) {
      const rank = new Map([...x0].sort((a, b) => a - b).map((v, i) => [v, i]));
      const parity = (x: number[]) => { const p = x.map((v) => rank.get(v)!), seen = new Array(p.length).fill(false); let swaps = 0; for (let i = 0; i < p.length; i++) { if (seen[i]) continue; let len = 0; for (let j = i; !seen[j]; j = p[j]) { seen[j] = true; len++; } swaps += len - 1; } return swaps & 1; };
      const p0 = parity(x0);
      if (all.every((x) => parity(x) === p0)) said += `, and every move keeps the order ${p0 ? 'odd' : 'even'}, so half the orders cannot be reached`;
    }
    return said;
  }
  const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
  const t0 = sum(x0);
  if (all.every((x) => sum(x) === t0)) return `the values always add up to ${t0}`;
  for (let m = 2; m <= 16; m++) {
    const r = ((t0 % m) + m) % m;
    if (all.every((x) => ((sum(x) % m) + m) % m === r)) return `the values always add up to ${r} modulo ${m}`;
  }
  return undefined;
}

function measure(gr: Graph, tokens: number, bigNumbers: string[]): Depth {
  const { moves, edges, won, count } = gr;
  const M = moves.length;
  // distance from the start
  const dist = new Int32Array(count).fill(-1);
  const via = new Int32Array(count).fill(-1);
  dist[0] = 0;
  const q = [0];
  let goal = won[0] ? 0 : -1;
  for (let h = 0; h < q.length && goal < 0; h++) {
    const s = q[h];
    for (let m = 0; m < M; m++) {
      const t = edges[s * M + m];
      if (t < 0 || dist[t] >= 0) continue;
      dist[t] = dist[s] + 1; via[t] = s * M + m; q.push(t);
      if (won[t]) { goal = t; break; }
    }
  }
  const solution: string[] = [];
  for (let t = goal; t > 0; t = Math.floor(via[t] / M)) solution.unshift(moves[via[t] % M]);
  // distance to a won position, over reversed edges
  // reversed edges in CSR form: predsOf(t) lists the edge indices s * M + m that lead to t
  const pStart = new Int32Array(count + 1);
  for (let e = 0; e < count * M; e++) if (edges[e] >= 0) pStart[edges[e] + 1]++;
  for (let t = 0; t < count; t++) pStart[t + 1] += pStart[t];
  const pList = new Int32Array(pStart[count]);
  { const fill = pStart.slice(0, count); for (let e = 0; e < count * M; e++) if (edges[e] >= 0) pList[fill[edges[e]]++] = e; }
  const predsOf = (t: number) => pList.subarray(pStart[t], pStart[t + 1]);
  let unused = moves.slice();
  let onPath = 0;
  let wrong = 0;
  let wrongCost = 0;
  if (goal >= 0) {
    const fq: number[] = [];
    for (let s = 0; s < count; s++) if (won[s]) fq.push(s);
    const toGo = new Int32Array(count).fill(-1);
    for (const s of fq) toGo[s] = 0;
    for (let h = 0; h < fq.length; h++) for (const e of predsOf(fq[h])) {
      const s = Math.floor(e / M);
      if (toGo[s] < 0) { toGo[s] = toGo[fq[h]] + 1; fq.push(s); }
    }
    // forward distances over the whole graph
    const d0 = new Int32Array(count).fill(-1);
    d0[0] = 0;
    const bq = [0];
    for (let h = 0; h < bq.length; h++) for (let m = 0; m < M; m++) {
      const t = edges[bq[h] * M + m];
      if (t >= 0 && d0[t] < 0) { d0[t] = d0[bq[h]] + 1; bq.push(t); }
    }
    const D = solution.length;
    const used = new Set<number>();
    for (let s = 0; s < count; s++) for (let m = 0; m < M; m++) {
      const t = edges[s * M + m];
      if (t >= 0 && d0[s] >= 0 && toGo[t] >= 0 && d0[s] + 1 + toGo[t] === D && t !== s) used.add(m);
    }
    unused = moves.filter((_, m) => !used.has(m));
    for (let s = 0; s < count; s++) if (d0[s] >= 0 && toGo[s] >= 0 && d0[s] + toGo[s] === D) onPath++;
    // positions that reach a win without passing through the start: reversed search from the wins that never enters the start
    const ahead = new Uint8Array(count);
    const aq: number[] = [];
    for (let s = 1; s < count; s++) if (won[s]) { ahead[s] = 1; aq.push(s); }
    for (let h = 0; h < aq.length; h++) for (const e of predsOf(aq[h])) {
      const s = Math.floor(e / M);
      if (s !== 0 && !ahead[s]) { ahead[s] = 1; aq.push(s); }
    }
    let costSum = 0;
    for (let s = 1; s < count; s++) {
      if (!ahead[s] || d0[s] < 0 || toGo[s] < 0 || d0[s] + toGo[s] === D) continue;
      wrong++; costSum += d0[s] + toGo[s] - D;
    }
    wrongCost = wrong ? costSum / wrong : 0;
  }
  const rand = mulberry(PLAYOUTS.seed);
  let randomWins = 0;
  for (let r = 0; r < PLAYOUTS.runs; r++) {
    let s = 0;
    for (let k = 0; k < PLAYOUTS.length; k++) {
      if (won[s]) { randomWins++; break; }
      s = edges[s * M + Math.floor(rand() * M)];
    }
  }
  const cheap = goal < 0 || gr.tooBig ? undefined : cheapPlayers(gr, solution.length, goal);
  const learn = cheap && depthSettings.learn;
  // farthest positions from the start, for designers looking for a hard start or goal (asked for by 3 runs on day 10)
  const dAll = new Int32Array(count).fill(-1);
  dAll[0] = 0;
  const fq2 = [0];
  for (let h = 0; h < fq2.length; h++) for (let m = 0; m < M; m++) { const t = edges[fq2[h] * M + m]; if (t >= 0 && dAll[t] < 0) { dAll[t] = dAll[fq2[h]] + 1; fq2.push(t); } }
  const far = fq2.slice(-FAR_KEEP).reverse().map((i) => ({ distance: dAll[i], values: gr.vecs?.[i] ?? null, won: !!won[i] }));
  const skill = learn ? skillLadder(gr, depthSettings.split) : undefined; // the split shown in full, which skillSplits reuses
  return { kept: goal < 0 && !gr.tooBig ? keptFromStart(gr.vecs) : undefined, positions: count, tooBig: gr.tooBig, shortest: goal < 0 ? null : solution.length, solution, randomWins, tokens, bigNumbers, moves, unused, offPath: count ? 1 - onPath / count : 0, wrongTurns: count ? wrong / count : 0, wrongTurnCost: wrongCost, cheap, far, ...(learn && depthSettings.oldLearners ? { learnt: learnability(gr), learntGfl: learnability(gr, 1, 'gfl'), learntGfl2: learnability(gr, 1, 'gfl2'), learntOwn: learnability(gr, 1, 'own') } : {}), skill, ...seedsOf(gr, !!learn, skill) };
}

function seedsOf(gr: Graph, learn: boolean, skill: ReturnType<typeof skillLadder> | undefined): Pick<Depth, 'skillSeeds' | 'skillSplits'> {
  if (!learn || depthSettings.seeds <= 1) return {};
  const skillSplits = Array.from({ length: depthSettings.seeds }, (_, k) => splitOf(k + 1 === depthSettings.split ? skill : skillLadder(gr, k + 1)));
  return { skillSplits, skillSeeds: skillSplits.map((x) => x.bits) };
}

const none = (tokens: number, bigNumbers: string[], error: string): Depth => ({ positions: 0, tooBig: false, shortest: null, solution: [], randomWins: 0, tokens, bigNumbers, moves: [], unused: [], offPath: 0, wrongTurns: 0, wrongTurnCost: 0, error });

export function depthGFL(source: string, limit = DEPTH_LIMIT, provided: Provided = {}, progress?: (line: string) => void): Depth {
  return depthOfExplored(exploreGFL(source, limit, provided, progress));
}

/** A game explored once, measured whole or one split at a time (day 37: a batch worker reuses it). */
export type Explored = ReturnType<typeof exploreGFL>;
export const depthOfExplored = (e: Explored): Depth => ('graph' in e ? measure(e.graph, e.tokens, e.bigNumbers) : e);
/** One split's skill: its bits and its ladder (gain and questions by depth). */
export interface SplitLadder { bits: number; steps: { depth: number; gain: number; splits: number }[] }
const splitOf = (sk: { bits: number; steps: SplitLadder['steps'] } | null | undefined): SplitLadder => ({ bits: sk?.bits ?? 0, steps: sk?.steps ?? [] });

/** Skill depth for one split (seed) alone, with its ladder. */
export const skillOfExplored = (e: Explored, seed: number): SplitLadder => splitOf('graph' in e ? skillLadder(e.graph, seed) : null);

/**
 * One line per split: the gain at each depth as a share of that split's best, and where the 90% cut fell.
 * Two designers wrote that only the first split's ladder was shown while the score is the middle split.
 */
export function splitLines(splits: SplitLadder[]): string[] {
  const order = splits.map((_, i) => i).sort((a, b) => splits[a].bits - splits[b].bits);
  const middle = order[order.length >> 1];
  return splits.map((sp, i) => {
    const top = Math.max(0, ...sp.steps.map((x) => x.gain));
    const cut = sp.steps.find((x) => top >= MIN_GAIN && x.gain >= 0.9 * top);
    const shares = sp.steps.filter((x) => x.depth >= 3).map((x) => `${x.depth}: ${top > 0 ? Math.round((100 * x.gain) / top) : 0}%`).join(', ');
    return `  split ${i + 1}: best gain ${top.toFixed(2)}; share of it by depth ${shares}; cut at depth ${cut ? cut.depth : 0}, ${sp.bits.toFixed(2)} bits${i === middle ? '  <- the score' : ''}`;
  });
}

/** Every position of a GFL game and its moves, or a Depth that says why there is no graph. */
export function exploreGFL(source: string, limit: number, provided: Provided, progress?: (line: string) => void): { graph: Graph; tokens: number; bigNumbers: string[] } | Depth {
  const text = gflRuleText(source);
  const tokens = lengthOf(gflDesignText(source)).tokens;
  const bigNumbers = bigLiterals(text);
  const g = parseRuleGame(source, provided);
  if (!g.lets.includes('won')) return none(tokens, bigNumbers, 'the game needs a (won ...)');
  const moves = g.moves.map((m) => m.name);
  const M = moves.length;
  const index = new StateIndex(g.start.length, 1024, varying(g));
  index.add(g.start);
  const states = [g.start];
  // Edges in a growing typed array: a plain array of 100 million numbers fails with "Invalid array length" (day 10, 360 moves).
  let edges = new Int32Array(1 << 16);
  let used = 0;
  const push = (x: number) => { if (used === edges.length) { const e = new Int32Array(edges.length * 2); e.set(edges); edges = e; } edges[used++] = x; };
  const won: number[] = [];
  let tooBig = false;
  for (let i = 0; i < states.length && !tooBig; i++) {
    if ((i & 63) === 0) pulse();
    if (progress && i && i % 50_000 === 0) progress(`searched ${i} positions, ${states.length} found`);
    const w = valueOf(g, states[i], 'won') !== 0;
    won.push(w ? 1 : 0);
    if (w) { for (let m = 0; m < M; m++) push(-1); continue; } // the game ends at a win
    for (const t of successors(g, states[i])) {
      let j = index.indexOf(t);
      if (j < 0) {
        if (states.length >= limit) { tooBig = true; break; }
        j = index.add(t); states.push(t);
      }
      push(j);
    }
  }
  if (tooBig) return { ...none(tokens, bigNumbers, ''), error: undefined, tooBig: true, positions: states.length, moves };
  return { graph: { moves, edges: edges.subarray(0, used), won: Uint8Array.from(won), count: states.length, tooBig, vecs: states.map((x) => Array.from(x)), extra: ruleFeatures(g), names: g.names }, tokens, bigNumbers };
}

const DEPTH_HARNESS = String.raw`
import sys, json, importlib.util, array
spec = importlib.util.spec_from_file_location('game', sys.argv[1])
mod = importlib.util.module_from_spec(spec)
req = json.load(sys.stdin)
try:
    spec.loader.exec_module(mod)
    moves = list(mod.MOVES)
    start = mod.start()
    hash(start)
except Exception as e:
    json.dump({'error': f'{type(e).__name__}: {e}'}, sys.stdout); sys.exit(0)
limit = req['limit']
index = {start: 0}
states = [start]
edges = array.array('i')
won = bytearray()
too_big = False
i = 0
try:
    while i < len(states) and not too_big:
        s = states[i]; i += 1
        w = bool(mod.won(s))
        won.append(1 if w else 0)
        if w:
            edges.extend([-1] * len(moves)); continue
        for m in moves:
            t = mod.move(s, m)
            j = index.get(t)
            if j is None:
                if len(states) >= limit: too_big = True; break
                j = len(states); index[t] = j; states.append(t)
            edges.append(j)
except Exception as e:
    json.dump({'error': f'{type(e).__name__}: {e}'}, sys.stdout); sys.exit(0)
def flat(x):
    if isinstance(x, bool): return [int(x)]
    if isinstance(x, int): return [x]
    if isinstance(x, str): return [ord(c) for c in x]
    if isinstance(x, (tuple, list, frozenset)):
        out = []
        for y in (sorted(x) if isinstance(x, frozenset) else x):
            f = flat(y)
            if f is None: return None
            out.extend(f)
        return out
    return None
vecs = [flat(s) for s in states] if not too_big else []
# The graph goes to files in binary: as JSON on stdout, 171 moves times 300,000 positions overflowed the pipe (day 10).
out = sys.argv[2]
with open(out + '/edges.bin', 'wb') as f: edges.tofile(f)
with open(out + '/won.bin', 'wb') as f: f.write(won)
json.dump({'moves': [str(m) for m in moves], 'count': len(states), 'tooBig': too_big, 'vecs': vecs}, sys.stdout)
`;

export function depthPython(file: string, limit = DEPTH_LIMIT): Depth {
  const text = stripPython(readFileSync(file, 'utf8'));
  const tokens = lengthOf(text).tokens;
  const bigNumbers = bigLiterals(text);
  const dir = mkdtempSync(join(tmpdir(), 'gfl-depth-'));
  try {
    const r = spawnSync('python3', ['-I', '-B', '-c', DEPTH_HARNESS, file, dir], { input: JSON.stringify({ limit }), encoding: 'utf8', maxBuffer: 1 << 30, timeout: PY_TIMEOUT_MS });
    // Say what actually stopped it: day 10 agents saw a bare "timed out" when the output was too large.
    if (r.error) return none(tokens, bigNumbers, (r.error as NodeJS.ErrnoException).code === 'ETIMEDOUT' ? `game.py ran for more than ${PY_TIMEOUT_MS / 60000} minutes` : `could not run game.py: ${r.error.message}`);
    if (r.status !== 0) return none(tokens, bigNumbers, (r.stderr || `python3 exited with ${r.status}`).slice(-400));
    const res = JSON.parse(r.stdout) as { error?: string; moves: string[]; count: number; tooBig: boolean; vecs?: (number[] | null)[] };
    if (res.error) return none(tokens, bigNumbers, res.error);
    if (res.tooBig) return { ...none(tokens, bigNumbers, ''), error: undefined, tooBig: true, positions: res.count, moves: res.moves };
    const eb = readFileSync(join(dir, 'edges.bin'));
    const edges = new Int32Array(eb.buffer.slice(eb.byteOffset, eb.byteOffset + eb.byteLength));
    return measure({ moves: res.moves, edges, won: new Uint8Array(readFileSync(join(dir, 'won.bin'))), count: res.count, tooBig: false, vecs: res.vecs }, tokens, bigNumbers);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export const depthOf = (file: string, provided: Provided = {}, progress?: (line: string) => void) => (file.endsWith('.py') ? depthPython(file) : depthGFL(readFileSync(file, 'utf8'), DEPTH_LIMIT, provided, progress));

/** Which rules decide whether a game counts: round one, round two, round three (wrong turns behind the start do not count), or day 10's round four (scored by cheap players). */
export type DesignRules = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
const MIN_OFF_PATH = 1 / 3;

/**
 * Day 22: skill depth is the middle value over several splits into studied and tested positions.
 * With one fixed split, design agents picked starts at the top of a spread of up to 1.5 bits.
 */
function skillScore(d: Depth): number {
  const ss = d.skillSeeds;
  if (!ss || !ss.length) return d.skill?.bits ?? 0;
  const sorted = [...ss].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

/** Why a game does not count, or null. */
export function whyNot(d: Depth, rules: DesignRules = 3): string | null {
  if (d.error) return d.error;
  if (d.tooBig) return `more than ${DEPTH_LIMIT.toLocaleString('en-US')} positions`;
  if (!d.shortest) return d.shortest === 0 ? 'the start is won' : `no won position is reachable${d.kept ? ` (${d.kept})` : ''}`;
  if (d.moves.length < 2) return 'it needs two or more moves';
  if (rules >= 4 && d.tokens > DESIGN_MAX_TOKENS) return `the rules are ${d.tokens} tokens; at most ${DESIGN_MAX_TOKENS} count`;
  if (rules === 9 && d.cheap && d.cheap.ratio < 2) return `blind search is trivial: a cheap player looks at only ${d.cheap.ratio.toFixed(2)} times the positions on the best solution (at least 2 count)`;
  if (rules >= 4) return null;
  if (rules === 1) return d.bigNumbers.length ? `numbers above ${MAX_LITERAL} in the rules: ${d.bigNumbers.join(' ')}` : null;
  if (d.unused.length) return `no shortest win uses ${d.unused.join(' ')}`;
  if (rules === 3 && d.wrongTurns < MIN_OFF_PATH) return `only ${(100 * d.wrongTurns).toFixed(1)}% of positions are wrong turns ahead of the start (at least a third must; positions behind the start do not count)`;
  if (rules === 2 && d.offPath < MIN_OFF_PATH) return `only ${(100 * d.offPath).toFixed(0)}% of positions lie off every shortest win (at least a third must, so there are wrong turns to take)`;
  return null;
}

/** The score: fewest moves to win per token of rules (0 for a game that does not count). */
export const depthScore = (d: Depth, rules: DesignRules = 3) => (whyNot(d, rules) ? 0 : rules === 4 ? d.cheap?.ratio ?? 0 : rules === 5 ? learntDepth(d.cheap?.ratio ?? 1, d.learnt ?? null) : rules === 6 ? learntDepth(d.cheap?.ratio ?? 1, d.learntGfl ?? null) : rules === 7 ? learntDepth(d.cheap?.ratio ?? 1, d.learntGfl2 ?? null) : rules === 8 ? learntDepth(d.cheap?.ratio ?? 1, d.learntOwn ?? null) : rules === 9 ? (d.cheap && d.cheap.ratio >= 2 ? skillScore(d) : 0) : d.shortest! / d.tokens);
