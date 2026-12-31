/**
 * Depth as what experience buys (day 12). Day 10's cheap players could not tell a puzzle from noise:
 * a scrambled dial makes every blind search look at everything, and so does a real puzzle. What
 * separates them is whether solving some positions teaches you anything about others.
 *
 * So: take positions from which a win can be reached, label each with its best moves (the moves
 * that bring the win one move closer), and let a small learner study half of them. It is a decision
 * tree over the position's numbers (at most DEPTH levels, at least MIN_LEAF positions a leaf), so what
 * it learns is a short rule like "if cell 3 is above cell 4, rotate". On the other half it picks a
 * move; it is right when its move is one of the best. The gain is how much of the distance from the
 * best fixed rule ("always press the move that is most often best") to perfect play it covers:
 *
 *   gain = (tree right - best fixed rule right) / (1 - best fixed rule right), at least 0.
 *
 * Noise gives a gain near 0: nothing learnt on one half carries to the other. A corridor gives 0
 * too, since the fixed rule is already perfect. The learnt depth combines the two days:
 *
 *   learnt depth = log2(cheap players' depth ratio) * gain
 *
 * high only when blind search is expensive AND experience pays.
 */
import { bisimulation, type CheapGraph } from './cheap';
import { pulse } from './beat';
import { naturalOrder, skillQuestions } from './questions';

export { naturalOrder } from './questions';

const SAMPLE = 20000;
/** How many levels of a learnt rule to print (day 22: four design runs asked to read the whole rule). */
export const learnSettings = { ruleDepth: 2 };
export const DEPTH = 8;
const MIN_LEAF = 5;

export interface Learnt {
  /** Positions studied and tested (half each). */
  positions: number;
  /** Which learner: raw numbers (day 12) or short GFL expressions (day 13). */
  features: 'raw' | 'gfl' | 'gfl2' | 'own' | 'skill';
  /** The learnt tree's first questions, as GFL text, most important first. */
  rule: string;
  /** Share of tested positions where the tree's move is a best move. */
  tree: number;
  /** The same for the best single move, chosen on the studied half. */
  fixed: number;
  gain: number;
  /** Questions in the learnt tree (its inner nodes): how long the rule is. */
  splits: number;
  /** For the skill learner: the same tree cut at each depth of LADDER, with its gain and questions. */
  ladder?: { depth: number; gain: number; splits: number; wrong?: Wrong[]; mix?: Mix; rule?: string }[];
}

/** The tree with every node at `depth` levels below the root replaced by its leaf. */
const cut = (n: Node, depth: number): Node => ('leaf' in n || 'ptr' in n ? n : depth === 0 ? n.alt : { ...n, lo: cut(n.lo, depth - 1), hi: cut(n.hi, depth - 1) });

/** A leaf names one move, or (day 21) points at one: move number a * feature + b, as in "press the button of the first wrong lamp". */
type Node = { leaf: number } | { ptr: { f: number; a: number; b: number } } | { f: number; t: number; lo: Node; hi: Node; alt: Node };

/**
 * Day 14: whole-board features, one reduction over a family of one-operator expressions: how far the
 * position is from the won one, how many cells are home, the order of neighbours, the number of
 * pairs out of order, and where each value sits. These are what a person says about a permutation
 * puzzle ("three tiles are home", "it is nearly sorted"), and none reads one cell alone.
 */
export function boardFeatures(vecs: number[][], goal?: number[]): Feature[] {
  const L = vecs[0].length;
  const out: Feature[] = [];
  const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
  if (goal && goal.length === L) {
    const gs = `[${goal.join(' ')}]`;
    out.push({ text: `(count (= p<k> (at (- k 1) ${gs})) :for k 1 ${L})`, at: (x) => x.filter((v, k) => v === goal[k]).length });
    out.push({ text: `(sum (abs (- p<k> (at (- k 1) ${gs}))) :for k 1 ${L})`, at: (x) => x.reduce((a, v, k) => a + Math.abs(v - goal[k]), 0) });
    for (let k = 0; k < L; k++) out.push({ text: `(= p${k + 1} ${goal[k]})`, at: (x) => (x[k] === goal[k] ? 1 : 0) });
    // where each value sits, against where the won position has it (values that occur once)
    const once = [...new Set(goal)].filter((v) => goal.filter((w) => w === v).length === 1).slice(0, 12);
    for (const v of once) {
      const home = goal.indexOf(v);
      out.push({ text: `(- (min k :for k 1 ${L} :where (= p<k> ${v}) :else 0) ${home + 1})`, at: (x) => x.indexOf(v) - home });
    }
  }
  out.push({ text: `(count (< p<k> p<k+1>) :for k 1 ${L - 1})`, at: (x) => seq(L - 1).filter((k) => x[k] < x[k + 1]).length });
  out.push({ text: `(count (<= p<k> p<k%${L}+1>) :for k 1 ${L})`, at: (x) => seq(L).filter((k) => x[k] <= x[(k + 1) % L]).length });
  out.push({ text: `(sum (> p<i> p<j>) :for i 1 ${L} j 1 ${L} :where (< i j))`, at: (x) => { let c = 0; for (let i = 0; i < L; i++) for (let j = i + 1; j < L; j++) if (x[i] > x[j]) c++; return c; } });
  out.push({ text: `(sum (abs (- p<k> p<k+1>)) :for k 1 ${L - 1})`, at: (x) => seq(L - 1).reduce((a, k) => a + Math.abs(x[k] - x[k + 1]), 0) });
  return out;
}

/** A feature: a small GFL expression over the position's names p1 ... pL, and its value. */
export interface Feature { text: string; at: (x: number[]) => number }

/** Day 12's learner: each number of the position on its own. */
function rawFeatures(L: number): Feature[] {
  return Array.from({ length: L }, (_, i) => ({ text: `p${i + 1}`, at: (x: number[]) => x[i] }));
}

/**
 * Day 13's learner splits on short GFL expressions instead: the forms agents used all week to say
 * what matters in a position (differences and comparisons of two names, how many names hold a value,
 * a digit of a packed number, a remainder). Each is at most one operator over names and small numbers,
 * so a learnt tree reads as a short (cond ...) of GFL.
 */
function gflFeatures(vecs: number[][], goal?: number[], level: 1 | 2 = 1): Feature[] {
  const L = vecs[0].length;
  const out = rawFeatures(L);
  if (level === 2 && L >= 2 && L <= 24) out.push(...boardFeatures(vecs, goal));
  if (L >= 2 && L <= 24) {
    for (let i = 0; i < L; i++) for (let j = i + 1; j < L; j++) {
      out.push({ text: `(- p${i + 1} p${j + 1})`, at: (x) => x[i] - x[j] });
      out.push({ text: `(= p${i + 1} p${j + 1})`, at: (x) => (x[i] === x[j] ? 1 : 0) });
    }
    const values = [...new Set(vecs.slice(0, 500).flat())].sort((a, b) => a - b).slice(0, 6);
    for (const v of values) out.push({ text: `(count (= p<k> ${v}) :for k 1 ${L})`, at: (x) => x.filter((y) => y === v).length });
  }
  for (let i = 0; i < L && i < 4; i++) {
    const max = Math.max(...vecs.map((x) => x[i]));
    if (max <= 50) continue;
    for (const b of [2, 3, 4, 10]) for (let k = 0; b ** k <= max; k++) out.push({ text: `(mod (floor (/ p${i + 1} ${b ** k})) ${b})`, at: (x) => Math.floor(x[i] / b ** k) % b });
    for (let m = 2; m <= 12; m++) out.push({ text: `(mod p${i + 1} ${m})`, at: (x) => x[i] % m });
  }
  return out;
}

/**
 * Day 67: the same pointer leaf for the same positions. The learner grows a tree several times on one split
 * (with lets it builds, then remainders, then pairs); the new columns change some splits but leave the root
 * and most nodes as they were, and the pointer columns never change. A node's positions are hashed, and
 * checked whole before an answer is reused.
 */
const pointerCache = new WeakMap<number[][], WeakMap<number[][], WeakMap<readonly number[], Map<number, { idx: number[]; p: ReturnType<typeof bestPointer> }[]>>>>();
function cachedPointer(X: number[][], best: number[][], idx: number[], ptr: readonly number[]): ReturnType<typeof bestPointer> {
  let byBest = pointerCache.get(X);
  if (!byBest) { byBest = new WeakMap(); pointerCache.set(X, byBest); }
  let byPtr = byBest.get(best);
  if (!byPtr) { byPtr = new WeakMap(); byBest.set(best, byPtr); }
  let memo = byPtr.get(ptr);
  if (!memo) { memo = new Map(); byPtr.set(ptr, memo); }
  let h = 2166136261 ^ idx.length;
  for (const i of idx) h = Math.imul(h ^ i, 16777619);
  const list = memo.get(h) ?? [];
  for (const e of list) if (e.idx.length === idx.length && e.idx.every((v, k) => v === idx[k])) return e.p;
  const p = bestPointer(X, best, idx, ptr);
  list.push({ idx: idx.slice(), p });
  memo.set(h, list);
  return p;
}

/** The pointer leaf over features `ptr` that is right most often here, with how often. */
function bestPointer(X: number[][], best: number[][], idx: number[], ptr: readonly number[]): { node: Node; right: number } | null {
  let out: { node: Node; right: number } | null = null;
  const { start: bs, list: bl } = bestCSR(best), top = maxMove(best, idx);
  for (const f of ptr) {
    // Whole values in a small range count in typed arrays (day 53: the Map made this a fifth of a
    // measurement, and most of the garbage); anything else falls back to the Map.
    let lo = Infinity, hi = -Infinity, whole = true;
    for (const i of idx) { const v = X[i][f]; if (!Number.isInteger(v)) { whole = false; break; } if (v < lo) lo = v; if (v > hi) hi = v; }
    for (const a of [1, 2, -1, -2]) {
      // b = the most common (move - a * feature) among best moves. For one position, different best
      // moves give different b, so count[b] is exactly how many positions the pointer gets right (day 21).
      // Ties go to the b seen first, as the Map's insertion order did.
      const span = whole ? Math.abs(a) * (hi - lo) + top + 1 : Infinity;
      if (span <= COUNT_MAX) {
        const base = -(a > 0 ? a * hi : a * lo); // smallest m - a*v is 0 - a*max(a*v)
        const count = counts.length >= span ? counts : (counts = new Int32Array(span));
        const seen = firsts.length >= span ? firsts : (firsts = new Int32Array(span));
        const touched: number[] = [];
        for (const i of idx) {
          const off = -a * X[i][f] - base;
          for (let q = bs[i], e = bs[i + 1]; q < e; q++) { const k = bl[q] + off; if (count[k]++ === 0) { seen[k] = touched.length; touched.push(k); } }
        }
        let bestK = -1;
        for (const k of touched) if (bestK < 0 || count[k] > count[bestK] || (count[k] === count[bestK] && seen[k] < seen[bestK])) bestK = k;
        if (bestK >= 0 && (!out || count[bestK] > out.right)) out = { node: { ptr: { f, a, b: bestK + base } }, right: count[bestK] };
        for (const k of touched) count[k] = 0;
        continue;
      }
      const count = new Map<number, number>();
      for (const i of idx) { const v = a * X[i][f]; for (const m of best[i]) count.set(m - v, (count.get(m - v) ?? 0) + 1); }
      for (const [b, right] of count) if (!out || right > out.right) out = { node: { ptr: { f, a, b } }, right };
    }
  }
  return out;
}
const COUNT_MAX = 1 << 16;
let counts = new Int32Array(0), firsts = new Int32Array(0);
const maxMove = (best: number[][], idx: number[]) => { let m = 0; for (const i of idx) for (const x of best[i]) if (x > m) m = x; return m; };

/**
 * Columns of X as ranks of their distinct values, made once per X (day 27: building a Set and
 * sorting boxed numbers for every feature at every node was nine tenths of a depth measurement once
 * rule features made X 300 columns wide). A column equal to an earlier one, or constant, is skipped:
 * the earlier one wins every tie anyway.
 */
interface Columns { rank: Int32Array[]; vals: Float64Array[]; skip: number[]; seen: Map<number, number[]> }
const columnCache = new WeakMap<number[][], Columns>();
let markBuffer = new Uint8Array(0);
function columns(X: number[][]): Columns {
  const n = X.length, F = X[0].length;
  let c = columnCache.get(X);
  // learnability adds and removes columns of X in place between rounds: extend, or start over
  if (!c || c.rank.length > F) { c = { rank: [], vals: [], skip: [], seen: new Map() }; columnCache.set(X, c); }
  for (let f = c.rank.length; f < F; f++) {
    pulse();
    const col = new Float64Array(n);
    for (let i = 0; i < n; i++) col[i] = X[i][f];
    const sorted = Float64Array.from(col).sort();
    let D = 0;
    for (let i = 0; i < n; i++) if (i === 0 || sorted[i] !== sorted[i - 1]) sorted[D++] = sorted[i];
    const v = sorted.slice(0, D), r = new Int32Array(n);
    let h = 2166136261;
    for (let i = 0; i < n; i++) {
      let lo = 0, hi = D - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (v[mid] < col[i]) lo = mid + 1; else hi = mid; }
      r[i] = lo;
      h = Math.imul(h ^ lo, 16777619);
    }
    c.rank.push(r); c.vals.push(v);
    let skip = D < 2 ? 1 : 0;
    if (!skip) {
      const same = c.seen.get(h) ?? [];
      skip = same.some((g) => { const o = c!.rank[g]; for (let i = 0; i < n; i++) if (o[i] !== r[i]) return false; return true; }) ? 1 : 0;
      if (!skip) { same.push(f); c.seen.set(h, same); }
    }
    c.skip.push(skip);
  }
  return c;
}

/** Drop columns from X in place, and from its cached columns, so new ones at the same places are read afresh. */
function dropColumns(X: number[][], width: number): void {
  X.forEach((row) => { row.length = width; });
  const c = columnCache.get(X);
  if (!c || c.rank.length <= width) return;
  c.rank.length = width; c.vals.length = width; c.skip.length = width;
  for (const [h, fs] of c.seen) { const keep = fs.filter((f) => f < width); if (keep.length) c.seen.set(h, keep); else c.seen.delete(h); }
}

/** Each position's best moves in two flat arrays, once per labelling (day 53: walking the arrays of arrays was most of grow). */
const csrCache = new WeakMap<number[][], { start: Int32Array; list: Int32Array }>();
function bestCSR(best: number[][]): { start: Int32Array; list: Int32Array } {
  let c = csrCache.get(best);
  if (c) return c;
  const start = new Int32Array(best.length + 1);
  best.forEach((b, i) => { start[i + 1] = start[i] + b.length; });
  const list = new Int32Array(start[best.length]);
  best.forEach((b, i) => list.set(b, start[i]));
  c = { start, list };
  csrCache.set(best, c);
  return c;
}

function grow(X: number[][], best: number[][], idx: number[], M: number, depth: number, ptr: readonly number[] = []): Node {
  pulse();
  // X holds feature values, one row per position.
  // Leaf choice: the move that is best for the most positions here, or a pointer leaf if one does better.
  const votes = new Array(M).fill(0);
  for (const i of idx) for (const m of best[i]) votes[m]++;
  const major = votes.indexOf(Math.max(...votes));
  let leafNode: Node = { leaf: major };
  let right = votes[major];
  if (ptr.length && right < idx.length) {
    const p = cachedPointer(X, best, idx, ptr);
    if (p && p.right > right) { leafNode = p.node; right = p.right; }
  }
  if (depth === 0 || idx.length < 2 * MIN_LEAF || right === idx.length) return leafNode;
  const majorRight = votes[major];
  // only moves that are best somewhere here can win a side (day 53: the loops over every move were most of grow)
  const present: number[] = [];
  for (let m = 0; m < M; m++) if (votes[m]) present.push(m);
  let bestSplit: { f: number; t: number; score: number } | null = null;
  const F = X[idx[0]].length;
  const cols = columns(X), buf = new Int32Array(idx.length);
  const { start: bs, list: bl } = bestCSR(best);
  for (let f = 0; f < F; f++) {
    if (cols.skip[f]) continue;
    const rank = cols.rank[f];
    // distinct ranks here, in order: mark them when that is cheaper than sorting
    let D = 0;
    const range = cols.vals[f].length;
    if (range <= 4 * idx.length) {
      const mark = markBuffer.length >= range ? markBuffer : (markBuffer = new Uint8Array(range));
      for (const i of idx) mark[rank[i]] = 1;
      for (let r = 0; r < range; r++) if (mark[r]) { mark[r] = 0; buf[D++] = r; }
    } else {
      for (let k = 0; k < idx.length; k++) buf[k] = rank[idx[k]];
      const part = buf.subarray(0, idx.length).sort();
      for (let k = 0; k < part.length; k++) if (k === 0 || part[k] !== buf[D - 1]) buf[D++] = part[k];
    }
    if (D < 2) continue;
    // at most 16 thresholds per feature, spread over its values (kept as ranks)
    const step = Math.max(1, Math.floor(D / 16));
    const ts: number[] = [];
    for (let k = step; k < D; k += step) ts.push(buf[k]);
    // One pass: put each position in the bin between two thresholds, then every split's counts
    // are sums of bins (day 16: one pass per threshold made this half of a depth measurement).
    const B = ts.length + 1;
    const bins = new Int32Array(B * M), binCount = new Int32Array(B);
    for (const i of idx) {
      const v = rank[i];
      let lo = 0, hi = ts.length; // first threshold above v
      while (lo < hi) { const mid = (lo + hi) >> 1; if (v < ts[mid]) hi = mid; else lo = mid + 1; }
      binCount[lo]++;
      const row = lo * M;
      for (let q = bs[i], e = bs[i + 1]; q < e; q++) bins[row + bl[q]]++;
    }
    const below = new Int32Array(M), total = new Int32Array(M);
    for (let b = 0; b < B; b++) for (const m of present) total[m] += bins[b * M + m];
    let nlo = 0;
    for (let k = 0; k < ts.length; k++) {
      // positions below ts[k] are bins 0..k
      nlo += binCount[k];
      for (const m of present) below[m] += bins[k * M + m];
      const nhi = idx.length - nlo;
      if (nlo < MIN_LEAF || nhi < MIN_LEAF) continue;
      let maxLo = 0, maxHi = 0;
      for (const m of present) { if (below[m] > maxLo) maxLo = below[m]; if (total[m] - below[m] > maxHi) maxHi = total[m] - below[m]; }
      const score = maxLo + maxHi;
      if (!bestSplit || score > bestSplit.score) bestSplit = { f, t: cols.vals[f][ts[k]], score };
    }
  }
  // Splits are scored by majority leaves, so compare them with the majority leaf; a pointer leaf
  // then has to beat the whole subtree grown below the split.
  if (!bestSplit || bestSplit.score <= majorRight) return leafNode;
  const lo = idx.filter((i) => X[i][bestSplit!.f] < bestSplit!.t), hi = idx.filter((i) => X[i][bestSplit!.f] >= bestSplit!.t);
  // alt: the leaf this node would be if the tree stopped here, for the skill ladder
  const sub: Node = { f: bestSplit.f, t: bestSplit.t, lo: grow(X, best, lo, M, depth - 1, ptr), hi: grow(X, best, hi, M, depth - 1, ptr), alt: leafNode };
  if (leafNode !== null && 'ptr' in leafNode) {
    const subRight = idx.filter((i) => best[i].includes(predict(sub, X[i]))).length;
    if (subRight <= right) return leafNode;
  }
  return sub;
}

function predict(n: Node, x: number[]): number { return 'leaf' in n ? n.leaf : 'ptr' in n ? n.ptr.a * x[n.ptr.f] + n.ptr.b : predict(x[n.f] < n.t ? n.lo : n.hi, x); }

/** Features a tree splits on in its first `depth` levels, most important (nearest the root) first. */
function usedFeatures(n: Node, depth: number, out: number[] = []): number[] {
  if ('leaf' in n || 'ptr' in n || depth === 0) return out;
  if (!out.includes(n.f)) out.push(n.f);
  usedFeatures(n.lo, depth - 1, out);
  usedFeatures(n.hi, depth - 1, out);
  return out;
}

/**
 * Day 18: the learner writes its own lets. From the features its tree leans on most, it builds new
 * ones out of them, as a person names a quantity after noticing two that matter together: sums,
 * differences, products and remainders of pairs. Only what the tree chose on the studied half is
 * combined, so nothing about the tested half leaks in.
 */
/** Day 55: abs and remainders of each feature in `used`, without the pairs. */
function unaryFeatures(feats: Feature[], used: number[]): Feature[] {
  const out: Feature[] = [];
  for (const i of used) {
    const a = feats[i];
    out.push({ text: `(abs ${a.text})`, at: (x) => Math.abs(a.at(x)) });
    for (const m of [2, 3, 4]) out.push({ text: `(mod ${a.text} ${m})`, at: (x) => { const v = a.at(x); return v - m * Math.floor(v / m); } });
  }
  return out;
}

function composeFeatures(feats: Feature[], used: number[]): Feature[] {
  const top = used.slice(0, 6).map((i) => feats[i]);
  const out: Feature[] = [];
  for (let i = 0; i < top.length; i++) {
    const a = top[i];
    out.push({ text: `(abs ${a.text})`, at: (x) => Math.abs(a.at(x)) });
    for (const m of [2, 3, 4]) out.push({ text: `(mod ${a.text} ${m})`, at: (x) => { const v = a.at(x); return v - m * Math.floor(v / m); } });
    for (let j = i + 1; j < top.length; j++) {
      const b = top[j];
      out.push({ text: `(+ ${a.text} ${b.text})`, at: (x) => a.at(x) + b.at(x) });
      out.push({ text: `(- ${a.text} ${b.text})`, at: (x) => a.at(x) - b.at(x) });
      out.push({ text: `(* ${a.text} ${b.text})`, at: (x) => a.at(x) * b.at(x) });
      out.push({ text: `(abs (- ${a.text} ${b.text}))`, at: (x) => Math.abs(a.at(x) - b.at(x)) });
    }
  }
  return out;
}

/**
 * Moves to a win from every position, over reversed edges; once per graph (day 43: each of the five
 * learners rebuilt it, as arrays of arrays that held a 148,000-position game's 113 million edges
 * again, and the garbage collector stalled workers for longer than their heartbeat allows).
 */
const toGoCache = new WeakMap<CheapGraph, Int32Array>();
export function distanceToWin(g: CheapGraph): Int32Array {
  const hit = toGoCache.get(g);
  if (hit) return hit;
  const M = g.moves.length, n = g.count;
  const start = new Int32Array(n + 1);
  for (let i = 0; i < n * M; i++) { if ((i & 0xfffff) === 0) pulse(); const t = g.edges[i]; if (t >= 0) start[t + 1]++; }
  for (let t = 0; t < n; t++) start[t + 1] += start[t];
  const list = new Int32Array(start[n]), fill = start.slice(0, n);
  for (let s = 0; s < n; s++) { if ((s & 1023) === 0) pulse(); for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; if (t >= 0) list[fill[t]++] = s; } }
  const toGo = new Int32Array(n).fill(-1);
  const q = new Int32Array(n);
  let tail = 0;
  for (let s = 0; s < n; s++) if (g.won[s]) { toGo[s] = 0; q[tail++] = s; }
  for (let h = 0; h < tail; h++) {
    if ((h & 1023) === 0) pulse();
    const t = q[h];
    for (let i = start[t]; i < start[t + 1]; i++) { const s = list[i]; if (toGo[s] < 0) { toGo[s] = toGo[t] + 1; q[tail++] = s; } }
  }
  toGoCache.set(g, toGo);
  return toGo;
}

const cmpValues = (x: readonly number[], y: readonly number[]) => { for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] - y[k]; return 0; };

export function learnability(g: CheapGraph, seed = 1, features: 'raw' | 'gfl' | 'gfl2' | 'own' | 'skill' = 'raw', treeDepth = DEPTH): Learnt | null {
  const vecs = g.vecs;
  if (!vecs || vecs.some((v) => !v)) return null;
  const M = g.moves.length, n = g.count;
  const toGo = distanceToWin(g);
  let pool: number[] = [];
  for (let s = 0; s < n; s++) if (toGo[s] > 0) pool.push(s);
  // Day 50: positions are put in an order made from their own values and the seed, not from where the
  // search happened to number them. A designer measured one game from six start positions with the same
  // 80,640 reachable positions and got 5.93 to 7.25: a new start was a new shuffle of the same split.
  const key = new Uint32Array(n);
  for (const s of pool) {
    let h = (2166136261 ^ Math.imul(seed, 0x9e3779b1)) >>> 0;
    for (const v of vecs[s]!) { h = Math.imul(h ^ (v & 0xffff), 16777619); h = Math.imul(h ^ (v >>> 16), 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
    key[s] = h >>> 0;
  }
  pool.sort((a, b) => key[a] - key[b] || cmpValues(vecs[a]!, vecs[b]!));
  if (features === 'skill') {
    // Day 25: one position per class of positions no player can tell apart. Two red-team games padded
    // the position with values nothing reads, so every real position showed up many times and a
    // memorised table seemed to carry over to the tested half.
    const cls = bisimulation(g), kept = new Set<number>();
    pool = pool.filter((s) => !kept.has(cls[s]) && (kept.add(cls[s]), true));
  }
  if (pool.length < 4 * MIN_LEAF) return null;
  const sample = pool.slice(0, SAMPLE);
  const raw = sample.map((s) => vecs[s]!);
  if (raw.some((x) => x.length !== raw[0].length)) return null;
  let goalVec: number[] | undefined;
  for (let s = 0; s < n && !goalVec; s++) if (g.won[s]) goalVec = vecs[s]!;
  const feats = features === 'gfl' ? gflFeatures(raw) : features === 'gfl2' || features === 'own' || features === 'skill' ? gflFeatures(raw, goalVec, 2) : rawFeatures(raw[0].length);
  const ptr: number[] = [];
  const nBase = feats.length;
  if (features === 'skill') skillQuestions(g, sample, raw, goalVec, feats, ptr);
  const X = raw.map((x, i) => { if ((i & 255) === 0) pulse(); return feats.map((f) => f.at(x)); });
  // Day 26: the skill learner numbers moves in the order of their names (r1 r2 ... r10), not the
  // order they were declared in, so scrambling the declaration does not hide "press button x".
  const order = features === 'skill' ? naturalOrder(g.moves) : g.moves.map((_, m) => m);
  const rank = new Int32Array(M);
  order.forEach((m, r) => { rank[m] = r; });
  const best = sample.map((s) => { const out: number[] = []; for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; if (t >= 0 && toGo[t] === toGo[s] - 1) out.push(rank[m]); } return out; });
  const half = Math.floor(sample.length / 2);
  const train = Array.from({ length: half }, (_, i) => i), test = Array.from({ length: sample.length - half }, (_, i) => half + i);
  let tree = grow(X, best, train, M, treeDepth, ptr);
  if (features === 'own' || features === 'skill') {
    // Up to two rounds of lets over lets: combine what the last tree leaned on. A round is kept only
    // if a tree grown on one part of the studied half does better on its other part with the new
    // lets than without, so extra lets cannot just add ways to fit noise; the tested half is untouched.
    const partA = train.filter((_, k) => k % 2 === 0), partB = train.filter((_, k) => k % 2 === 1);
    const inner = () => { const t = grow(X, best, partA, M, treeDepth, ptr); return partB.filter((i) => best[i].includes(predict(t, X[i]))).length; };
    let score = inner();
    const tryLets = (seeds: number[]): boolean => tryExtra(composeFeatures(feats, seeds));
    const tryExtra = (extra: Feature[]): boolean => {
      if (!extra.length) return false;
      const width = feats.length;
      feats.push(...extra);
      raw.forEach((x, i) => { if ((i & 255) === 0) pulse(); for (const f of extra) X[i].push(f.at(x)); });
      const next = inner();
      if (next <= score) {
        feats.length = width;
        dropColumns(X, width);
        return false;
      }
      score = next;
      tree = grow(X, best, train, M, treeDepth, ptr);
      return true;
    };
    for (let round = 0; round < 2; round++) if (!tryLets(usedFeatures(tree, 3))) break;
    // Day 49: one more try with lets built also from what a tree on the plain values leans on. With many skill
    // questions the first tree can start on ones that lead nowhere (a mod-5 ring of valves: one split's gain
    // fell from 0.51 to 0.02), and the lets it needed were never formed. Kept only if it does better.
    if (features === 'skill' && nBase < feats.length) {
      const plain = usedFeatures(grow(X.map((r) => r.slice(0, nBase)), best, train, M, treeDepth, []), 3);
      const first = usedFeatures(tree, 3);
      const head = first.slice(0, 3);
      tryLets([...new Set([...head, ...plain.filter((f) => !head.includes(f)).slice(0, 3), ...first.slice(3)])]);
    }
    // Day 55: the remainders of what the tree asks anywhere, not only near its root. A tree whose first questions lead
    // nowhere can still ask the useful one deep down; on a ring of valves the let that every good split built
    // (the sum of the cells mod 3) was missing on one split in five, whose gain fell to 0 while the others had 0.4 to 0.7.
    if (features === 'skill') {
      const deep = usedFeatures(tree, DEPTH).filter((f) => f < nBase).slice(0, 24);
      const extra = unaryFeatures(feats, deep);
      if (extra.length) tryExtra(extra);
    }
  }
  const votes = new Array(M).fill(0);
  for (const i of train) for (const m of best[i]) votes[m]++;
  const fixedMove = votes.indexOf(Math.max(...votes));
  const treeRight = test.filter((i) => best[i].includes(predict(tree, X[i]))).length / test.length;
  const fixedRight = test.filter((i) => best[i].includes(fixedMove)).length / test.length;
  const gain = fixedRight >= 1 ? 0 : Math.max(0, (treeRight - fixedRight) / (1 - fixedRight));
  const say = (n: Node, depth: number): string => ('leaf' in n ? g.moves[order[n.leaf]]
    : 'ptr' in n ? `(move number ${n.ptr.a === 1 ? '' : `${n.ptr.a} x `}${feats[n.ptr.f].text}${n.ptr.b ? ` ${n.ptr.b > 0 ? '+' : '-'} ${Math.abs(n.ptr.b)}` : ''})`
    : depth === 0 ? '...' : `(if (< ${feats[n.f].text} ${n.t}) ${say(n.lo, depth - 1)} ${say(n.hi, depth - 1)})`);
  const splits = (n: Node): number => ('leaf' in n || 'ptr' in n ? 0 : 1 + splits(n.lo) + splits(n.hi));
  const gainOf = (t: Node) => { const r = test.filter((i) => best[i].includes(predict(t, X[i]))).length / test.length; return fixedRight >= 1 ? 0 : Math.max(0, (r - fixedRight) / (1 - fixedRight)); };
  // Day 33: a few tested positions each cut plays wrongly, so a designer can see what it is missing
  const wrongOf = (t: Node): Wrong[] => {
    const out: Wrong[] = [];
    for (const i of test) {
      const c = predict(t, X[i]);
      if (best[i].includes(c)) continue;
      out.push({ values: raw[i], chose: c >= 0 && c < M ? g.moves[order[c]] : '(no move)', best: best[i].map((m) => g.moves[order[m]]) });
      if (out.length >= WRONG_KEEP) break;
    }
    return out;
  };
  // Day 41: which mistakes it makes most, over all tested positions, so a designer sees where the gain stalls
  const mixOf = (t: Node): Mix => {
    const count = new Map<string, { chose: string; best: string[]; n: number }>();
    let wrong = 0;
    for (const i of test) {
      const c = predict(t, X[i]);
      if (best[i].includes(c)) continue;
      wrong++;
      const chose = c >= 0 && c < M ? g.moves[order[c]] : '(no move)';
      const bs = best[i].map((m) => g.moves[order[m]]);
      const key = `${chose} ${bs.join(' ')}`;
      const e = count.get(key) ?? { chose, best: bs, n: 0 };
      e.n++;
      count.set(key, e);
    }
    return { wrong, tested: test.length, top: [...count.values()].sort((a, b) => b.n - a.n).slice(0, MIX_KEEP) };
  };
  const ladder = features === 'skill' ? LADDER.map((d) => { const t = cut(tree, d); return { depth: d, gain: gainOf(t), splits: splits(t), wrong: wrongOf(t), mix: mixOf(t), rule: say(t, learnSettings.ruleDepth) }; }) : undefined;
  return { positions: sample.length, features, rule: say(tree, learnSettings.ruleDepth), tree: treeRight, fixed: fixedRight, gain, splits: splits(tree), ladder };
}

/** A tested position a rule plays wrongly: its values, the move the rule chose, and the best moves. */
export interface Wrong { values: number[]; chose: string; best: string[] }
const WRONG_KEEP = 20;
/** The commonest mistakes of a rule: the move it chose and the best moves, with how often (day 41). */
export interface Mix { wrong: number; tested: number; top: { chose: string; best: string[]; n: number }[] }
const MIX_KEEP = 5;

/** Tree depths of the skill ladder. */
const LADDER = [0, 1, 2, 3, 4, 6, 8];

export interface Skill {
  /** Gain and questions of the tree allowed each depth in LADDER. */
  steps: { depth: number; gain: number; splits: number }[];
  /** Questions of the shortest rule on the ladder that reaches 90% of the best gain. */
  questions: number;
  /** log2(1 + questions), or 0 when nothing much is learnable (best gain below MIN_GAIN). */
  bits: number;
  /** Up to WRONG_KEEP tested positions that rule plays wrongly (day 33). */
  wrong?: Wrong[];
  /** That rule's commonest mistakes (day 41). */
  mix?: Mix;
  /** That rule written out to learnSettings.ruleDepth levels (day 56). */
  rule?: string;
}
export const MIN_GAIN = 0.05;

/**
 * Day 21: depth as the length of what a skilled player knows. The learner may point at a move by
 * "the first cell where ..." (indexFeatures), so a one-sentence trick is a rule of 0 or 1
 * questions. The ladder cuts the learnt tree at each depth; the skill is the shortest of them that gets 90%
 * of the best gain, and the depth is its length in bits. Noise and corridors give 0 (nothing to
 * learn beyond the best fixed move), tricks give 0 or 1, puzzles whose good play takes many
 * distinctions give more.
 */
export function skillLadder(g: CheapGraph, seed = 1): Skill | null {
  // One tree, grown to full depth and cut at each depth of the ladder.
  const l = learnability(g, seed, 'skill');
  if (!l) return null;
  const full = l.ladder!;
  const steps = full.map(({ depth, gain, splits }) => ({ depth, gain, splits }));
  const top = Math.max(...steps.map((x) => x.gain));
  if (top < MIN_GAIN) return { steps, questions: 0, bits: 0, wrong: full[0].wrong, mix: full[0].mix, rule: full[0].rule };
  const k = steps.findIndex((x) => x.gain >= 0.9 * top);
  return { steps, questions: steps[k].splits, bits: Math.log2(1 + steps[k].splits), wrong: full[k].wrong, mix: full[k].mix, rule: full[k].rule };
}

/** log2 of the cheap players' ratio, times the gain: depth that experience can climb. */
export const learntDepth = (ratio: number, l: Learnt | null) => (l ? Math.log2(Math.max(1, ratio)) * l.gain : 0);
