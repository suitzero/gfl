/**
 * Questions a player answers by solving the rules rather than reading the board (days 58 to 64): the presses
 * that win when every move turns cells along cycles (linear algebra modulo a prime, or trying each move's
 * presses), a number read as its bits, and a target carried along a family of cells.
 */
import type { CheapGraph } from './cheap';
import { pulse } from './beat';
import type { Feature } from './learn';
import { families, moveRanks, naturalOrder } from './names';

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
    // Day 67: cut only families short enough to hold towers (two of them in a row); a 63-cell room cut at every
    // place gave 236 variants and 944 pointer questions, and two thirds of the porter's learning time.
    if (cells.length >= 6 && cells.length <= 16) for (let c = 3; c <= cells.length - 3; c++) cuts.push(c);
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

/**
 * Day 58: games where every move adds a fixed amount to some cells modulo one prime p, from every position
 * (lamps that flip, dials that turn). A player who reads such rules can solve for the presses that win: a
 * system of linear equations modulo p, one per cell. Two runs a day apart, a red team's wired lamps and a
 * designer's ring of 18 lamps, scored 7.6 and 7.7 because a depth-8 tree cannot say "the parity of these
 * nine lamps". The learner may now ask it: the first move, in name order, in the fewest presses that win
 * (as a move number), and how many presses that takes. Only for a game with one won position.
 */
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
 * Day 68: numbers that moves change by adding or taking away a power of two, read as how many 1 bits each holds,
 * which cell holds the fewest (or most) among those above 0, and the first move that takes a 1 bit off it. A
 * red team's four counters, where a move takes 1, 2, 4 or 8 off one and overshooting kills it, scored 6.81 with
 * "take a 1 bit off the live number with the fewest 1 bits": a number needs as many moves as it has 1 bits.
 */
export function popFeatures(g: CheapGraph, sample: number[], raw: number[][]): Feature[] {
  const M = g.moves.length, L = raw[0]?.length ?? 0, vecs = g.vecs;
  if (!vecs || L === 0 || M < 2) return [];
  const probe = sample.slice(0, 2000);
  const pop = (v: number) => { if (v < 0) return -1; let c = 0; while (v) { c += v & 1; v = Math.floor(v / 2); } return c; };
  const cells: number[] = [];
  for (let k = 0; k < L; k++) {
    let hi = 0, ok = true, changed = false;
    for (const x of raw) { const v = x[k]; if (!Number.isInteger(v) || Math.abs(v) > 2 ** 30) { ok = false; break; } if (v > hi) hi = v; }
    if (!ok || hi < 4) continue;
    for (const s of probe) {
      const a = vecs[s]![k];
      for (let m = 0; m < M && ok; m++) {
        const t = g.edges[s * M + m];
        if (t < 0) continue;
        const d = Math.abs(vecs[t]![k] - a);
        if (d === 0) continue;
        if ((d & (d - 1)) !== 0) ok = false;
        changed = true;
      }
      if (!ok) break;
    }
    if (ok && changed) cells.push(k);
  }
  if (!cells.length) return [];
  const out: Feature[] = cells.map((k) => ({ text: `(the number of 1 bits in p${k + 1})`, at: (x: number[]) => pop(x[k]) }));
  if (cells.length < 2) return out;
  const { rank } = moveRanks(g.moves);
  for (const [word, better] of [['fewest', (a: number, b: number) => a < b], ['most', (a: number, b: number) => a > b]] as const) {
    const which = (x: number[]) => { let best = -1; for (const k of cells) if (x[k] > 0 && (best < 0 || better(pop(x[k]), pop(x[best])))) best = k; return best; };
    out.push({ text: `(the cell above 0 with the ${word} 1 bits)`, at: (x) => which(x) + 1 });
    const move = new Map<number[], number>();
    sample.forEach((st, i) => {
      if ((i & 1023) === 0) pulse();
      const x = raw[i], k = which(x);
      let r = -1;
      if (k >= 0) for (let m = 0; m < M; m++) {
        const t = g.edges[st * M + m];
        if (t < 0) continue;
        const v = vecs[t]![k];
        if (v >= 0 && pop(v) === pop(x[k]) - 1 && (r < 0 || rank[m] < r)) r = rank[m];
      }
      move.set(x, r);
    });
    out.push({ text: `(the first move that takes a 1 bit off the cell above 0 with the ${word} 1 bits)`, at: (x) => move.get(x) ?? -1 });
  }
  return out;
}
