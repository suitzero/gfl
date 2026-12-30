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
import type { CheapGraph } from './cheap';
import { mulberry } from './judge';

export const SAMPLE = 20000;
export const DEPTH = 8;
export const MIN_LEAF = 5;

export interface Learnt {
  /** Positions studied and tested (half each). */
  positions: number;
  /** Which learner: raw numbers (day 12) or short GFL expressions (day 13). */
  features: 'raw' | 'gfl' | 'gfl2' | 'own';
  /** The learnt tree's first questions, as GFL text, most important first. */
  rule: string;
  /** Share of tested positions where the tree's move is a best move. */
  tree: number;
  /** The same for the best single move, chosen on the studied half. */
  fixed: number;
  gain: number;
}

type Node = { leaf: number } | { f: number; t: number; lo: Node; hi: Node };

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
export function rawFeatures(L: number): Feature[] {
  return Array.from({ length: L }, (_, i) => ({ text: `p${i + 1}`, at: (x: number[]) => x[i] }));
}

/**
 * Day 13's learner splits on short GFL expressions instead: the forms agents used all week to say
 * what matters in a position (differences and comparisons of two names, how many names hold a value,
 * a digit of a packed number, a remainder). Each is at most one operator over names and small numbers,
 * so a learnt tree reads as a short (cond ...) of GFL.
 */
export function gflFeatures(vecs: number[][], goal?: number[], level: 1 | 2 = 1): Feature[] {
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

function grow(X: number[][], best: number[][], idx: number[], M: number, depth: number): Node {
  // X holds feature values, one row per position.
  // Leaf choice: the move that is best for the most positions here.
  const votes = new Array(M).fill(0);
  for (const i of idx) for (const m of best[i]) votes[m]++;
  const leaf = votes.indexOf(Math.max(...votes));
  const right = votes[leaf];
  if (depth === 0 || idx.length < 2 * MIN_LEAF || right === idx.length) return { leaf };
  let bestSplit: { f: number; t: number; score: number } | null = null;
  const F = X[idx[0]].length;
  for (let f = 0; f < F; f++) {
    const vals = [...new Set(idx.map((i) => X[i][f]))].sort((a, b) => a - b);
    if (vals.length < 2) continue;
    // at most 16 thresholds per feature, spread over its values
    const step = Math.max(1, Math.floor(vals.length / 16));
    const ts: number[] = [];
    for (let k = step; k < vals.length; k += step) ts.push(vals[k]);
    // One pass: put each position in the bin between two thresholds, then every split's counts
    // are sums of bins (day 16: one pass per threshold made this half of a depth measurement).
    const B = ts.length + 1;
    const bins = new Int32Array(B * M), binCount = new Int32Array(B);
    for (const i of idx) {
      const v = X[i][f];
      let lo = 0, hi = ts.length; // first threshold above v
      while (lo < hi) { const mid = (lo + hi) >> 1; if (v < ts[mid]) hi = mid; else lo = mid + 1; }
      binCount[lo]++;
      for (const m of best[i]) bins[lo * M + m]++;
    }
    const below = new Int32Array(M), total = new Int32Array(M);
    for (let b = 0; b < B; b++) for (let m = 0; m < M; m++) total[m] += bins[b * M + m];
    let nlo = 0;
    for (let k = 0; k < ts.length; k++) {
      // positions below ts[k] are bins 0..k
      nlo += binCount[k];
      for (let m = 0; m < M; m++) below[m] += bins[k * M + m];
      const nhi = idx.length - nlo;
      if (nlo < MIN_LEAF || nhi < MIN_LEAF) continue;
      let maxLo = 0, maxHi = 0;
      for (let m = 0; m < M; m++) { if (below[m] > maxLo) maxLo = below[m]; if (total[m] - below[m] > maxHi) maxHi = total[m] - below[m]; }
      const score = maxLo + maxHi;
      if (!bestSplit || score > bestSplit.score) bestSplit = { f, t: ts[k], score };
    }
  }
  if (!bestSplit || bestSplit.score <= right) return { leaf };
  const lo = idx.filter((i) => X[i][bestSplit!.f] < bestSplit!.t), hi = idx.filter((i) => X[i][bestSplit!.f] >= bestSplit!.t);
  return { f: bestSplit.f, t: bestSplit.t, lo: grow(X, best, lo, M, depth - 1), hi: grow(X, best, hi, M, depth - 1) };
}

const predict = (n: Node, x: number[]): number => ('leaf' in n ? n.leaf : predict(x[n.f] < n.t ? n.lo : n.hi, x));

/** Null when positions are not lists of numbers or too few can still win. */
/** Features a tree splits on in its first `depth` levels, most important (nearest the root) first. */
function usedFeatures(n: Node, depth: number, out: number[] = []): number[] {
  if ('leaf' in n || depth === 0) return out;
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

export function learnability(g: CheapGraph, seed = 1, features: 'raw' | 'gfl' | 'gfl2' | 'own' = 'raw'): Learnt | null {
  const vecs = g.vecs;
  if (!vecs || vecs.some((v) => !v)) return null;
  const M = g.moves.length, n = g.count;
  // distance to a win, over reversed edges
  const preds: number[][] = Array.from({ length: n }, () => []);
  for (let s = 0; s < n; s++) for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; if (t >= 0) preds[t].push(s); }
  const toGo = new Int32Array(n).fill(-1);
  const q: number[] = [];
  for (let s = 0; s < n; s++) if (g.won[s]) { toGo[s] = 0; q.push(s); }
  for (let h = 0; h < q.length; h++) for (const s of preds[q[h]]) if (toGo[s] < 0) { toGo[s] = toGo[q[h]] + 1; q.push(s); }
  const pool: number[] = [];
  for (let s = 0; s < n; s++) if (toGo[s] > 0) pool.push(s);
  if (pool.length < 4 * MIN_LEAF) return null;
  const rand = mulberry(seed);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const sample = pool.slice(0, SAMPLE);
  const raw = sample.map((s) => vecs[s]!);
  if (raw.some((x) => x.length !== raw[0].length)) return null;
  let goalVec: number[] | undefined;
  for (let s = 0; s < n && !goalVec; s++) if (g.won[s]) goalVec = vecs[s]!;
  const feats = features === 'gfl' ? gflFeatures(raw) : features === 'gfl2' || features === 'own' ? gflFeatures(raw, goalVec, 2) : rawFeatures(raw[0].length);
  const X = raw.map((x) => feats.map((f) => f.at(x)));
  const best = sample.map((s) => { const out: number[] = []; for (let m = 0; m < M; m++) { const t = g.edges[s * M + m]; if (t >= 0 && toGo[t] === toGo[s] - 1) out.push(m); } return out; });
  const half = Math.floor(sample.length / 2);
  const train = Array.from({ length: half }, (_, i) => i), test = Array.from({ length: sample.length - half }, (_, i) => half + i);
  let tree = grow(X, best, train, M, DEPTH);
  if (features === 'own') {
    // Up to two rounds of lets over lets: combine what the last tree leaned on. A round is kept only
    // if a tree grown on one part of the studied half does better on its other part with the new
    // lets than without, so extra lets cannot just add ways to fit noise; the tested half is untouched.
    const partA = train.filter((_, k) => k % 2 === 0), partB = train.filter((_, k) => k % 2 === 1);
    const inner = () => { const t = grow(X, best, partA, M, DEPTH); return partB.filter((i) => best[i].includes(predict(t, X[i]))).length; };
    let score = inner();
    for (let round = 0; round < 2; round++) {
      const extra = composeFeatures(feats, usedFeatures(tree, 3));
      if (!extra.length) break;
      const width = feats.length;
      feats.push(...extra);
      raw.forEach((x, i) => { for (const f of extra) X[i].push(f.at(x)); });
      const next = inner();
      if (next <= score) {
        feats.length = width;
        X.forEach((row) => { row.length = width; });
        break;
      }
      score = next;
      tree = grow(X, best, train, M, DEPTH);
    }
  }
  const votes = new Array(M).fill(0);
  for (const i of train) for (const m of best[i]) votes[m]++;
  const fixedMove = votes.indexOf(Math.max(...votes));
  const treeRight = test.filter((i) => best[i].includes(predict(tree, X[i]))).length / test.length;
  const fixedRight = test.filter((i) => best[i].includes(fixedMove)).length / test.length;
  const gain = fixedRight >= 1 ? 0 : Math.max(0, (treeRight - fixedRight) / (1 - fixedRight));
  const say = (n: Node, depth: number): string => ('leaf' in n ? g.moves[n.leaf] : depth === 0 ? '...' : `(if (< ${feats[n.f].text} ${n.t}) ${say(n.lo, depth - 1)} ${say(n.hi, depth - 1)})`);
  return { positions: sample.length, features, rule: say(tree, 2), tree: treeRight, fixed: fixedRight, gain };
}

/** log2 of the cheap players' ratio, times the gain: depth that experience can climb. */
export const learntDepth = (ratio: number, l: Learnt | null) => (l ? Math.log2(Math.max(1, ratio)) * l.gain : 0);
