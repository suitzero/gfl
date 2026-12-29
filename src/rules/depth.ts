/**
 * Day 6: games with short rules and long solutions. The searcher is cheap on
 * purpose: breadth first over every position reachable from the start, stopping
 * at a fixed number, so a game counts only if it can be searched whole. Depth is
 * the fewest moves to a won position; random play (fixed seed) shows how hard the
 * game is to stumble through. The same searcher runs on GFL rules in TypeScript
 * and on game.py in Python.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { applyMove, parseRuleGame, valueOf } from './lang';
import { posKey } from './ask';
import { mulberry } from './judge';
import { gflRuleText } from './report';
import { lengthOf, stripPython } from './measure';

export const DEPTH_LIMIT = 300_000;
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
  /** Share of positions with three or more distinct neighbours (by any move, either way). */
  branching: number;
  /** Share of positions that lie on no shortest win: places a player can go wrong. */
  offPath: number;
  /** Share of positions off every shortest win that can still win without going back through the start (wrong turns ahead of the start, not the corridor behind it). */
  wrongTurns: number;
  /** Over those positions, the average number of extra moves a win through them costs. */
  wrongTurnCost: number;
  error?: string;
}

/** Literals above MAX_LITERAL in rule text (comments already stripped). */
export const MAX_LITERAL = 9;
export const bigLiterals = (text: string) => (text.match(/(?<![\w.])\d+(?:\.\d+)?(?![\w.])/g) ?? []).filter((n) => Number(n) > MAX_LITERAL);

/** The searched game: position 0 is the start; edges[i * moves + m] is where move m leads (-1: not expanded, a won position). */
interface Graph { moves: string[]; edges: Int32Array; won: Uint8Array; count: number; tooBig: boolean }

/** Everything the score needs, from the graph alone, so GFL and Python are measured the same way. */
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
  // distance to a won position, over reversed edges, and the distinct neighbours of each position
  const preds: number[][] = Array.from({ length: count }, () => []);
  const nbrs: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let s = 0; s < count; s++) for (let m = 0; m < M; m++) {
    const t = edges[s * M + m];
    if (t < 0) continue;
    preds[t].push(s * M + m);
    if (t !== s) { nbrs[s].add(t); nbrs[t].add(s); }
  }
  let unused = moves.slice();
  let onPath = 0;
  let wrong = 0;
  let wrongCost = 0;
  if (goal >= 0) {
    const fq: number[] = [];
    for (let s = 0; s < count; s++) if (won[s]) fq.push(s);
    const toGo = new Int32Array(count).fill(-1);
    for (const s of fq) toGo[s] = 0;
    for (let h = 0; h < fq.length; h++) for (const e of preds[fq[h]]) {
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
    for (let h = 0; h < aq.length; h++) for (const e of preds[aq[h]]) {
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
  let branchy = 0;
  for (let s = 0; s < count; s++) if (nbrs[s].size >= 3) branchy++;
  const rand = mulberry(PLAYOUTS.seed);
  let randomWins = 0;
  for (let r = 0; r < PLAYOUTS.runs; r++) {
    let s = 0;
    for (let k = 0; k < PLAYOUTS.length; k++) {
      if (won[s]) { randomWins++; break; }
      s = edges[s * M + Math.floor(rand() * M)];
    }
  }
  return { positions: count, tooBig: gr.tooBig, shortest: goal < 0 ? null : solution.length, solution, randomWins, tokens, bigNumbers, moves, unused, branching: count ? branchy / count : 0, offPath: count ? 1 - onPath / count : 0, wrongTurns: count ? wrong / count : 0, wrongTurnCost: wrongCost };
}

const none = (tokens: number, bigNumbers: string[], error: string): Depth => ({ positions: 0, tooBig: false, shortest: null, solution: [], randomWins: 0, tokens, bigNumbers, moves: [], unused: [], branching: 0, offPath: 0, wrongTurns: 0, wrongTurnCost: 0, error });

export function depthGFL(source: string, limit = DEPTH_LIMIT): Depth {
  const text = gflRuleText(source);
  const tokens = lengthOf(text).tokens;
  const bigNumbers = bigLiterals(text);
  const g = parseRuleGame(source);
  if (!g.lets.includes('won')) return none(tokens, bigNumbers, 'the game needs a (won ...)');
  const moves = g.moves.map((m) => m.name);
  const M = moves.length;
  const index = new Map<string, number>([[posKey(g.start), 0]]);
  const states = [g.start];
  const edges: number[] = [];
  const won: number[] = [];
  let tooBig = false;
  for (let i = 0; i < states.length && !tooBig; i++) {
    const w = valueOf(g, states[i], 'won') !== 0;
    won.push(w ? 1 : 0);
    if (w) { for (let m = 0; m < M; m++) edges.push(-1); continue; } // the game ends at a win
    for (const m of moves) {
      const t = applyMove(g, states[i], m);
      const k = posKey(t);
      let j = index.get(k);
      if (j === undefined) {
        if (states.length >= limit) { tooBig = true; break; }
        j = states.length; index.set(k, j); states.push(t);
      }
      edges.push(j);
    }
  }
  if (tooBig) return { ...none(tokens, bigNumbers, ''), error: undefined, tooBig: true, positions: states.length, moves };
  return measure({ moves, edges: Int32Array.from(edges), won: Uint8Array.from(won), count: states.length, tooBig }, tokens, bigNumbers);
}

const DEPTH_HARNESS = String.raw`
import sys, json, importlib.util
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
edges = []
won = []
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
json.dump({'moves': [str(m) for m in moves], 'count': len(states), 'tooBig': too_big, 'edges': edges, 'won': won}, sys.stdout)
`;

export function depthPython(file: string, limit = DEPTH_LIMIT): Depth {
  const text = stripPython(readFileSync(file, 'utf8'));
  const tokens = lengthOf(text).tokens;
  const bigNumbers = bigLiterals(text);
  const r = spawnSync('python3', ['-I', '-c', DEPTH_HARNESS, file], { input: JSON.stringify({ limit }), encoding: 'utf8', maxBuffer: 1 << 28, timeout: 600_000 });
  if (r.status !== 0) return none(tokens, bigNumbers, (r.stderr || 'timed out').slice(-400));
  const res = JSON.parse(r.stdout) as { error?: string; moves: string[]; count: number; tooBig: boolean; edges: number[]; won: number[] };
  if (res.error) return none(tokens, bigNumbers, res.error);
  if (res.tooBig) return { ...none(tokens, bigNumbers, ''), error: undefined, tooBig: true, positions: res.count, moves: res.moves };
  return measure({ moves: res.moves, edges: Int32Array.from(res.edges), won: Uint8Array.from(res.won), count: res.count, tooBig: false }, tokens, bigNumbers);
}

export const depthOf = (file: string) => (file.endsWith('.py') ? depthPython(file) : depthGFL(readFileSync(file, 'utf8')));

/** Which rules decide whether a game counts: round one, round two, or round three (wrong turns behind the start do not count). */
export type DesignRules = 1 | 2 | 3;
export const MIN_OFF_PATH = 1 / 3;

/** Why a game does not count, or null. */
export function whyNot(d: Depth, rules: DesignRules = 3): string | null {
  if (d.error) return d.error;
  if (d.tooBig) return `more than ${DEPTH_LIMIT.toLocaleString('en-US')} positions`;
  if (!d.shortest) return d.shortest === 0 ? 'the start is won' : 'no won position is reachable';
  if (d.moves.length < 2) return 'it needs two or more moves';
  if (rules === 1) return d.bigNumbers.length ? `numbers above ${MAX_LITERAL} in the rules: ${d.bigNumbers.join(' ')}` : null;
  if (d.unused.length) return `no shortest win uses ${d.unused.join(' ')}`;
  if (rules === 3 && d.wrongTurns < MIN_OFF_PATH) return `only ${(100 * d.wrongTurns).toFixed(1)}% of positions are wrong turns ahead of the start (at least a third must; positions behind the start do not count)`;
  if (rules === 2 && d.offPath < MIN_OFF_PATH) return `only ${(100 * d.offPath).toFixed(0)}% of positions lie off every shortest win (at least a third must, so there are wrong turns to take)`;
  return null;
}

/** The score: fewest moves to win per token of rules (0 for a game that does not count). */
export const depthScore = (d: Depth, rules: DesignRules = 3) => (whyNot(d, rules) ? 0 : d.shortest! / d.tokens);
