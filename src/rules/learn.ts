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
  ladder?: { depth: number; gain: number; splits: number; wrong?: Wrong[]; mix?: Mix }[];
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

/** The pointer leaf over features `ptr` that is right most often here, with how often. */
function bestPointer(X: number[][], best: number[][], idx: number[], ptr: readonly number[]): { node: Node; right: number } | null {
  let out: { node: Node; right: number } | null = null;
  for (const f of ptr) for (const a of [1, 2, -1, -2]) {
    // b = the most common (move - a * feature) among best moves
    const count = new Map<number, number>();
    for (const i of idx) { const v = a * X[i][f]; for (const m of best[i]) count.set(m - v, (count.get(m - v) ?? 0) + 1); }
    // For one position, different best moves give different b, so count[b] is exactly how many
    // positions the pointer gets right (day 21: recounting every b took minutes with 360 moves).
    for (const [b, right] of count) if (!out || right > out.right) out = { node: { ptr: { f, a, b } }, right };
  }
  return out;
}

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
    const p = bestPointer(X, best, idx, ptr);
    if (p && p.right > right) { leafNode = p.node; right = p.right; }
  }
  if (depth === 0 || idx.length < 2 * MIN_LEAF || right === idx.length) return leafNode;
  const majorRight = votes[major];
  let bestSplit: { f: number; t: number; score: number } | null = null;
  const F = X[idx[0]].length;
  const cols = columns(X), buf = new Int32Array(idx.length);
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

/** Null when positions are not lists of numbers or too few can still win. */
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
 * Day 21: "the first cell where ..." as features, and as pointers to a move. Day 20's agents won
 * with puzzles whose perfect rule is one sentence ("press the button of the leftmost wrong lamp");
 * a decision tree needed eight levels to say it. With these, the sentence is one leaf.
 */
function indexFeatures(L: number, goal?: number[]): Feature[] {
  const first = (test: (x: number[], k: number) => boolean) => (x: number[]) => { for (let k = 0; k < L; k++) if (test(x, k)) return k + 1; return L + 1; };
  const last = (test: (x: number[], k: number) => boolean) => (x: number[]) => { for (let k = L - 1; k >= 0; k--) if (test(x, k)) return k + 1; return 0; };
  const out: Feature[] = [
    { text: `(min k :for k 1 ${L} :where (!= p<k> 0) :else ${L + 1})`, at: first((x, k) => x[k] !== 0) },
    { text: `(max k :for k 1 ${L} :where (!= p<k> 0) :else 0)`, at: last((x, k) => x[k] !== 0) },
  ];
  // Day 23: the cell holding the largest or smallest value (a red-team game's whole strategy was "hit a tallest tower").
  const argBy = (better: (a: number, b: number) => boolean) => (x: number[]) => { let k = 0; for (let j = 1; j < L; j++) if (better(x[j], x[k])) k = j; return k + 1; };
  out.push({ text: `(min k :for k 1 ${L} :where (= p<k> (max p<j> :for j 1 ${L})))`, at: argBy((a, b) => a > b) });
  out.push({ text: `(min k :for k 1 ${L} :where (= p<k> (min p<j> :for j 1 ${L})))`, at: argBy((a, b) => a < b) });
  if (goal && goal.length === L) {
    const gs = `[${goal.join(' ')}]`;
    out.push({ text: `(min k :for k 1 ${L} :where (!= p<k> (at (- k 1) ${gs})) :else ${L + 1})`, at: first((x, k) => x[k] !== goal[k]) });
    out.push({ text: `(max k :for k 1 ${L} :where (!= p<k> (at (- k 1) ${gs})) :else 0)`, at: last((x, k) => x[k] !== goal[k]) });
  }
  // Day 48: the first cell smaller than the one before it (where a row stops rising), and the largest or
  // smallest among the cells that are not 0, or not as in the won position. A red-team game was played
  // by "press the smallest item still left", and its taken items read 0, so "the smallest cell" missed.
  out.push({ text: `(min k :for k 2 ${L} :where (< p<k> p<k-1>) :else ${L + 1})`, at: (x) => { for (let k = 1; k < L; k++) if (x[k] < x[k - 1]) return k + 1; return L + 1; } });
  const argAmong = (keep: (x: number[], k: number) => boolean, better: (a: number, b: number) => boolean) => (x: number[]) => {
    let best = -1;
    for (let k = 0; k < L; k++) if (keep(x, k) && (best < 0 || better(x[k], x[best]))) best = k;
    return best + 1;
  };
  for (const [word, better] of [['largest', (a: number, b: number) => a > b], ['smallest', (a: number, b: number) => a < b]] as const) {
    out.push({ text: `(the ${word} cell that is not 0)`, at: argAmong((x, k) => x[k] !== 0, better) });
    if (goal && goal.length === L) out.push({ text: `(the ${word} cell not as in the won position)`, at: argAmong((x, k) => x[k] !== goal[k], better) });
  }
  return out;
}

/**
 * Day 52: the longest run of cells that are 0 (or as in the won position), along the row and around it as a
 * ring: where it starts, its length, and the cell just after it (which may point at a move). A red-team
 * ring of beads was played by "push the bead just after the widest empty stretch", which no single cell or
 * count could say. Asked last, of the whole position only, so they do not crowd out earlier questions.
 */
function runFeatures(L: number, goal?: number[]): { point: Feature[]; plain: Feature[] } {
  const point: Feature[] = [], plain: Feature[] = [];
  // the longest run of cells that are 0 (or as in the won position), along the row and around it as
  // a ring: where it starts, the cell just after it, and its length. A red-team ring of beads was played by
  // "push the bead just after the widest empty stretch", which no single cell or count could say.
  const tests: [string, (x: number[], k: number) => boolean][] = [['0', (x, k) => x[k] === 0]];
  if (goal && goal.length === L && goal.some((v) => v !== 0)) tests.push(['as in the won position', (x, k) => x[k] === goal[k]]);
  for (const [what, test] of tests) for (const ring of [false, true]) {
    const run = (x: number[]) => {
      let bestStart = -1, bestLen = 0;
      if (ring) {
        // start each run just after a cell that fails the test; a row where every cell passes is one run from cell 1
        let any = -1;
        for (let k = 0; k < L; k++) if (!test(x, k)) { any = k; break; }
        if (any < 0) return { start: 0, len: L };
        for (let i = 1; i <= L; i++) {
          const k = (any + i) % L;
          if (!test(x, k)) continue;
          if (test(x, (k + L - 1) % L)) continue;
          let len = 0;
          while (len < L && test(x, (k + len) % L)) len++;
          if (len > bestLen || (len === bestLen && k < bestStart)) { bestLen = len; bestStart = k; }
        }
      } else {
        for (let k = 0; k < L; k++) {
          if (!test(x, k) || (k > 0 && test(x, k - 1))) continue;
          let len = 0;
          while (k + len < L && test(x, k + len)) len++;
          if (len > bestLen) { bestLen = len; bestStart = k; }
        }
      }
      return { start: bestStart, len: bestLen };
    };
    const where = ring ? ' around the ring' : '';
    plain.push({ text: `(where the longest run of cells that are ${what}${where} starts)`, at: (x) => run(x).start + 1 });
    point.push({ text: `(the cell just after the longest run of cells that are ${what}${where})`, at: (x) => { const r = run(x); if (r.start < 0) return 0; const after = r.start + r.len; return ring ? (after % L) + 1 : after + 1; } });
    plain.push({ text: `(the length of the longest run of cells that are ${what}${where})`, at: (x) => run(x).len });
  }
  return { point, plain };
}

/**
 * Moves to a win from every position, over reversed edges; once per graph (day 43: each of the five
 * learners rebuilt it, as arrays of arrays that held a 148,000-position game's 113 million edges
 * again, and the garbage collector stalled workers for longer than their heartbeat allows).
 */
const toGoCache = new WeakMap<CheapGraph, Int32Array>();
function distanceToWin(g: CheapGraph): Int32Array {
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
    const tryLets = (seeds: number[]): boolean => {
      const extra = composeFeatures(feats, seeds);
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
  const ladder = features === 'skill' ? LADDER.map((d) => { const t = cut(tree, d); return { depth: d, gain: gainOf(t), splits: splits(t), wrong: wrongOf(t), mix: mixOf(t) }; }) : undefined;
  return { positions: sample.length, features, rule: say(tree, learnSettings.ruleDepth), tree: treeRight, fixed: fixedRight, gain, splits: splits(tree), ladder };
}

/**
 * The skill learner's questions beyond the plain values, in a fixed order (the order breaks ties, so
 * scores depend on it). Each red team that broke the measure added a kind, by one principle: whatever
 * the rules can say, or a player reading them can see, the learner may ask. Pointer questions (a leaf
 * may name "move number a x value + b") go in `ptr`, up to 48 from the rules and 64 in all.
 */
function skillQuestions(g: CheapGraph, sample: number[], raw: number[][], goal: number[] | undefined, feats: Feature[], ptr: number[]): void {
  const M = g.moves.length, L = raw[0].length;
  const add = (f: Feature, point: boolean, cap = 64) => { if (point && ptr.length < cap) ptr.push(feats.length); feats.push(f); };
  // Day 21: "the first cell where ...", the largest or smallest cell (day 23), the first cell not as won
  const idxF = indexFeatures(L, goal);
  for (const f of idxF) add(f, true, Infinity);
  // Day 48: the same index questions inside each family of state names (c1 ... c6), counted from its first
  // member, so a value kept beside the family (a pile's top) does not get in the way.
  if (g.names && g.names.length === L) {
    const fams = new Map<string, number[]>();
    for (const i of naturalOrder(g.names)) { const key = g.names[i].replace(/\d+/g, '#'); if (key.includes('#')) fams.set(key, [...(fams.get(key) ?? []), i]); }
    for (const [key, cells] of fams) {
      if (cells.length < 3 || cells.length === L) continue;
      const sub = (x: number[]) => cells.map((i) => x[i]);
      for (const f of indexFeatures(cells.length, goal ? sub(goal) : undefined)) add({ text: `(in ${key}: ${f.text})`, at: (x) => f.at(sub(x)) }, true);
    }
  }
  // Day 23: every expression in the game's lets, guards and moves; those that take whole values within
  // reach of a move number may also point. Day 38 added each move family's own conditions to these.
  const probe = raw.slice(0, 200);
  const rules = (g.extra ?? []).filter((f) => { try { return probe.every((x) => Number.isFinite(f.at(x))); } catch { return false; } });
  for (const f of rules) add(f, probe.every((x) => { const v = f.at(x); return Number.isInteger(v) && v >= -M && v <= 2 * M; }), 48);
  // Day 46: on arrangements, one cell read through another (p<p1>), a value's home in the won position,
  // and the number in the cell an index question points at ("the number in the first wrong cell").
  const ind = indirectFeatures(raw, goal);
  for (const f of ind) add(f, true);
  if (ind.length) for (const f of idxF) add({ text: `p<${f.text}>`, at: (x) => { const k = f.at(x); return k >= 1 && k <= L ? x[k - 1] : -1; } }, true);
  // Day 48: an arrangement read the other way round, value to place: the same index questions about
  // where each value is, and the place they point at ("the card that comes next in order"). A red-team
  // queue was played by "send the first value that sits before the one less than it to the back".
  if (ind.length) {
    const base = raw[0].every((v) => v >= 1) ? 1 : 0;
    const inverse = new Map<number[], number[]>();
    const inv = (x: number[]) => { let y = inverse.get(x); if (!y) { y = new Array(L); x.forEach((v, k) => { y![v - base] = k + 1; }); inverse.set(x, y); } return y; };
    const invGoal = goal ? (() => { const y = new Array(L); goal.forEach((v, k) => { y[v - base] = k + 1; }); return y; })() : undefined;
    for (const f of indexFeatures(L, invGoal)) {
      add({ text: `(on values: ${f.text})`, at: (x) => f.at(inv(x)) }, true);
      add({ text: `(the place of value number ${f.text})`, at: (x) => { const y = inv(x), k = f.at(y); return k >= 1 && k <= L ? y[k - 1] : -1; } }, true);
    }
  }
  // Day 43: one move ahead: the first member of a move family whose move raises or lowers a value. Day 49:
  // the member that brings the won position closest, alone or then a single move. These get a cap of
  // their own, so a game with many rule expressions still has them.
  const cap = Math.max(64, ptr.length + 24);
  for (const f of stepFeatures(g, sample, raw)) add(f, true, cap);
  if (goal) {
    const { which, amount, odd } = progressFeatures(g, sample, raw, goal);
    which.forEach((f, i) => { add(f, true, cap); add(amount[i], false); });
    for (const f of odd) add(f, true, cap);
  }
  const runs = runFeatures(L, goal);
  for (const f of runs.point) add(f, true, cap + 4);
  for (const f of runs.plain) add(f, false);
}

/** For cells whose values are cell numbers (1..L or 0..L-1): p<p_k>, and with a won position, home(p_k) and p<home(p_k)>. */
function indirectFeatures(raw: number[][], goal?: number[]): Feature[] {
  const L = raw[0]?.length ?? 0;
  if (L < 2 || L > 64) return [];
  const probe = raw.slice(0, 500);
  // Only where the position is an arrangement of the cell numbers themselves (every value once): there a
  // value names a cell. On other games (a mod-5 ring of valves) these questions crowded out the lets the
  // learner builds and one split's gain fell from 0.51 to 0.01.
  const arrangement = (base: number) => probe.every((x) => { const seen = new Uint8Array(L); for (const v of x) { if (!Number.isInteger(v) || v < base || v >= base + L || seen[v - base]) return false; seen[v - base] = 1; } return true; });
  if (!arrangement(1) && !arrangement(0)) return [];
  const out: Feature[] = [];
  for (const base of [1, 0]) {
    const isIndex = (v: number) => Number.isInteger(v) && v >= base && v < base + L;
    const cell = (x: number[], v: number) => (isIndex(v) ? x[v - base] : -1);
    const home = goal ? (v: number) => { const k = goal.indexOf(v); return k < 0 ? -1 : k + base; } : null;
    const name = (t: string) => (base === 1 ? `p<${t}>` : `p<${t}+1>`);
    for (let k = 0; k < L; k++) {
      if (!probe.every((x) => isIndex(x[k]))) continue;
      out.push({ text: name(`p${k + 1}`), at: (x) => cell(x, x[k]) });
      if (home && goal!.every(isIndex)) {
        out.push({ text: `(home of p${k + 1} in the won position)`, at: (x) => home(x[k]) });
        out.push({ text: name(`(home of p${k + 1})`), at: (x) => cell(x, home(x[k])) });
      }
    }
    if (out.length) break;
  }
  return out;
}

/** Families of moves (names that differ only in their numbers) with 3 or more members, in name order. */
function moveFamilies(g: CheapGraph): { key: string; members: number[]; rank: Int32Array }[] {
  const order = naturalOrder(g.moves);
  const rank = new Int32Array(g.moves.length);
  order.forEach((m, r) => { rank[m] = r; });
  const groups = new Map<string, number[]>();
  for (const m of order) { const key = g.moves[m].replace(/\d+/g, '#'); if (key.includes('#')) groups.set(key, [...(groups.get(key) ?? []), m]); }
  return [...groups].filter(([, members]) => members.length >= 3).map(([key, members]) => ({ key, members, rank }));
}

/** Work allowed for the one-move-ahead questions of a game, in member-times-position steps. */
const AHEAD_BUDGET = 3e8;

/**
 * Day 43: for each family of moves and each value of the position, "the first member, in name order,
 * whose move raises (or lowers) that value", as its move number. Read from the game's own edges, one
 * move ahead of the position.
 */
function stepFeatures(g: CheapGraph, sample: number[], raw: number[][]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs!;
  const varying: number[] = [];
  for (let v = 0; v < L && varying.length < 16; v++) if (raw.some((x) => x[v] !== raw[0][v])) varying.push(v);
  const out: Feature[] = [];
  let budget = AHEAD_BUDGET;
  for (const { key, members, rank } of moveFamilies(g)) {
    for (const v of varying) for (const dir of [1, -1]) {
      budget -= members.length * sample.length;
      if (budget < 0) return out;
      const value = new Map<number[], number>();
      sample.forEach((st, i) => {
        if ((i & 1023) === 0) pulse();
        const x = vecs[st]!;
        let r = -1;
        for (const m of members) { const t = g.edges[st * M + m]; if (t >= 0 && dir * (vecs[t]![v] - x[v]) > 0) { r = rank[m]; break; } }
        value.set(raw[i], r);
      });
      out.push({ text: `(first ${key} that ${dir > 0 ? 'raises' : 'lowers'} p${v + 1})`, at: (x) => value.get(x) ?? -1 });
    }
  }
  return out;
}

/**
 * Day 49: progress toward the won position, the number of cells as they are there. For each family: the
 * member whose move adds the most of it (which may point at a move), and how many it adds; and the same
 * for that member followed by each single move (a dial set, then "go"). Two red-team games hid a
 * one-sentence rule in a count over the cells a move flips, and in a value set by one move and used by
 * the next.
 */
function progressFeatures(g: CheapGraph, sample: number[], raw: number[][], goal: number[]): { which: Feature[]; amount: Feature[]; odd: Feature[] } {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs!;
  const which: Feature[] = [], amount: Feature[] = [], odd: Feature[] = [];
  const right = new Int32Array(g.count).fill(-1);
  const rightOf = (st: number) => { let r = right[st]; if (r < 0) { const y = vecs[st]!; r = 0; for (let k = 0; k < L; k++) if (y[k] === goal[k]) r++; right[st] = r; } return r; };
  const families = moveFamilies(g);
  const singles = naturalOrder(g.moves).filter((m) => !/\d/.test(g.moves[m])).slice(0, 4);
  let budget = AHEAD_BUDGET;
  for (const { key, members, rank } of families) {
    for (const then of [-1, ...singles]) {
      budget -= members.length * sample.length * (then < 0 ? 1 : 2);
      if (budget < 0) return { which, amount, odd };
      const arg = new Map<number[], number>(), gain = new Map<number[], number>();
      sample.forEach((st, i) => {
        if ((i & 1023) === 0) pulse();
        const base = rightOf(st);
        let bestR = -1, bestD = -Infinity;
        for (const m of members) {
          let t = g.edges[st * M + m];
          if (t >= 0 && then >= 0 && !g.won[t]) t = g.edges[t * M + then];
          if (t < 0) continue;
          const d = rightOf(t) - base;
          if (d > bestD) { bestD = d; bestR = rank[m]; }
        }
        arg.set(raw[i], bestR);
        gain.set(raw[i], bestD === -Infinity ? 0 : bestD);
      });
      const how = then < 0 ? key : `${key} then ${g.moves[then]}`;
      which.push({ text: `(the ${how} that puts the most cells as they are when won)`, at: (x) => arg.get(x) ?? -1 });
      amount.push({ text: `(how many cells the best ${how} puts as they are when won)`, at: (x) => gain.get(x) ?? 0 });
    }
    // Day 52: the first member whose move puts an odd number of cells right (cells not as won before, as won
    // after). A red-team ring of lamps was played perfectly by "press a button with an odd number of lit
    // lamps under it"; the counts were there, their parity was not.
    budget -= members.length * sample.length * L / 8;
    if (budget < 0) return { which, amount, odd };
    const firstOdd = new Map<number[], number>();
    sample.forEach((st, i) => {
      if ((i & 1023) === 0) pulse();
      const x = vecs[st]!;
      let r = -1;
      for (const m of members) {
        const t = g.edges[st * M + m];
        if (t < 0) continue;
        const y = vecs[t]!;
        let fixed = 0;
        for (let k = 0; k < L; k++) if (x[k] !== goal[k] && y[k] === goal[k]) fixed++;
        if (fixed & 1) { r = rank[m]; break; }
      }
      firstOdd.set(raw[i], r);
    });
    odd.push({ text: `(the first ${key} that puts an odd number of cells as they are when won)`, at: (x) => firstOdd.get(x) ?? -1 });
  }
  return { which, amount, odd };
}

/** Move indices sorted by name, a number at the end of a name compared as a number. */
export function naturalOrder(names: readonly string[]): number[] {
  const key = names.map((n) => { const m = /^(.*?)(-?\d+)$/.exec(n); return m ? { p: m[1], v: Number(m[2]) } : { p: n, v: -Infinity }; });
  return names.map((_, i) => i).sort((i, j) => (key[i].p < key[j].p ? -1 : key[i].p > key[j].p ? 1 : key[i].v - key[j].v || i - j));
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
  if (top < MIN_GAIN) return { steps, questions: 0, bits: 0, wrong: full[0].wrong, mix: full[0].mix };
  const k = steps.findIndex((x) => x.gain >= 0.9 * top);
  return { steps, questions: steps[k].splits, bits: Math.log2(1 + steps[k].splits), wrong: full[k].wrong, mix: full[k].mix };
}

/** log2 of the cheap players' ratio, times the gain: depth that experience can climb. */
export const learntDepth = (ratio: number, l: Learnt | null) => (l ? Math.log2(Math.max(1, ratio)) * l.gain : 0);
