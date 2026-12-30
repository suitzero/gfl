/**
 * Depth measured by cheap players (day 10). Day 6 found that every number read off the position
 * graph (fewest moves, share of wrong turns, their cost) was gamed within an hour, and pointed to
 * this instead: how much more work a cheap player does than an optimal one.
 *
 * Two steps, both on the searched graph, so GFL and Python designs are measured the same way:
 *
 *  1. Merge positions no player can tell apart: two positions are the same if every sequence of
 *     moves from them wins in one exactly when it wins in the other (the coarsest bisimulation,
 *     found by Hopcroft's partition refinement). A counter the win never reads, or a copy of the
 *     game, adds positions but no depth, and disappears here.
 *  2. Count how many positions each cheap player must look at before it holds a win: breadth-first
 *     search and depth-first search in random move order (the mean of 20 orders), on the merged
 *     graph; and greedy best-first search that always looks next at the position whose values are
 *     nearest the won position's (the sum of the differences), on the full graph, because it reads
 *     the values. An optimal player looks at the shortest win's positions only. The depth ratio is
 *     the best cheap player's count divided by that. The greedy player is there so a big open
 *     space with one goal (two counters to 500) does not pass for depth: it walks straight there.
 *
 * A corridor scores 1: either cheap player walks it. A game scores high only if both cheap players
 * look at many positions per move of the best win, which is what "you need a plan" means for
 * a player that has none.
 */
import { mulberry } from './judge';
import { pulse } from './beat';

export interface CheapGraph {
  moves: string[]; edges: Int32Array; won: Uint8Array; count: number; vecs?: (number[] | null)[];
  /** Day 23: the expressions in the game's own rules, as features of a position (GFL games only). */
  extra?: { text: string; at: (x: number[]) => number }[];
  /** Day 48: the state names, in the order of the values (GFL games only). */
  names?: string[];
}
export interface Cheap {
  /** Positions after merging the ones no player can tell apart (unreachable-to-win positions included). */
  merged: number;
  /** Positions breadth-first search looks at before it holds a win (the win included). */
  bfs: number;
  /** The same for depth-first search in random move order, the mean of DFS_ORDERS orders. */
  dfs: number;
  /** Greedy best-first search by how many values differ from the won position, summed (on the full graph; null if positions are not lists of numbers). */
  greedy: number | null;
  /** min(bfs, dfs, greedy) / (shortest + 1); 1 for a corridor walked from one end. */
  ratio: number;
  /** Which player looked at the fewest positions, so set the ratio. */
  best: 'breadth-first' | 'depth-first' | 'greedy';
}
export const DFS_ORDERS = 20;

/** Coarsest partition that respects won and every move's target (positions with no edge go to a sink). */
const bisimCache = new WeakMap<CheapGraph, Int32Array>();
/** Classes of positions no player can tell apart; computed once per graph. */
export function bisimulation(g: CheapGraph): Int32Array {
  let c = bisimCache.get(g);
  if (!c) { c = bisimulate(g); bisimCache.set(g, c); }
  return c;
}

function bisimulate(g: CheapGraph): Int32Array {
  const M = g.moves.length, n = g.count + 1, sink = g.count;
  const target = (s: number, m: number) => (s === sink ? sink : (g.edges[s * M + m] < 0 ? sink : g.edges[s * M + m]));
  // inverse edges per move, in CSR form
  const invStart = new Int32Array(M * (n + 1));
  const invList = new Int32Array(M * n);
  for (let m = 0; m < M; m++) {
    pulse();
    const base = m * (n + 1);
    for (let s = 0; s < n; s++) invStart[base + target(s, m) + 1]++;
    for (let t = 0; t < n; t++) invStart[base + t + 1] += invStart[base + t];
    const fill = invStart.slice(base, base + n);
    for (let s = 0; s < n; s++) { const t = target(s, m); invList[m * n + fill[t]++] = s; }
  }
  // refinable partition
  const elems = new Int32Array(n), loc = new Int32Array(n), block = new Int32Array(n);
  const start: number[] = [], end: number[] = [], marked: number[] = [];
  let k = 0;
  for (const want of [1, 0]) {
    const b = start.length;
    start.push(k);
    for (let s = 0; s < n; s++) if ((s !== sink && g.won[s] ? 1 : 0) === want) { elems[k] = s; loc[s] = k; block[s] = b; k++; }
    end.push(k); marked.push(0);
  }
  if (start[0] === end[0]) { start.shift(); end.shift(); marked.shift(); for (let s = 0; s < n; s++) block[s] = 0; }
  const work: number[] = [];
  const inWork: boolean[] = [];
  for (let b = 0; b < start.length; b++) { work.push(b); inWork[b] = true; }
  const touched: number[] = [];
  let steps = 0;
  while (work.length) {
    if ((++steps & 15) === 0) pulse();
    const a = work.pop()!;
    inWork[a] = false;
    const members = Array.from(elems.subarray(start[a], end[a]));
    for (let m = 0; m < M; m++) {
      if (members.length * (m + 1) > 4096 && (m & 7) === 7) pulse(); // one step over a big block can take seconds (day 43)
      for (const t of members) {
        for (let i = invStart[m * (n + 1) + t]; i < invStart[m * (n + 1) + t + 1]; i++) {
          const s = invList[m * n + i], b = block[s];
          const p = start[b] + marked[b];
          if (loc[s] < p) continue; // already marked
          const other = elems[p];
          elems[p] = s; elems[loc[s]] = other; loc[other] = loc[s]; loc[s] = p;
          if (marked[b]++ === 0) touched.push(b);
        }
      }
      for (const b of touched) {
        const size = end[b] - start[b], mk = marked[b];
        marked[b] = 0;
        if (mk === size) continue;
        const nb = start.length;
        start.push(start[b]); end.push(start[b] + mk); marked.push(0);
        start[b] += mk;
        for (let i = start[nb]; i < end[nb]; i++) block[elems[i]] = nb;
        if (inWork[b]) { work.push(nb); inWork[nb] = true; }
        else { const small = mk <= size - mk ? nb : b; work.push(small); inWork[small] = true; }
      }
      touched.length = 0;
    }
  }
  return block.subarray(0, g.count);
}

/** The merged graph: classes of positions, start's class first, the sink dropped. */
export function quotient(g: CheapGraph): CheapGraph {
  const cls = bisimulation(g);
  const M = g.moves.length;
  const id = new Map<number, number>();
  const order: number[] = [];
  const name = (c: number) => { let v = id.get(c); if (v === undefined) { v = order.length; id.set(c, v); order.push(c); } return v; };
  // number classes in BFS order from the start so class 0 holds the start
  const rep: number[] = [];
  const seen = new Uint8Array(g.count);
  const q = [0];
  seen[0] = 1;
  for (let h = 0; h < q.length; h++) {
    const s = q[h], c = name(cls[s]);
    if (rep[c] === undefined) rep[c] = s;
    for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; if (t >= 0 && !seen[t]) { seen[t] = 1; q.push(t); } }
  }
  const count = order.length;
  const edges = new Int32Array(count * M).fill(-1);
  const won = new Uint8Array(count);
  for (let c = 0; c < count; c++) {
    const s = rep[c];
    won[c] = g.won[s];
    for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; edges[c * M + m] = t < 0 ? -1 : name(cls[t]); }
  }
  return { moves: g.moves, edges, won, count };
}

/** Positions a search looks at (discovers) before it holds a won one. */
function bfsEffort(g: CheapGraph): number {
  if (g.won[0]) return 1;
  const M = g.moves.length, seen = new Uint8Array(g.count), q = [0];
  seen[0] = 1;
  for (let h = 0; h < q.length; h++) for (let m = 0; m < M; m++) {
    if (m === 0 && (h & 255) === 0) pulse();
    const t = g.edges[q[h] * M + m];
    if (t < 0 || seen[t]) continue;
    seen[t] = 1; q.push(t);
    if (g.won[t]) return q.length;
  }
  return q.length;
}

function dfsEffort(g: CheapGraph, seed: number): number {
  if (g.won[0]) return 1;
  const M = g.moves.length, seen = new Uint8Array(g.count), rand = mulberry(seed);
  let found = 1;
  const stack: number[][] = [];
  const children = (s: number) => {
    const ts: number[] = [];
    for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; if (t >= 0) ts.push(t); }
    for (let i = ts.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ts[i], ts[j]] = [ts[j], ts[i]]; }
    return ts;
  };
  seen[0] = 1;
  stack.push(children(0));
  let steps = 0;
  while (stack.length) {
    if ((++steps & 255) === 0) pulse();
    const top = stack[stack.length - 1];
    const t = top.pop();
    if (t === undefined) { stack.pop(); continue; }
    if (seen[t]) continue;
    seen[t] = 1; found++;
    if (g.won[t]) return found;
    stack.push(children(t));
  }
  return found;
}

/** Greedy best-first by L1 distance to the goal's values, ties by discovery order. */
function greedyEffort(g: CheapGraph, goal: number): number | null {
  const vecs = g.vecs;
  if (!vecs || vecs.some((v) => !v) || g.won[0]) return g.won[0] ? 1 : null;
  const target = vecs[goal]!;
  const dist = (s: number) => { const v = vecs[s]!; let d = Math.abs(v.length - target.length) * 1e6; for (let i = 0; i < Math.min(v.length, target.length); i++) d += Math.abs(v[i] - target[i]); return d; };
  const M = g.moves.length, seen = new Uint8Array(g.count);
  // binary heap of [distance, order, position]
  const heap: [number, number, number][] = [];
  const push = (x: [number, number, number]) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] < x[0] || (heap[p][0] === x[0] && heap[p][1] <= x[1])) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && (heap[c + 1][0] < heap[c][0] || (heap[c + 1][0] === heap[c][0] && heap[c + 1][1] < heap[c][1]))) c++; if (last[0] < heap[c][0] || (last[0] === heap[c][0] && last[1] <= heap[c][1])) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
  let found = 1;
  seen[0] = 1;
  push([dist(0), 0, 0]);
  let steps = 0;
  while (heap.length) {
    if ((++steps & 255) === 0) pulse();
    const [, , s] = pop();
    for (let m = 0; m < M; m++) {
      const t = g.edges[s * M + m];
      if (t < 0 || seen[t]) continue;
      seen[t] = 1; found++;
      if (g.won[t]) return found;
      push([dist(t), found, t]);
    }
  }
  return found;
}

/** The cheap players; shortest is the fewest moves to a win and goal the won position it reaches. */
export function cheapPlayers(g: CheapGraph, shortest: number, goal = -1): Cheap {
  const q = quotient(g);
  const bfs = bfsEffort(q);
  let sum = 0;
  for (let k = 0; k < DFS_ORDERS; k++) { pulse(); sum += dfsEffort(q, k + 1); }
  const dfs = sum / DFS_ORDERS;
  const greedy = goal >= 0 ? greedyEffort(g, goal) : null;
  const least = Math.min(bfs, dfs, greedy ?? Infinity);
  const best = least === bfs ? 'breadth-first' : least === dfs ? 'depth-first' : 'greedy';
  return { merged: q.count, bfs, dfs, greedy, ratio: least / (shortest + 1), best };
}
