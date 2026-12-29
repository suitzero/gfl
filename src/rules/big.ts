/**
 * Day 3's games: the same kinds as games.ts but with too many positions to
 * search (from 35 million to 10 trillion), so the designer's questions cannot be
 * answered by brute force. The reference answers come from the structure of
 * each game instead: linear algebra over two values for the lights, the
 * permutation's parity and an exact search with a distance bound for the
 * sliding puzzle, a kernel of one dimension for the lock, and permutations
 * compared directly for the cups. `src/rules/big.test.ts` checks each method
 * against brute force on a small size of the same game.
 */
import type { Answers, Game } from './games';
import { mulberry } from './judge';

export interface BigGame extends Game {
  /** Answers computed from the game's structure, not by visiting every position. */
  solve(): Answers;
}

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/) : []);

// ---------- lights out, n by n, over two values ----------

function lightsEffect(n: number, r: number, c: number): number[] {
  const v = Array(n * n).fill(0);
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) v[rr * n + cc] = 1;
  }
  return v;
}

/** Row reduction over two values. Returns the reduced rows with their pivot columns. */
function reduce(rows: number[][]): { rows: number[][]; pivots: number[] } {
  const m = rows.map((r) => r.slice());
  const pivots: number[] = [];
  let rank = 0;
  const cols = m[0]?.length ?? 0;
  for (let c = 0; c < cols && rank < m.length; c++) {
    const p = m.findIndex((r, i) => i >= rank && r[c] === 1);
    if (p < 0) continue;
    [m[rank], m[p]] = [m[p], m[rank]];
    for (let i = 0; i < m.length; i++) if (i !== rank && m[i][c] === 1) for (let k = 0; k < cols; k++) m[i][k] ^= m[rank][k];
    pivots.push(c);
    rank++;
  }
  return { rows: m.slice(0, rank), pivots };
}

/** Solves A x = b over two values (A given by columns); returns one solution and a basis of the null space, or null. */
export function solveGF2(columns: number[][], b: number[]): { x: number[]; nullBasis: number[][] } | null {
  const n = columns.length, m = b.length;
  // Augmented rows: [A | b].
  const rows = Array.from({ length: m }, (_, i) => [...columns.map((col) => col[i]), b[i]]);
  const { rows: red, pivots } = reduce(rows);
  if (pivots.includes(n)) return null;
  const x = Array(n).fill(0);
  red.forEach((r, i) => { x[pivots[i]] = r[n]; });
  const free = [...Array(n).keys()].filter((c) => !pivots.includes(c));
  const nullBasis = free.map((f) => {
    const v = Array(n).fill(0);
    v[f] = 1;
    red.forEach((r, i) => { if (r[f]) v[pivots[i]] = 1; });
    return v;
  });
  return { x, nullBasis };
}

const xorv = (a: number[], b: number[]) => a.map((v, i) => v ^ b[i]);
const weight = (v: number[]) => v.reduce((a, b) => a + b, 0);

export function lightsGame(n: number, id: string, startPresses: string[], pairs: [string[], string[]][], reach: number[]): BigGame {
  const moves: string[] = [], observe: string[] = [];
  for (let r = 1; r <= n; r++) for (let c = 1; c <= n; c++) { moves.push(`t${r}${c}`); observe.push(`c${r}${c}`); }
  const effect = (m: string) => lightsEffect(n, Number(m[1]) - 1, Number(m[2]) - 1);
  const apply = (s: number[], m: string) => xorv(s, effect(m));
  const start = startPresses.reduce(apply, Array(n * n).fill(0));
  const lit = observe.filter((_, k) => start[k]);
  const g: BigGame = {
    id,
    title: `Lights out, ${n} by ${n}`,
    text: `A ${n} by ${n} grid of lights, rows 1-${n} from the top, columns 1-${n} from the left. Light at row r, column c is observed as c<r><c> (c11 ... c${n}${n}), 1 lit and 0 off.
Move t<r><c> (t11 ... t${n}${n}) flips that light and the up to four lights directly above, below, left and right of it.
At the start these lights are lit: ${lit.join(' ')}; all others are off. Won when every light is off.`,
    moves, observe, start, apply,
    look: (s) => s,
    won: (s) => s.every((v) => v === 0),
    pairs, reach: { target: reach },
    solve() {
      const cols = moves.map(effect);
      const parity = (seq: string[]) => moves.map((m) => seq.filter((x) => x === m).length % 2);
      const zero = Array(n * n).fill(0);
      const inKernel = (p: number[]) => weight(cols.reduce((acc, col, i) => (p[i] ? xorv(acc, col) : acc), zero)) === 0;
      const sol = solveGF2(cols, start)!;
      let best = Infinity;
      const k = sol.nullBasis.length;
      if (k > 20) throw new Error('null space too large to enumerate');
      for (let mask = 0; mask < 1 << k; mask++) {
        let x = sol.x;
        for (let j = 0; j < k; j++) if (mask >> j & 1) x = xorv(x, sol.nullBasis[j]);
        best = Math.min(best, weight(x));
      }
      const rank = n * n - k;
      return {
        shortest: best,
        reachable: 2n ** BigInt(rank),
        same: pairs.map(([u, v]) => inKernel(xorv(parity(u), parity(v)))),
        canReach: solveGF2(cols, xorv(start, reach)) !== null,
      };
    },
  };
  return g;
}

// ---------- sliding puzzle, w by h ----------

export function slideGame(w: number, h: number, id: string, scrambleSeed: number, scrambleLength: number, pairs: [string[], string[]][], reach: number[]): BigGame {
  const N = w * h;
  const solved = [...Array(N - 1).keys()].map((k) => k + 1).concat(0);
  const apply = (s: number[], m: string) => {
    const z = s.indexOf(0), r = Math.floor(z / w), c = z % w;
    const [dr, dc] = m === 'u' ? [-1, 0] : m === 'd' ? [1, 0] : m === 'l' ? [0, -1] : [0, 1];
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || rr >= h || cc < 0 || cc >= w) return s;
    const t = s.slice();
    [t[z], t[rr * w + cc]] = [t[rr * w + cc], t[z]];
    return t;
  };
  // Scramble by a random walk that never undoes its last move.
  const rand = mulberry(scrambleSeed);
  let start = solved;
  const undo: Record<string, string> = { u: 'd', d: 'u', l: 'r', r: 'l' };
  let last = '';
  for (let i = 0; i < scrambleLength;) {
    const m = 'udlr'[Math.floor(rand() * 4)];
    if (m === undo[last]) continue;
    const t = apply(start, m);
    if (t === start) continue;
    start = t; last = m; i++;
  }
  const observe = [...Array(N).keys()].map((k) => `t${k + 1}`);
  const rows = [...Array(h).keys()].map((r) => start.slice(r * w, r * w + w).join(' ')).join(' / ');
  const goal = [...Array(h).keys()].map((r) => solved.slice(r * w, r * w + w).join(' ')).join(' / ');
  const g: BigGame = {
    id,
    title: `Sliding puzzle, ${h} by ${w}`,
    text: `Tiles numbered 1-${N - 1} and one blank on a board of ${h} rows and ${w} columns. Cells are numbered 1 to ${N} row by row from the top left.
Observed: t1 ... t${N}, the tile in each cell, 0 for the blank. At the start the board reads ${rows}.
Moves u d l r move the blank one cell up, down, left or right by sliding the neighboring tile into it. A move that would take the blank off the board does nothing.
Won when the board reads ${goal}.`,
    moves: ['u', 'd', 'l', 'r'], observe, start, apply,
    look: (s) => s,
    won: (s) => s.join() === solved.join(),
    pairs, reach: { target: reach },
    solve() {
      // Exact shortest by iterative deepening with the Manhattan distance, which never overestimates.
      const goalPos = new Map(solved.map((t, k) => [t, k]));
      const manhattan = (s: number[]) => s.reduce((a, t, k) => (t ? a + Math.abs(Math.floor(k / w) - Math.floor(goalPos.get(t)! / w)) + Math.abs((k % w) - (goalPos.get(t)! % w)) : a), 0);
      let bound = manhattan(start);
      const path = (s: number[], g0: number, prev: string): number => {
        const f = g0 + manhattan(s);
        if (f > bound) return f;
        if (s.join() === solved.join()) return -1;
        let min = Infinity;
        for (const m of 'udlr') {
          if (m === undo[prev]) continue;
          const t = apply(s, m);
          if (t === s) continue;
          const r = path(t, g0 + 1, m);
          if (r === -1) return -1;
          min = Math.min(min, r);
        }
        return min;
      };
      let found = false, length = 0;
      for (;;) {
        // Count the depth by searching again with the found bound.
        const r = path(start, 0, '');
        if (r === -1) { found = true; length = bound; break; }
        bound = r;
      }
      if (!found) length = -1;
      // A move sequence acts the same on every board with the blank in the same cell.
      const labeled = (z: number) => { const s = [...Array(N).keys()].map((k) => k + 1); s[z] = 0; return s.map((v, k) => (k === z ? 0 : v)); };
      const runs = (s: number[], seq: string[]) => seq.reduce(apply, s);
      const same = pairs.map(([u, v]) => [...Array(N).keys()].every((z) => runs(labeled(z), u).join() === runs(labeled(z), v).join()));
      // Reachable boards: the permutation's parity, counted with the blank's distance, is fixed.
      const parity = (s: number[]) => {
        let inv = 0;
        const tiles = s.filter((t) => t);
        for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) if (tiles[i] > tiles[j]) inv++;
        const z = s.indexOf(0);
        return w % 2 === 1 ? inv % 2 : (inv + (h - 1 - Math.floor(z / w))) % 2;
      };
      let fact = 1n;
      for (let k = 2n; k <= BigInt(N); k++) fact *= k;
      return { shortest: length, reachable: fact / 2n, same, canReach: parity(reach) === parity(start) };
    },
  };
  return g;
}

// ---------- the lock: n wheels mod m, move i turns wheels i and i+1 (the last turns n and 1) ----------

export function ringLock(n: number, mod: number, id: string, target: number[], pairs: [string[], string[]][], reach: number[]): BigGame {
  const moves = [...Array(n).keys()].map((i) => `a${i + 1}`);
  const apply = (s: number[], m: string) => {
    const i = Number(m.slice(1)) - 1;
    const t = s.slice();
    t[i] = (t[i] + 1) % mod;
    t[(i + 1) % n] = (t[(i + 1) % n] + 1) % mod;
    return t;
  };
  const counts = (seq: string[]) => moves.map((m) => seq.filter((x) => x === m).length);
  const effect = (c: number[]) => [...Array(n).keys()].map((j) => (c[j] + c[(j - 1 + n) % n]) % mod);
  /** All count vectors c in [0, mod) with effect(c) = t: fix c1, then each c is forced. */
  const solutions = (t: number[]) => {
    const out: number[][] = [];
    for (let c0 = 0; c0 < mod; c0++) {
      const c = [c0];
      for (let j = 1; j < n; j++) c.push((((t[j] - c[j - 1]) % mod) + mod) % mod);
      if (effect(c).join() === t.map((v) => ((v % mod) + mod) % mod).join()) out.push(c);
    }
    return out;
  };
  const g: BigGame = {
    id,
    title: `${n}-wheel ring lock`,
    text: `A lock has ${n} wheels w1 ... w${n} in a ring, each showing 0-${mod - 1}, all at 0 at the start. Turning a wheel past ${mod - 1} brings it back to 0.
Move a<i> (a1 ... a${n}) turns wheel i and the next wheel forward by one; the next wheel after w${n} is w1, so a${n} turns w${n} and w1.
Observed: ${[...Array(n).keys()].map((i) => `w${i + 1}`).join(' ')}. Won when the wheels read ${target.join(' ')}.`,
    moves, observe: [...Array(n).keys()].map((i) => `w${i + 1}`), start: Array(n).fill(0), apply,
    look: (s) => s,
    won: (s) => s.join() === target.join(),
    pairs, reach: { target: reach },
    solve() {
      const sols = solutions(target);
      const shortest = sols.length ? Math.min(...sols.map((c) => c.reduce((a, b) => a + b, 0))) : -1;
      const image = Math.round(mod ** n / solutions(Array(n).fill(0)).length);
      const same = pairs.map(([u, v]) => effect(counts(u)).join() === effect(counts(v)).join());
      return { shortest, reachable: image, same, canReach: solutions(reach).length > 0 };
    },
  };
  return g;
}

// ---------- cups: n cups, swap the first two, rotate either way ----------

export function cupsGame(n: number, id: string, seed: number, scrambleLength: number, pairs: [string[], string[]][], reach: { target: number[]; moves: string[] }): BigGame {
  const apply = (s: number[], m: string) => {
    if (m === 's') { const t = s.slice(); [t[0], t[1]] = [t[1], t[0]]; return t; }
    if (m === 'r') return [...s.slice(1), s[0]];
    return [s[n - 1], ...s.slice(0, n - 1)];
  };
  const start = [...Array(n).keys()].map((k) => k + 1);
  const rand = mulberry(seed);
  let goal = start;
  for (let i = 0; i < scrambleLength; i++) goal = apply(goal, 'srq'[Math.floor(rand() * 3)]);
  const g: BigGame = {
    id,
    title: `${n} cups`,
    text: `${n} cups numbered 1-${n} stand in a row at positions 1-${n}, cup k at position k at the start.
Move s swaps the cups at positions 1 and 2. Move r moves every cup one position left, and the cup at position 1 goes to position ${n}. Move q moves every cup one position right, and the cup at position ${n} goes to position 1.
Observed: p1 ... p${n}, the number of the cup at each position. Won when the row reads ${goal.join(' ')}.`,
    moves: ['s', 'r', 'q'], observe: start.map((k) => `p${k}`), start, apply,
    look: (s) => s,
    won: (s) => s.join() === goal.join(),
    pairs, reach,
    solve() {
      // Shortest by search from both ends; each side only goes half the distance.
      const inverse: Record<string, string> = { s: 's', r: 'q', q: 'r' };
      const fwd = new Map([[start.join(), 0]]), back = new Map([[goal.join(), 0]]);
      let fq = [start], bq = [goal], depthF = 0, depthB = 0, shortest = start.join() === goal.join() ? 0 : -1;
      while (shortest < 0 && (fq.length || bq.length)) {
        const forward = fq.length <= bq.length;
        const [q, mine, other] = forward ? [fq, fwd, back] : [bq, back, fwd];
        const d = forward ? ++depthF : ++depthB;
        const next: number[][] = [];
        for (const s of q) for (const m of 'srq') {
          const t = apply(s, forward ? m : inverse[m]);
          const k = t.join();
          if (other.has(k)) { shortest = d + other.get(k)!; break; }
          if (!mine.has(k)) { mine.set(k, d); next.push(t); }
        }
        if (forward) fq = next; else bq = next;
        if (depthF + depthB > 40) break;
      }
      // Moves act on positions, so two sequences are the same exactly when they move every cup alike.
      const run = (seq: string[]) => seq.reduce(apply, start).join();
      let fact = 1n;
      for (let k = 2n; k <= BigInt(n); k++) fact *= k;
      // With only some moves: the swap and a rotation reach every order; rotations alone reach n.
      const reachOk = reach.moves.includes('s') && (reach.moves.includes('r') || reach.moves.includes('q'))
        ? true
        : reach.moves.includes('s') && reach.moves.length === 1
          ? [start.join(), apply(start, 's').join()].includes(reach.target.join())
          : [...Array(n).keys()].some((k) => [...Array(k).keys()].reduce((s) => apply(s, 'r'), start).join() === reach.target.join());
      return { shortest, reachable: fact, same: pairs.map(([u, v]) => run(u) === run(v)), canReach: reachOk };
    },
  };
  return g;
}

export const BIG_GAMES: readonly BigGame[] = [
  lightsGame(9, 'lights9', words('t12 t23 t34 t45 t56 t67 t78 t89 t91 t19 t55 t33 t77 t28 t82 t46 t64 t15 t51 t95 t59'), [
    [words('t11 t11'), []],
    [words('t11 t22 t33'), words('t33 t11 t22')],
    [words('t11 t12'), words('t21 t22')],
    [words('t11 t13 t15 t17 t19 t31 t33 t35 t37 t39 t51 t53 t55 t57 t59 t71 t73 t75 t77 t79 t91 t93 t95 t97 t99'), []],
    [words('t12 t21 t23 t32'), words('t22 t22')],
    [words('t11 t19 t91 t99'), words('t55')],
  ], Array.from({ length: 81 }, (_, k) => (k === 0 ? 1 : 0))),
  slideGame(4, 4, 'slide15', 3, 60, [
    [words('l l l l'), words('l l l')],
    [words('u d'), []],
    [words('l u r d r u l d'), words('u l d r d l u r')],
    [words('r d l u r d l u r d l u'), []],
    [words('u u u u d'), words('u u u d')],
    [words('l r l r'), words('l r')],
  ], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0]),
  ringLock(8, 12, 'ring8', [3, 9, 1, 0, 7, 11, 5, 8], [
    [words('a1 a2'), words('a2 a1')],
    [words('a1 a3 a5 a7'), words('a2 a4 a6 a8')],
    [words('a1 a1 a1 a1 a1 a1 a1 a1 a1 a1 a1 a1'), []],
    [words('a1 a2 a3 a4 a5 a6 a7 a8'), words('a1 a1 a3 a3 a5 a5 a7 a7')],
    [words('a1 a3'), words('a2 a4')],
    [words('a1 a1'), words('a2 a8')],
  ], [1, 0, 0, 0, 0, 0, 0, 0]),
  cupsGame(12, 'cups12', 11, 26, [
    [words('s s'), []],
    [words('r q'), []],
    [words('r r r r r r r r r r r r'), []],
    [words('s r s q'), words('r s q s')],
    [words('s r s r s r s r s r s r s r s r s r s r s r'), words('q s')],
    [words('s r'), words('q s q q')],
  ], { target: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], moves: ['r', 'q'] }),
];

// ---------- lights out with three states, over GF(3) ----------

/** Solves A x = b over the integers mod a prime p (A by columns); one solution and a null-space basis, or null. */
export function solveGFp(columns: number[][], b: number[], p: number): { x: number[]; nullBasis: number[][] } | null {
  const n = columns.length, m = b.length;
  const inv = (a: number) => { for (let x = 1; x < p; x++) if ((a * x) % p === 1) return x; throw new Error('no inverse'); };
  const rows = Array.from({ length: m }, (_, i) => [...columns.map((col) => ((col[i] % p) + p) % p), ((b[i] % p) + p) % p]);
  const pivots: number[] = [];
  let rank = 0;
  for (let c = 0; c <= n && rank < m; c++) {
    const r0 = rows.findIndex((r, i) => i >= rank && r[c] !== 0);
    if (r0 < 0) continue;
    [rows[rank], rows[r0]] = [rows[r0], rows[rank]];
    const f = inv(rows[rank][c]);
    rows[rank] = rows[rank].map((v) => (v * f) % p);
    for (let i = 0; i < m; i++) if (i !== rank && rows[i][c]) { const g = rows[i][c]; rows[i] = rows[i].map((v, k) => (((v - g * rows[rank][k]) % p) + p) % p); }
    pivots.push(c);
    rank++;
  }
  if (pivots.includes(n)) return null;
  const x = Array(n).fill(0);
  pivots.forEach((c, i) => { x[c] = rows[i][n]; });
  const free = [...Array(n).keys()].filter((c) => !pivots.includes(c));
  const nullBasis = free.map((f) => {
    const v = Array(n).fill(0);
    v[f] = 1;
    pivots.forEach((c, i) => { v[c] = (p - rows[i][f]) % p; });
    return v;
  });
  return { x, nullBasis };
}

export function lights3Game(n: number, id: string, startPresses: string[], pairs: [string[], string[]][], reach: number[]): BigGame {
  const p = 3;
  const moves: string[] = [], observe: string[] = [];
  for (let r = 1; r <= n; r++) for (let c = 1; c <= n; c++) { moves.push(`t${r}${c}`); observe.push(`c${r}${c}`); }
  const effect = (m: string) => lightsEffect(n, Number(m[1]) - 1, Number(m[2]) - 1);
  const apply = (s: number[], m: string) => { const e = effect(m); return s.map((v, k) => (v + e[k]) % p); };
  const start = startPresses.reduce(apply, Array(n * n).fill(0));
  return {
    id,
    title: `Three-color lights, ${n} by ${n}`,
    text: `A ${n} by ${n} grid of lamps, rows 1-${n} from the top, columns 1-${n} from the left. Each lamp shows 0, 1 or 2; lamp at row r, column c is observed as c<r><c>.
Move t<r><c> adds 1 to that lamp and to the up to four lamps directly above, below, left and right of it; a lamp at 2 goes back to 0.
At the start the lamps read, row by row: ${[...Array(n).keys()].map((r) => start.slice(r * n, r * n + n).join(' ')).join(' / ')}. Won when every lamp shows 0.`,
    moves, observe, start, apply,
    look: (s) => s,
    won: (s) => s.every((v) => v === 0),
    pairs, reach: { target: reach },
    solve() {
      const cols = moves.map(effect);
      const counts = (seq: string[]) => moves.map((m) => seq.filter((x) => x === m).length % p);
      const effectOf = (c: number[]) => cols.reduce((acc, col, i) => acc.map((v, k) => (v + c[i] * col[k]) % p), Array(n * n).fill(0));
      const need = start.map((v) => (p - v) % p);
      const sol = solveGFp(cols, need, p)!;
      const k = sol.nullBasis.length;
      let best = Infinity;
      for (let code = 0; code < p ** k; code++) {
        let x = sol.x.slice();
        let cc = code;
        for (let j = 0; j < k; j++) { const t = cc % p; cc = Math.floor(cc / p); if (t) x = x.map((v, i) => (v + t * sol.nullBasis[j][i]) % p); }
        best = Math.min(best, x.reduce((a, b) => a + b, 0));
      }
      return {
        shortest: best,
        reachable: BigInt(p) ** BigInt(n * n - k),
        same: pairs.map(([u, v]) => effectOf(counts(u)).join() === effectOf(counts(v)).join()),
        canReach: solveGFp(cols, reach.map((v, i) => v - start[i]), p) !== null,
      };
    },
  };
}

// ---------- TopSpin: discs on a ring, rotate either way, reverse four in the turnstile ----------

export function topSpinGame(n: number, k: number, id: string, seed: number, scrambleLength: number, pairs: [string[], string[]][], reach: { target: number[]; moves?: string[] }): BigGame {
  const apply = (s: number[], m: string) => {
    if (m === 'r') return [...s.slice(1), s[0]];
    if (m === 'l') return [s[n - 1], ...s.slice(0, n - 1)];
    return [...s.slice(0, k).reverse(), ...s.slice(k)];
  };
  const start = [...Array(n).keys()].map((i) => i + 1);
  const rand = mulberry(seed);
  let goal = start;
  for (let i = 0; i < scrambleLength; i++) goal = apply(goal, 'rlt'[Math.floor(rand() * 3)]);
  return {
    id,
    title: `TopSpin, ${n} discs`,
    text: `${n} discs numbered 1-${n} sit in a ring of positions 1-${n}, disc i at position i at the start. Positions 1-${k} are inside a turnstile.
Move r moves every disc one position back (the disc at position 1 goes to position ${n}); move l moves every disc one position forward (the disc at position ${n} goes to position 1); move t turns the turnstile over, reversing the order of the discs at positions 1-${k}.
Observed: p1 ... p${n}, the disc at each position. Won when the ring reads ${goal.join(' ')}.`,
    moves: ['r', 'l', 't'], observe: start.map((i) => `p${i}`), start, apply,
    look: (s) => s,
    won: (s) => s.join() === goal.join(),
    pairs, reach: { target: reach.target, moves: reach.moves },
    solve() {
      // The moves are permutations of positions: build them and use Schreier-Sims.
      const asPerm = (m: string) => {
        const moved = apply(start.map((_, i) => i), m); // moved[pos] = which position's disc lands here
        const p = new Int32Array(n);
        moved.forEach((from, to) => { p[from] = to; });
        return p;
      };
      const allowed = reach.moves ?? ['r', 'l', 't'];
      const group = new PermGroup(n, ['r', 'l', 't'].map(asPerm));
      const sub = new PermGroup(n, allowed.map(asPerm));
      const run = (seq: string[]) => seq.reduce(apply, start).join();
      // Target position as a permutation: disc d sits at position target.indexOf(d).
      const tp = new Int32Array(n);
      reach.target.forEach((d, pos) => { tp[d - 1] = pos; });
      // Shortest by search from both ends.
      const inverse: Record<string, string> = { r: 'l', l: 'r', t: 't' };
      const fwd = new Map([[start.join(), 0]]), back = new Map([[goal.join(), 0]]);
      let fq = [start], bq = [goal], df = 0, db = 0, shortest = start.join() === goal.join() ? 0 : -1;
      while (shortest < 0 && df + db < 40) {
        const forward = fq.length <= bq.length;
        const [q, mine, other] = forward ? [fq, fwd, back] : [bq, back, fwd];
        const d = forward ? ++df : ++db;
        const next: number[][] = [];
        for (const s of q) { for (const m of 'rlt') {
          const t = apply(s, forward ? m : inverse[m]);
          const kk = t.join();
          if (other.has(kk)) { shortest = d + other.get(kk)!; break; }
          if (!mine.has(kk)) { mine.set(kk, d); next.push(t); }
        } if (shortest >= 0) break; }
        if (forward) fq = next; else bq = next;
      }
      return { shortest, reachable: group.order(), same: pairs.map(([u, v]) => run(u) === run(v)), canReach: sub.has(tp) };
    },
  };
}

// ---------- Hanoi with many discs: no structure the tool sees, and just too many positions for its default search ----------

export function hanoiGame(discs: number, id: string): Game {
  const move = (s: number[], m: string) => {
    const from = Number(m[1]), to = Number(m[2]);
    const d = s.findIndex((q) => q === from);
    if (d < 0) return s;
    const t = s.findIndex((q) => q === to);
    if (t >= 0 && t < d) return s;
    const b = s.slice();
    b[d] = to;
    return b;
  };
  const observe = [...Array(discs).keys()].map((i) => `d${i + 1}`);
  return {
    id,
    title: `Tower of Hanoi, ${discs} discs`,
    text: `Three pegs 1, 2, 3 and ${discs} discs of sizes 1 (smallest) to ${discs}, all on peg 1 at the start, largest at the bottom.
Move m<a><b> (m12 m13 m21 m23 m31 m32) takes the top disc of peg a and puts it on peg b. If peg a is empty, or the top disc of peg b is smaller than that disc, the move does nothing.
Observed: ${observe.join(' ')}, the peg of each disc. Won when every disc is on peg 3.`,
    moves: ['m12', 'm13', 'm21', 'm23', 'm31', 'm32'],
    observe,
    start: Array(discs).fill(1),
    apply: move,
    look: (s) => s,
    won: (s) => s.every((p) => p === 3),
    pairs: [
      [words('m12 m12'), words('m12')],
      [words('m13 m31'), []],
      [words('m12 m23 m31'), words('m13 m32 m21')],
      [words('m12 m13 m12 m13'), words('m12 m13')],
      [words('m12 m21 m12'), words('m12')],
      [words('m13 m12 m32'), words('m12 m13 m23')],
    ],
    reach: { target: [2, ...Array(discs - 1).fill(3)] },
  };
}

import { PermGroup } from './perm';

export const UNSEEN_GAMES: readonly Game[] = [
  lights3Game(6, 'lights3', words('t12 t12 t23 t34 t45 t56 t61 t16 t33 t44 t44 t25 t52 t66'), [
    [words('t11 t11 t11'), []],
    [words('t11 t22'), words('t22 t11')],
    [words('t11 t11'), words('t11 t11 t11 t11 t11')],
    [words('t11 t12'), words('t21 t22')],
    [words('t11 t13 t15 t31 t33 t35 t51 t53 t55'), words('t22 t24 t26 t42 t44 t46 t62 t64 t66')],
    [words('t12 t21'), words('t11 t11 t22 t22')],
  ], Array.from({ length: 36 }, (_, k) => (k === 0 ? 1 : 0))),
  topSpinGame(20, 4, 'topspin', 13, 14, [
    [words('t t'), []],
    [words('r l'), []],
    [words('r^20'), []],
    [words('t r t l'), words('r t l t')],
    [words('t r^4 t l^4'), words('r^4 t l^4 t')],
    [words('r t'), words('t r')],
  ].map(([u, v]) => [u.flatMap(expandPow), v.flatMap(expandPow)] as [string[], string[]]), { target: [2, 1, ...Array.from({ length: 18 }, (_, i) => i + 3)] }),
  hanoiGame(12, 'hanoi12'),
];

function expandPow(w: string): string[] {
  const m = /^(\w+)\^(\d+)$/.exec(w);
  return m ? Array(Number(m[2])).fill(m[1]) : [w];
}
