/**
 * The questions the skill learner may ask about a position (day 21 onward), in one place. Each red-team
 * round that found a one-sentence rule the learner could not say added the questions a player reading
 * the rules and the board would ask: cells and runs (index and run questions), the rules' own
 * expressions, one cell read through another, the row read from value to place, and one move ahead
 * (step and progress questions). skillQuestions() assembles them in the order the learner sees them; rows
 * of cells are asked about in board.ts, arrangements, loops and grid lines in arrangement.ts, and what a player
 * solves from the rules in solved.ts.
 */
import type { CheapGraph } from './cheap';
import { pulse } from './beat';
import type { Feature } from './learn';
import { indexFeatures, lastFallFeatures, runFeatures } from './board';
import { cycleFeatures, gridLineFeatures, indirectFeatures } from './arrangement';
import { AHEAD_BUDGET, families, moveFamilies, moveRanks, naturalOrder } from './names';
import { bitFeatures, cyclicFeatures, foldFeatures, linearFeatures, popFeatures } from './solved';

export { naturalOrder } from './names';
export { bitFeatures, cyclicFeatures, foldFeatures, linearFeatures, popFeatures } from './solved';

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
    const rows: [string, (x: number[]) => number[]][] = [['values', inv]];
    if (goal) {
      const order = new Map<number[], number[]>();
      rows.push(['values in won order', (x) => { let y = order.get(x); if (!y) { const iv = inv(x); y = goal.map((v) => iv[v - base]); order.set(x, y); } return y; }]);
    }
    for (const [what, row] of rows) lastFallFeatures(what, row).forEach((f, i) => add(f, true, i ? Infinity : 64));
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
  for (const f of markerFeatures(g, sample, raw)) add(f, true, cap + 4);
  // Day 68: several won positions: cells as in the nearest one, and the move that adds the most of them
  for (const f of wonSetFeatures(g, sample, raw)) add(f, true, cap + 6);
  // Day 71: how far each cell is from the values it holds in won positions, and the move that brings them nearest
  // (only the move points: as pointers the distances pushed later pointer questions past their cap, and day 52's
  // runs stopped closing red team 9's ring of beads)
  for (const f of wonValueFeatures(g, sample, raw)) add(f, f.text.startsWith('(the first move'), Infinity);
  const runs = runFeatures(L, goal);
  for (const f of runs.point) add(f, true, cap + 4);
  for (const f of runs.plain) add(f, false);
  // Uncapped pointer groups come after every capped one, so they never push a capped group past its cap (day 71:
  // a group added in the middle reopened red team 9's hole by crowding out day 52's run questions).
  // Day 69: a family that holds each of its own cell numbers once is a set of loops (cell k points at cell p<k>)
  for (const f of cycleFeatures(g, raw)) add(f, true, Infinity);
  // Day 69: a grid whose rows (or columns) each read as one number, their sum, when those numbers are all different
  for (const { f, point } of gridLineFeatures(g, raw, goal)) add(f, point, point ? Infinity : 64);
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
 * Day 71: the values each cell holds in won positions, read from the rules as a player reads "won when both numbers
 * are prime" or "won when the runner is home": how far the cell is from the nearest of them (around a dial, where its
 * moves wrap), the sum of those distances, and the first move that lowers the sum the most. Two red teams scored 7.34
 * with "step each number toward its nearest prime" and 7.02 with "make the Fibonacci jump that lands nearest home".
 */
function wonValueFeatures(g: CheapGraph, sample: number[], raw: number[][]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!vecs || L === 0 || M < 2) return [];
  const wonVals: Set<number>[] = Array.from({ length: L }, () => new Set()), seen: Set<number>[] = Array.from({ length: L }, () => new Set());
  let wins = 0;
  for (let s = 0; s < g.count; s++) {
    const x = vecs[s];
    if (!x) continue;
    for (let k = 0; k < L; k++) { seen[k].add(x[k]); if (g.won[s]) wonVals[k].add(x[k]); }
    if (g.won[s]) wins++;
  }
  if (!wins) return [];
  const cells: { k: number; won: number[]; ring: number }[] = [];
  for (let k = 0; k < L; k++) {
    const w = [...wonVals[k]];
    if (!w.length || w.length >= seen[k].size || w.length > 1024 || ![...seen[k]].every(Number.isInteger)) continue;
    // a dial: values 0..m-1, and some move wraps from one end to the other
    const vals = [...seen[k]], lo = Math.min(...vals), hi = Math.max(...vals);
    let ring = 0;
    if (lo === 0 && vals.length === hi + 1 && hi >= 3) {
      for (const st of sample.slice(0, 2000)) {
        for (let m = 0; m < M && !ring; m++) { const t = g.edges[st * M + m]; if (t >= 0 && Math.abs(vecs[t]![k] - vecs[st]![k]) > hi / 2) ring = hi + 1; }
        if (ring) break;
      }
    }
    cells.push({ k, won: w.sort((a, b) => a - b), ring });
  }
  if (!cells.length) return [];
  const memo = cells.map(() => new Map<number, number>());
  const dist = (c: number, v: number) => {
    let d = memo[c].get(v);
    if (d !== undefined) return d;
    const { won, ring } = cells[c];
    d = Infinity;
    for (const w of won) { const a = Math.abs(v - w); const e = ring ? Math.min(a, ring - a) : a; if (e < d) d = e; }
    memo[c].set(v, d);
    return d;
  };
  const total = (x: readonly number[]) => { let t = 0; for (let c = 0; c < cells.length; c++) t += dist(c, x[cells[c].k]); return t; };
  const { rank } = moveRanks(g.moves);
  const move = new Map<number[], number>();
  sample.forEach((st, i) => {
    if ((i & 1023) === 0) pulse();
    const x = raw[i], base = total(x);
    let r = -1, best = 0;
    for (let m = 0; m < M; m++) {
      const t = g.edges[st * M + m];
      if (t < 0) continue;
      const gain = base - total(vecs[t]!);
      if (gain > best || (gain === best && gain > 0 && rank[m] < r)) { best = gain; r = rank[m]; }
    }
    move.set(x, r);
  });
  const out: Feature[] = cells.map((c, j) => ({ text: `(how far p${c.k + 1} is from its nearest value in a won position)`, at: (x: number[]) => dist(j, x[c.k]) }));
  out.push({ text: '(how far the cells are, in all, from their nearest values in won positions)', at: total });
  out.push({ text: '(the first move that brings the cells nearest their values in won positions)', at: (x) => move.get(x) ?? -1 });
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
