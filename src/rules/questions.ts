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
  for (const f of markerFeatures(g, sample, raw)) add(f, true, cap + 4);
  const runs = runFeatures(L, goal);
  for (const f of runs.point) add(f, true, cap + 4);
  for (const f of runs.plain) add(f, false);
  // Day 58: where every move adds a constant to the cells modulo one prime, the presses that win
  { const lin = linearFeatures(g, sample, raw, goal); for (const f of lin.length ? lin : cyclicFeatures(g, sample, raw, goal)) add(f, true, Infinity); }
  // Day 59: a number every move changes one bit at a time, read as its row of bits
  for (const f of bitFeatures(g, sample, raw)) add(f, false);
  // Day 61: a target carried along a family of cells
  if (goal) for (const f of foldFeatures(g, sample, raw, goal)) add(f, true, Infinity);
}

/**
 * Day 61: a target carried along a family of cells. Three red teams (days 54 and 60) played the Tower of Hanoi
 * with two sentences that no question could say: going down from the largest disk with the goal peg as
 * target, a disk on its target passes the target on, any other disk makes the target the third peg; move the
 * smallest disk off its target. That is a fold: each cell's target comes from the next cell's value and target.
 * A player who reads rules that treat the values alike (pegs, colours) can carry such a target, and a rule that
 * treats them alike can only say "same as the cell", "the cell's value", "the target" or "the value that is
 * neither". So for each family of cells over a few values, from either end, starting from the won position's
 * value there, the learner may carry a target that a cell on it passes on unchanged and any other cell turns
 * into its own value, or into the third value; and ask where the first and last cells off their targets are,
 * and which move (one move ahead) puts that cell on its target.
 */
export function foldFeatures(g: CheapGraph, sample: number[], raw: number[][], goal: number[]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!g.names || g.names.length !== L || !vecs) return [];
  const fams = families(g.names);
  const { order, rank } = moveRanks(g.moves);
  const out: Feature[] = [];
  for (const [key, cells] of fams) {
    if (cells.length < 3) continue;
    const values = new Set<number>();
    for (const x of raw) { for (const c of cells) values.add(x[c]); if (values.size > 4) break; }
    if (values.size < 2 || values.size > 4) continue;
    const V = [...values];
    const kinds: ('own' | 'third')[] = V.length === 3 ? ['own', 'third'] : ['own'];
    // Day 62: the family whole, and cut in two at each place that leaves three cells or more on each side, each
    // part carrying its own target from the won position. The tenth red team packed two towers into one family.
    const cuts: number[] = [0];
    if (cells.length >= 6) for (let c = 3; c <= cells.length - 3; c++) cuts.push(c);
    for (const cut of cuts) {
      const parts = cut ? [cells.slice(0, cut), cells.slice(cut)] : [cells];
      const offset = cut ? [0, cut] : [0];
      for (const kind of kinds) for (const down of [true, false]) {
        // each part's target, carried from its far end, as an array in family order
        const targets = (x: number[]): number[] => {
          const t = new Array(cells.length);
          parts.forEach((part, p) => {
            const seq = down ? [...part.keys()].reverse() : [...part.keys()];
            let cur = goal[part[seq[0]]];
            for (const j of seq) {
              t[offset[p] + j] = cur;
              const c = x[part[j]];
              if (c !== cur) cur = kind === 'own' ? c : V.find((v) => v !== c && v !== cur)!;
            }
          });
          return t;
        };
        const firstOff = new Map<number[], number>(), lastOff = new Map<number[], number>(), fixFirst = new Map<number[], number>(), fixLast = new Map<number[], number>();
        raw.forEach((x, i) => {
          if ((i & 1023) === 0) pulse();
          const t = targets(x);
          let lo = -1, hi = -1;
          for (let j = 0; j < cells.length; j++) if (x[cells[j]] !== t[j]) { if (lo < 0) lo = j + 1; hi = j + 1; }
          firstOff.set(x, lo);
          lastOff.set(x, hi);
          const fix = (at: number) => {
            if (at < 0) return -1;
            const cell = cells[at - 1], want = t[at - 1], s = sample[i];
            for (const m of order) { const nx = g.edges[s * M + m]; if (nx >= 0 && vecs[nx]![cell] === want) return rank[m]; }
            return -1;
          };
          fixFirst.set(x, fix(lo));
          fixLast.set(x, fix(hi));
        });
        const how = `${key}${cut ? ` cut before member ${cut + 1}` : ''} carried ${down ? 'down from the last' : 'up from the first'}, a cell off it passing on ${kind === 'own' ? 'its own value' : 'the third value'}`;
        out.push({ text: `(the first ${key} off its target, ${how})`, at: (x) => firstOff.get(x) ?? -1 });
        out.push({ text: `(the last ${key} off its target, ${how})`, at: (x) => lastOff.get(x) ?? -1 });
        out.push({ text: `(the move that puts the first ${key} off its target on it, ${how})`, at: (x) => fixFirst.get(x) ?? -1 });
        out.push({ text: `(the move that puts the last ${key} off its target on it, ${how})`, at: (x) => fixLast.get(x) ?? -1 });
      }
    }
  }
  return out;
}

/**
 * Day 59: a cell that every move changes by flipping one bit of it (rings packed into one number) is a row of
 * bits to a player who reads the rules. Two red teams, on days 54 and 59, packed Chinese rings into one number
 * and scored 7.0 and 7.3 with a two-sentence rule: "if the high half holds an odd number of 1 bits press c, else
 * a if the low half does, else b". The learner may now ask, for each bit j, whether the bits below j, and those
 * from j up, hold an odd number of 1s, and the place of the lowest 1 bit.
 */
export function bitFeatures(g: CheapGraph, sample: number[], raw: number[][]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!vecs || L === 0) return [];
  const probe = sample.slice(0, 2000);
  const out: Feature[] = [];
  const parity = (v: number) => { let c = 0; while (v) { c ^= v & 1; v = Math.floor(v / 2); } return c; };
  for (let k = 0; k < L; k++) {
    let hi = 0, ok = true, changed = false;
    for (const x of raw) { const v = x[k]; if (!Number.isInteger(v) || v < 0 || v > 2 ** 30) { ok = false; break; } if (v > hi) hi = v; }
    if (!ok || hi < 64) continue;
    for (const s of probe) {
      const a = vecs[s]![k];
      for (let m = 0; m < M && ok; m++) {
        const t = g.edges[s * M + m];
        if (t < 0) continue;
        const b = vecs[t]![k];
        if (a === b) continue;
        const x = a ^ b;
        if ((x & (x - 1)) !== 0) ok = false;
        changed = true;
      }
      if (!ok) break;
    }
    if (!ok || !changed) continue;
    const n = Math.floor(Math.log2(hi)) + 1;
    out.push({ text: `(the lowest 1 bit of p${k + 1})`, at: (x) => (x[k] ? Math.log2(x[k] & -x[k]) : -1) });
    out.push({ text: `(odd number of 1 bits in p${k + 1})`, at: (x) => parity(x[k]) });
    for (let j = 1; j < n; j++) {
      out.push({ text: `(odd number of 1 bits in p${k + 1} below bit ${j})`, at: (x) => parity(x[k] % 2 ** j) });
      out.push({ text: `(odd number of 1 bits in p${k + 1} from bit ${j} up)`, at: (x) => parity(Math.floor(x[k] / 2 ** j)) });
    }
  }
  return out;
}

/**
 * Day 58: games where every move adds a fixed amount to some cells modulo one prime p, from every position
 * (lamps that flip, dials that turn). A player who reads such rules can solve for the presses that win: a
 * system of linear equations modulo p, one per cell. Two runs a day apart, a red team's wired lamps and a
 * designer's ring of 18 lamps, scored 7.6 and 7.7 because a depth-8 tree cannot say "the parity of these
 * nine lamps". The learner may now ask it: the first move, in name order, in the fewest presses that win
 * (as a move number), and how many presses that takes. Only for a game with one won position.
 */
/**
 * Day 64: the presses that win where each move turns cells along a cycle of their values, any cycle length, and
 * the values need not be in counting order. The thirteenth red team turned eight dials whose faces run
 * 0, 2, 3, 1 around the ring, modulo 4 (not a prime), and scored 7.38 with "add up the clicks; press a dial whose
 * clicks plus the total is not a multiple of 4". A player reads each cell as clicks from its won value, and the
 * moves as adding clicks; the fewest presses that win come from trying the presses of each move (at most about a
 * million combinations), not from searching the game.
 */
export function cyclicFeatures(g: CheapGraph, sample: number[], raw: number[][], goal: number[] | undefined): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!goal || !vecs || M < 2 || L === 0 || M > 24 || L > 64) return [];
  let wins = 0;
  for (let s = 0; s < g.count && wins < 2; s++) if (g.won[s]) wins++;
  if (wins !== 1) return [];
  const probe = sample.slice(0, 2000);
  for (const s of probe) for (let m = 0; m < M; m++) if (g.edges[s * M + m] < 0) return [];
  // each move's effect on each cell, as a map from value to value (it must not depend on the other cells)
  const maps: Map<number, number>[][] = Array.from({ length: M }, () => Array.from({ length: L }, () => new Map()));
  for (const s of probe) {
    const x = vecs[s]!;
    for (let m = 0; m < M; m++) {
      const y = vecs[g.edges[s * M + m]]!;
      for (let k = 0; k < L; k++) {
        const had = maps[m][k].get(x[k]);
        if (had === undefined) maps[m][k].set(x[k], y[k]);
        else if (had !== y[k]) return [];
      }
    }
  }
  const seen: Set<number>[] = Array.from({ length: L }, () => new Set());
  for (const x of raw) for (let k = 0; k < L; k++) seen[k].add(x[k]);
  // a cell's clicks: along the cycle that the first move changing it walks, starting from its won value
  const phi: Map<number, number>[] = [], mods: number[] = [], live: number[] = [];
  for (let k = 0; k < L; k++) {
    const mover = maps.findIndex((mm) => [...mm[k]].some(([a, b]) => a !== b));
    if (mover < 0) { phi.push(new Map()); mods.push(1); continue; }
    const f = maps[mover][k], cyc: number[] = [goal[k]];
    for (let v = f.get(goal[k]); v !== undefined && v !== goal[k]; v = f.get(v)) { cyc.push(v); if (cyc.length > 64) return []; }
    if (f.get(cyc[cyc.length - 1]) !== goal[k] || cyc.length < 2 || seen[k].size !== cyc.length || cyc.some((v) => !seen[k].has(v))) return [];
    phi.push(new Map(cyc.map((v, i) => [v, i])));
    mods.push(cyc.length);
    live.push(k);
  }
  if (!live.length) return [];
  const delta: number[][] = [];
  for (let m = 0; m < M; m++) {
    const d = new Array(L).fill(0);
    for (const k of live) {
      let dk = -1;
      for (const [a, b] of maps[m][k]) {
        const pa = phi[k].get(a), pb = phi[k].get(b);
        if (pa === undefined || pb === undefined) return [];
        const v = (((pb - pa) % mods[k]) + mods[k]) % mods[k];
        if (dk < 0) dk = v;
        else if (dk !== v) return [];
      }
      d[k] = Math.max(0, dk);
    }
    delta.push(d);
  }
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
  const ord = delta.map((d) => live.reduce((o, k) => (d[k] ? lcm(o, mods[k] / gcd(d[k], mods[k])) : o), 1));
  let total = 1;
  for (const o of ord) { total *= o; if (total > 1 << 20) return []; }
  let radix = 1;
  for (const k of live) { radix *= mods[k]; if (radix > 2 ** 40) return []; }
  const keyOf = (b: number[]) => live.reduce((acc, k) => acc * mods[k] + b[k], 0);
  const { rank } = moveRanks(g.moves);
  // every combination of presses: the sum it adds, and the fewest presses (then the earliest first move) for each sum
  const best = new Map<number, { w: number; first: number }>();
  const x = new Array(M).fill(0), b = new Array(L).fill(0);
  for (let n = 0; n < total; n++) {
    if (n) {
      let m = 0;
      for (;;) {
        x[m]++;
        for (const k of live) b[k] = (b[k] + delta[m][k]) % mods[k];
        if (x[m] < ord[m]) break;
        for (const k of live) b[k] = (((b[k] - ord[m] * delta[m][k]) % mods[k]) + mods[k]) % mods[k];
        x[m] = 0;
        m++;
      }
    }
    if ((n & 0xffff) === 0) pulse();
    let w = 0, first = Infinity;
    for (let m = 0; m < M; m++) if (x[m]) { w += x[m]; if (rank[m] < first) first = rank[m]; }
    const key = keyOf(b), had = best.get(key);
    if (!had || w < had.w || (w === had.w && first < had.first)) best.set(key, { w, first });
  }
  const firstMove = new Map<number[], number>(), presses = new Map<number[], number>();
  for (const pos of raw) {
    const need = new Array(L).fill(0);
    let ok = true;
    for (const k of live) { const v = phi[k].get(pos[k]); if (v === undefined) { ok = false; break; } need[k] = (mods[k] - v) % mods[k]; }
    if (!ok) continue;
    const hit = best.get(keyOf(need));
    if (!hit) continue;
    firstMove.set(pos, hit.w ? hit.first : -1);
    presses.set(pos, hit.w);
  }
  if (!firstMove.size) return [];
  return [
    { text: '(the first move in the fewest presses that win, counting each cell in clicks along its cycle)', at: (v) => firstMove.get(v) ?? -1 },
    { text: '(the fewest presses that win, counting each cell in clicks along its cycle)', at: (v) => presses.get(v) ?? -1 },
  ];
}

export function linearFeatures(g: CheapGraph, sample: number[], raw: number[][], goal: number[] | undefined): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!goal || !vecs || M < 2 || L === 0 || M > 64 || L > 64) return [];
  let wins = 0;
  for (let s = 0; s < g.count && wins < 2; s++) if (g.won[s]) wins++;
  if (wins !== 1) return [];
  // the modulus: every cell a move changes runs over 0..p-1 for one prime p
  const lo = raw[0].slice(), hi = raw[0].slice();
  for (const x of raw) for (let k = 0; k < L; k++) { if (x[k] < lo[k]) lo[k] = x[k]; if (x[k] > hi[k]) hi[k] = x[k]; }
  const probe = sample.slice(0, 2000);
  const delta: number[][] = [];
  let p = 0;
  for (let m = 0; m < M; m++) {
    const s0 = probe[0], t0 = g.edges[s0 * M + m];
    if (t0 < 0) return [];
    delta.push(vecs[t0]!.map((v, k) => v - vecs[s0]![k]));
  }
  for (let k = 0; k < L; k++) {
    if (!delta.some((d) => d[k] !== 0)) continue;
    if (lo[k] !== 0) return [];
    const r = hi[k] + 1;
    if (p === 0) p = r;
    else if (p !== r) return [];
  }
  if (p < 2 || p > 31 || ![2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31].includes(p)) return [];
  const mod = (v: number) => ((v % p) + p) % p;
  for (let m = 0; m < M; m++) delta[m] = delta[m].map(mod);
  for (const s of probe) {
    const x = vecs[s]!;
    for (let m = 0; m < M; m++) {
      const t = g.edges[s * M + m];
      if (t < 0) return [];
      const y = vecs[t]!;
      for (let k = 0; k < L; k++) if (mod(y[k] - x[k]) !== delta[m][k]) return [];
    }
  }
  // Row-reduce [A | I] where A is L x M (column m = delta[m]); E A = R, so A x = b becomes R x = E b.
  const A = Array.from({ length: L }, (_, k) => Array.from({ length: M }, (_, m) => delta[m][k]));
  const E: number[][] = Array.from({ length: L }, (_, k) => Array.from({ length: L }, (_, j) => (j === k ? 1 : 0)));
  const inv = (a: number) => { for (let b = 1; b < p; b++) if ((a * b) % p === 1) return b; return 0; };
  const pivots: number[] = [];
  let row = 0;
  for (let c = 0; c < M && row < L; c++) {
    let r = row;
    while (r < L && A[r][c] === 0) r++;
    if (r === L) continue;
    [A[row], A[r]] = [A[r], A[row]];
    [E[row], E[r]] = [E[r], E[row]];
    const f = inv(A[row][c]);
    A[row] = A[row].map((v) => (v * f) % p);
    E[row] = E[row].map((v) => (v * f) % p);
    for (let i = 0; i < L; i++) {
      if (i === row || A[i][c] === 0) continue;
      const t = A[i][c];
      A[i] = A[i].map((v, j) => mod(v - t * A[row][j]));
      E[i] = E[i].map((v, j) => mod(v - t * E[row][j]));
    }
    pivots.push(c);
    row++;
  }
  const rank = pivots.length;
  const free = Array.from({ length: M }, (_, c) => c).filter((c) => !pivots.includes(c));
  // kernel: for each free column f, x_f = 1 and x_pivot(i) = -A[i][f]
  const kernel = free.map((f) => { const v = new Array(M).fill(0); v[f] = 1; pivots.forEach((c, i) => { v[c] = mod(-A[i][f]); }); return v; });
  const weight = (x: number[]) => x.reduce((a, b) => a + b, 0);
  const exhaustive = Math.pow(p, kernel.length) <= 4096;
  const solve = (pos: number[]): number[] | null => {
    const b = goal.map((v, k) => mod(v - pos[k]));
    const c = E.map((e) => mod(e.reduce((a, v, j) => a + v * b[j], 0)));
    for (let i = rank; i < L; i++) if (c[i] !== 0) return null;
    const x0 = new Array(M).fill(0);
    pivots.forEach((col, i) => { x0[col] = c[i]; });
    if (!kernel.length) return x0;
    let best = x0, bw = weight(x0);
    if (exhaustive) {
      const t = new Array(kernel.length).fill(0);
      for (;;) {
        let i = 0;
        while (i < t.length && ++t[i] === p) t[i++] = 0;
        if (i === t.length) break;
        const x = x0.map((v, m) => mod(v + kernel.reduce((a, kv, j) => a + t[j] * kv[m], 0)));
        const w = weight(x);
        if (w < bw) { bw = w; best = x; }
      }
      return best;
    }
    for (let pass = 0, better = true; pass < 6 && better; pass++) {
      better = false;
      for (const v of kernel) for (let t = 1; t < p; t++) {
        const x = best.map((u, m) => mod(u + t * v[m]));
        const w = weight(x);
        if (w < bw) { bw = w; best = x; better = true; }
      }
    }
    return best;
  };
  const order = naturalOrder(g.moves);
  const first = new Map<number[], number>(), presses = new Map<number[], number>();
  raw.forEach((x, i) => {
    if ((i & 1023) === 0) pulse();
    const sol = solve(x);
    if (!sol) return;
    const r = order.findIndex((m) => sol[m] !== 0);
    first.set(x, r);
    presses.set(x, weight(sol));
  });
  if (!first.size) return [];
  return [
    { text: '(the first move in the fewest presses that win, solving the moves as sums mod ' + p + ')', at: (x) => first.get(x) ?? -1 },
    { text: '(the fewest presses that win, solving the moves as sums mod ' + p + ')', at: (x) => presses.get(x) ?? -1 },
  ];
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
  const { rank } = moveRanks(g.moves);
  return [...families(g.moves)].filter(([, members]) => members.length >= 3).map(([key, members]) => ({ key, members, rank }));
}

/** Names that differ only in their numbers (c1 ... c6 is the family c#), each family's members in name order. */
function families(names: readonly string[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const i of naturalOrder(names)) { const key = names[i].replace(/\d+/g, '#'); if (key.includes('#')) out.set(key, [...(out.get(key) ?? []), i]); }
  return out;
}

/** Moves in name order, and each move's place in it: the number a leaf points at. */
function moveRanks(moves: readonly string[]): { order: number[]; rank: Int32Array } {
  const order = naturalOrder(moves);
  const rank = new Int32Array(moves.length);
  order.forEach((m, r) => { rank[m] = r; });
  return { order, rank };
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

/** Move indices sorted by name, a number at the end of a name compared as a number. */
export function naturalOrder(names: readonly string[]): number[] {
  const key = names.map((n) => { const m = /^(.*?)(-?\d+)$/.exec(n); return m ? { p: m[1], v: Number(m[2]) } : { p: n, v: -Infinity }; });
  return names.map((_, i) => i).sort((i, j) => (key[i].p < key[j].p ? -1 : key[i].p > key[j].p ? 1 : key[i].v - key[j].v || i - j));
}
