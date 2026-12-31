/**
 * The questions the skill learner may ask about a position (day 21 onward), in one place. Each red-team
 * round that found a one-sentence rule the learner could not say added the questions a player reading
 * the rules and the board would ask: cells and runs (index and run questions), the rules' own
 * expressions, one cell read through another, the row read from value to place, and one move ahead
 * (step and progress questions). skillQuestions() assembles them in the order the learner sees them.
 */
import type { CheapGraph } from './cheap';
import { pulse } from './beat';
import type { Feature } from './learn';
import { AHEAD_BUDGET, families, moveFamilies, moveRanks, naturalOrder } from './names';
import { bitFeatures, cyclicFeatures, foldFeatures, linearFeatures, popFeatures } from './solved';

export { naturalOrder } from './names';
export { bitFeatures, cyclicFeatures, foldFeatures, linearFeatures, popFeatures } from './solved';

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
 * The skill learner's questions beyond the plain values, in a fixed order (the order breaks ties, so
 * scores depend on it). Each red team that broke the measure added a kind, by one principle: whatever
 * the rules can say, or a player reading them can see, the learner may ask. Pointer questions (a leaf
 * may name "move number a x value + b") go in `ptr`, up to 48 from the rules and 64 in all.
 */
export function skillQuestions(g: CheapGraph, sample: number[], raw: number[][], goal: number[] | undefined, feats: Feature[], ptr: number[]): void {
  const M = g.moves.length, L = raw[0].length;
  const add = (f: Feature, point: boolean, cap = 64) => { if (point && ptr.length < cap) ptr.push(feats.length); feats.push(f); };
  // Day 21: "the first cell where ...", the largest or smallest cell (day 23), the first cell not as won
  const idxF = indexFeatures(L, goal);
  for (const f of idxF) add(f, true, Infinity);
  // Day 48: the same index questions inside each family of state names (c1 ... c6), counted from its first
  // member, so a value kept beside the family (a pile's top) does not get in the way.
  if (g.names && g.names.length === L) {
    const fams = families(g.names);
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
    }    // Day 65: the places of the values taken in the won position's order, and where that row last goes down. A
    // red-team deck, played by pulling any card to the front, was won by "pull the latest card in the goal order
    // that lies behind the card after it": the cards that never move are the tail of the goal order.
    const lastDown = (y: number[]) => { for (let k = L - 2; k >= 0; k--) if (y[k] > y[k + 1]) return k + 1; return 0; };
    const rows: [string, (x: number[]) => number[]][] = [['values', inv]];
    if (goal) {
      const order = new Map<number[], number[]>();
      rows.push(['values in won order', (x) => { let y = order.get(x); if (!y) { const iv = inv(x); y = goal.map((v) => iv[v - base]); order.set(x, y); } return y; }]);
    }
    for (const [what, row] of rows) {
      add({ text: `(on ${what}: the last place larger than the one after it)`, at: (x) => lastDown(row(x)) }, true);
      add({ text: `(on ${what}: the place at the last one larger than the one after it)`, at: (x) => { const y = row(x), k = lastDown(y); return k ? y[k - 1] : -1; } }, true, Infinity);
      add({ text: `(on ${what}: the place after the last one larger than the one after it)`, at: (x) => { const y = row(x), k = lastDown(y); return k ? y[k] : -1; } }, true, Infinity);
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
  // Day 69: a family that holds each of its own cell numbers once is a set of loops (cell k points at cell p<k>)
  for (const f of cycleFeatures(g, raw)) add(f, true, Infinity);
  // Day 69: a grid whose rows (or columns) each read as one number, their sum, when those numbers are all different
  for (const { f, point } of gridLineFeatures(g, raw, goal)) add(f, point, point ? Infinity : 64);
  for (const f of markerFeatures(g, sample, raw)) add(f, true, cap + 4);
  // Day 68: several won positions: cells as in the nearest one, and the move that adds the most of them
  for (const f of wonSetFeatures(g, sample, raw)) add(f, true, cap + 6);
  const runs = runFeatures(L, goal);
  for (const f of runs.point) add(f, true, cap + 4);
  for (const f of runs.plain) add(f, false);
  // Day 58: where every move adds a constant to the cells modulo one prime, the presses that win
  { const lin = linearFeatures(g, sample, raw, goal); for (const f of lin.length ? lin : cyclicFeatures(g, sample, raw, goal)) add(f, true, Infinity); }
  // Day 59: a number every move changes one bit at a time, read as its row of bits
  for (const f of bitFeatures(g, sample, raw)) add(f, false);
  // Day 68: numbers changed by powers of two, read as their counts of 1 bits
  for (const f of popFeatures(g, sample, raw)) add(f, true, Infinity);
  // Day 61: a target carried along a family of cells
  if (goal) for (const f of foldFeatures(g, sample, raw, goal)) add(f, true, Infinity);
}

/**
 * Day 65: a value that names a cell of a family (a marker, a cursor, a head): the cells it marks and beside it
 * around the family as a ring, and the first move after which the marked cell equals the one beside it. A
 * red-team ring of dials, whose keys add a shuffled amount to the dial under a marker that then steps on, was
 * won by "press the key that makes the dial under the marker equal to the dial behind it".
 */
function markerFeatures(g: CheapGraph, sample: number[], raw: number[][]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!vecs || !g.names || g.names.length !== L || M < 2) return [];
  const probe = raw.slice(0, 500), out: Feature[] = [];
  const { rank } = moveRanks(g.moves);
  let budget = AHEAD_BUDGET;
  for (const [key, cells] of families(g.names)) {
    const n = cells.length;
    if (n < 3) continue;
    for (let v = 0; v < L; v++) {
      if (cells.includes(v)) continue;
      const base = [1, 0].find((b) => probe.every((x) => Number.isInteger(x[v]) && x[v] >= b && x[v] < b + n) && new Set(probe.map((x) => x[v])).size > 1);
      if (base === undefined) continue;
      const at = (x: number[], off: number) => cells[(((x[v] - base + off) % n) + n) % n];
      const name = g.names[v];
      for (const [off, word] of [[0, 'marked by'], [-1, 'before the one marked by'], [1, 'after the one marked by']] as const)
        out.push({ text: `(the ${key} cell ${word} ${name})`, at: (x) => x[at(x, off)] });
      for (const [off, word] of [[-1, 'before'], [1, 'after']] as const) {
        budget -= M * sample.length;
        if (budget < 0) return out;
        const which = new Map<number[], number>();
        sample.forEach((st, i) => {
          if ((i & 1023) === 0) pulse();
          const x = raw[i], a = at(x, 0), b = at(x, off);
          let r = -1;
          for (let m = 0; m < M; m++) {
            const t = g.edges[st * M + m];
            if (t >= 0 && vecs[t]![a] === vecs[t]![b] && (r < 0 || rank[m] < r)) r = rank[m];
          }
          which.set(x, r);
        });
        out.push({ text: `(the first move after which the ${key} cell marked by ${name} equals the one ${word} it)`, at: (x) => which.get(x) ?? -1 });
      }
    }
  }
  return out;
}

/**
 * Day 68: where a game has several won positions (up to 64), how many cells are as in the nearest of them, and the
 * first move that adds the most such cells. A red team's six vanes, each bolted to its post a different number of
 * notches round, won when all point the same true way; "turn a vane that disagrees with the most common true
 * direction" scored 6.63, because the learner counted cells as in one won position only, and here there were eight.
 */
function wonSetFeatures(g: CheapGraph, sample: number[], raw: number[][]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!vecs || L === 0 || M < 2) return [];
  const seen = new Set<string>(), wins: number[][] = [];
  for (let s = 0; s < g.count; s++) if (g.won[s]) {
    const key = vecs[s]!.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    wins.push(vecs[s]!);
    if (wins.length > 64) return [];
  }
  if (wins.length < 2) return [];
  const W = wins.length;

  const { rank } = moveRanks(g.moves);
  const nearOf = new Map<number[], number>(), move = new Map<number[], number>();
  const counts = new Int32Array(W);
  sample.forEach((st, i) => {
    if ((i & 1023) === 0) pulse();
    const x = raw[i];
    let base = 0;
    wins.forEach((w, j) => { let c = 0; for (let k = 0; k < L; k++) if (x[k] === w[k]) c++; counts[j] = c; if (c > base) base = c; });
    nearOf.set(x, base);
    let r = -1, bestGain = 0;
    for (let m = 0; m < M; m++) {
      const t = g.edges[st * M + m];
      if (t < 0) continue;
      const y = vecs[t]!;
      let top = 0;
      for (let j = 0; j < W; j++) {
        let c = counts[j];
        const w = wins[j];
        for (let k = 0; k < L; k++) if (x[k] !== y[k]) c += (y[k] === w[k] ? 1 : 0) - (x[k] === w[k] ? 1 : 0);
        if (c > top) top = c;
      }
      const gain = top - base;
      if (gain > bestGain || (gain === bestGain && gain > 0 && rank[m] < r)) { bestGain = gain; r = rank[m]; }
    }
    move.set(x, r);
  });

  return [
    { text: '(the most cells as in any one won position)', at: (x) => nearOf.get(x) ?? -1 },
    { text: '(the first move that adds the most cells as in a won position)', at: (x) => move.get(x) ?? -1 },
  ];
}

/**
 * Day 69: a family that holds each of its own cell numbers once is a set of loops: cell k points at the cell its
 * value names. A player follows them: how many loops there are, and the first cell not on the loop through a
 * given cell. A red team's necklace of arrows, where swapping beads joins or splits loops, was played by "swap the
 * loose bead with any bead not on its loop" (5.91, short of 6 only because depth 6 already played 93% as well).
 */
function cycleFeatures(g: CheapGraph, raw: number[][]): Feature[] {
  const names = g.names, L = raw[0]?.length ?? 0;
  if (!names || names.length !== L) return [];
  const probe = raw.slice(0, 500), out: Feature[] = [];
  for (const [key, cells] of families(names)) {
    const n = cells.length;
    if (n < 3 || n > 32) continue;
    const base = [1, 0].find((b) => probe.every((x) => { const seen = new Uint8Array(n); for (const k of cells) { const v = x[k]; if (!Number.isInteger(v) || v < b || v >= b + n || seen[v - b]) return false; seen[v - b] = 1; } return true; }));
    if (base === undefined) continue;
    const cache = new Map<number[], Int8Array>();
    const loops = (x: number[]) => {
      let id = cache.get(x);
      if (id) return id;
      id = new Int8Array(n).fill(-1);
      let c = 0;
      for (let i = 0; i < n; i++) if (id[i] < 0) { for (let j = i; id[j] < 0; j = x[cells[j]] - base) id[j] = c; c++; }
      cache.set(x, id);
      return id;
    };
    out.push({ text: `(the number of loops in ${key})`, at: (x) => { const id = loops(x); let m = 0; for (const v of id) if (v + 1 > m) m = v + 1; return m; } });
    for (let c = 0; c < n; c++) {
      out.push({ text: `(the first ${key} not on the loop through member ${c + 1})`, at: (x) => { const id = loops(x); for (let i = 0; i < n; i++) if (id[i] !== id[c]) return i + 1; return 0; } });
    }
    // and through the cell that a value beside the family names (a loose bead's place)
    for (let v = 0; v < L; v++) {
      if (cells.includes(v)) continue;
      const b2 = [1, 0].find((b) => probe.every((x) => Number.isInteger(x[v]) && x[v] >= b && x[v] < b + n));
      if (b2 === undefined || new Set(probe.map((x) => x[v])).size < 2) continue;
      out.push({ text: `(the first ${key} not on the loop through the member ${names[v]} names)`, at: (x) => { const id = loops(x), c = x[v] - b2; for (let i = 0; i < n; i++) if (id[i] !== id[c]) return i + 1; return 0; } });
    }
  }
  return out;
}

/**
 * Day 69: a family named by two numbers (c<r><k>) is a grid, and a player reads each row, or each column, as one
 * number: its sum (a bar's length, a stack's height). Where those numbers are all different in every position, they
 * are an arrangement, and the learner asks of them what it asks of one: where each sits, the same index questions,
 * and, taken in the won position's order, where that row of places last goes down. A red team's shelf of eight bars,
 * where a move lifts one bar to the top, scored 6.91 with "lift the longest bar that sits below the next longer one".
 */
function gridLineFeatures(g: CheapGraph, raw: number[][], goal: number[] | undefined): { f: Feature; point: boolean }[] {
  const names = g.names, L = raw[0]?.length ?? 0;
  if (!names || names.length !== L) return [];
  const grids = new Map<string, { r: number; c: number; k: number }[]>();
  names.forEach((n, k) => {
    const m = /^([A-Za-z_]+)(\d)(\d)$/.exec(n);
    if (m) grids.set(m[1], [...(grids.get(m[1]) ?? []), { r: +m[2], c: +m[3], k }]);
  });
  const out: { f: Feature; point: boolean }[] = [];
  const probe = raw.slice(0, 500);
  for (const [key, cells] of grids) {
    const rows = [...new Set(cells.map((x) => x.r))].sort((a, b) => a - b), cols = [...new Set(cells.map((x) => x.c))].sort((a, b) => a - b);
    if (rows.length < 3 || cols.length < 3 || cells.length !== rows.length * cols.length) continue;
    for (const [what, lines, of] of [['row', rows, (x: { r: number; c: number }) => x.r], ['column', cols, (x: { r: number; c: number }) => x.c]] as const) {
      const members = lines.map((v) => cells.filter((x) => of(x) === v).map((x) => x.k));
      const n = lines.length;
      const sums = (x: number[]) => members.map((ks) => ks.reduce((a, k) => a + x[k], 0));
      const cache = new Map<number[], number[]>();
      const line = (x: number[]) => { let y = cache.get(x); if (!y) { y = sums(x); cache.set(x, y); } return y; };
      const base = [1, 0].find((b) => probe.every((x) => { const y = sums(x), seen = new Uint8Array(n); for (const v of y) { if (!Number.isInteger(v) || v < b || v >= b + n || seen[v - b]) return false; seen[v - b] = 1; } return true; }));
      if (base === undefined) continue;
      const tag = `${key} ${what} sums`;
      const inv = (y: number[]) => { const z = new Array(n); y.forEach((v, i) => { z[v - base] = i + 1; }); return z; };
      for (const f of indexFeatures(n, goal ? sums(goal) : undefined)) out.push({ f: { text: `(on ${tag}: ${f.text})`, at: (x) => f.at(line(x)) }, point: true });
      const lastDown = (y: number[]) => { for (let k = n - 2; k >= 0; k--) if (y[k] > y[k + 1]) return k + 1; return 0; };
      const seqs: [string, (x: number[]) => number[]][] = [[`places of ${tag}`, (x) => inv(line(x))]];
      if (goal) { const gy = sums(goal); seqs.push([`places of ${tag} in won order`, (x) => { const z = inv(line(x)); return gy.map((v) => z[v - base]); }]); }
      for (const [w, seq] of seqs) {
        out.push({ f: { text: `(on ${w}: the last place larger than the one after it)`, at: (x) => lastDown(seq(x)) }, point: true });
        out.push({ f: { text: `(on ${w}: the place at the last one larger than the one after it)`, at: (x) => { const y = seq(x), k = lastDown(y); return k ? y[k - 1] : -1; } }, point: true });
        out.push({ f: { text: `(on ${w}: the place after the last one larger than the one after it)`, at: (x) => { const y = seq(x), k = lastDown(y); return k ? y[k] : -1; } }, point: true });
      }
    }
  }
  return out;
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
      const value = new Map<number[], number>(), most = new Map<number[], number>();
      let differs = false;
      sample.forEach((st, i) => {
        if ((i & 1023) === 0) pulse();
        const x = vecs[st]!;
        let r = -1, best = -1, bestD = 0;
        for (const m of members) {
          const t = g.edges[st * M + m];
          if (t < 0) continue;
          const d = dir * (vecs[t]![v] - x[v]);
          if (d > 0 && r < 0) r = rank[m];
          if (d > bestD) { bestD = d; best = rank[m]; }
        }
        value.set(raw[i], r);
        most.set(raw[i], best);
        if (best !== r) differs = true;
      });
      out.push({ text: `(first ${key} that ${dir > 0 ? 'raises' : 'lowers'} p${v + 1})`, at: (x) => value.get(x) ?? -1 });
      // Day 59: the member that raises (or lowers) it the most, the first of them on a tie. A red team hid
      // "press the button of the section you are in" in a track where that one button jumps a whole section.
      if (differs) out.push({ text: `(the ${key} that ${dir > 0 ? 'raises' : 'lowers'} p${v + 1} the most)`, at: (x) => most.get(x) ?? -1 });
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
