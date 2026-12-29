/**
 * Small rule games, the ground truth for "how well can an agent write the rules
 * of a game". Each game is a reference implementation in TypeScript: a start
 * state, named moves (a move that is not allowed changes nothing), what an
 * outside observer sees (a few named numbers) and when the game is won. From
 * that, `answers()` works out by brute force what a game designer would want to
 * know: the shortest win, how many states can be reached, which pairs of move
 * sequences always do the same thing, and whether a given position can be
 * reached. See docs/rules.md.
 */

export interface Game<S = number[]> {
  id: string;
  title: string;
  /** The rules in English, as the agent gets them. */
  text: string;
  moves: string[];
  /** Names of the observed numbers, in order. */
  observe: string[];
  start: S;
  apply(s: S, move: string): S;
  look(s: S): number[];
  won(s: S): boolean;
  /** Pairs of move sequences, for "do these always do the same thing?". */
  pairs: [string[], string[]][];
  /** A position (as observed numbers) and the moves allowed for "can it be reached from the start?". */
  reach: { target: number[]; moves?: string[] };
  /** Hidden games (day 5): the agent is graded on the observed values only, not on won. */
  observeOnly?: boolean;
  /** For two-player games: ask for a first move that wins against any reply. */
  winningMove?: { won: (s: S) => boolean; mover: (s: S) => number };
}

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/) : []);

function swap<T>(a: T[], i: number, j: number): T[] {
  const b = a.slice();
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}

const shell: Game = {
  id: 'shell',
  title: 'Three cups',
  text: `Three cups stand in a row at positions 1, 2, 3: red (1), green (2), blue (3), in that order.
Move a swaps the cups at positions 1 and 2. Move b swaps the cups at positions 2 and 3.
Observed: p1 p2 p3, the color number of the cup at each position. Won when the row reads blue, green, red (3 2 1).`,
  moves: ['a', 'b'],
  observe: ['p1', 'p2', 'p3'],
  start: [1, 2, 3],
  apply: (s, m) => (m === 'a' ? swap(s, 0, 1) : swap(s, 1, 2)),
  look: (s) => s,
  won: (s) => s.join() === '3,2,1',
  pairs: [
    [words('a b a'), words('b a b')],
    [words('a a'), []],
    [words('a b'), words('b a')],
    [words('a b a b'), words('b a')],
    [words('a b a b a b'), []],
    [words('a b b a'), words('b a a b')],
  ],
  reach: { target: [3, 2, 1], moves: ['a'] },
};

const N4 = 4;
const lightMoves: string[] = [];
for (let r = 1; r <= N4; r++) for (let c = 1; c <= N4; c++) lightMoves.push(`t${r}${c}`);
const lightNames = lightMoves.map((m) => `c${m.slice(1)}`);
function toggle(s: number[], m: string): number[] {
  const r = Number(m[1]) - 1, c = Number(m[2]) - 1;
  const b = s.slice();
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < N4 && cc >= 0 && cc < N4) b[rr * N4 + cc] ^= 1;
  }
  return b;
}
const lightStart = Array(16).fill(0);
for (const m of ['t12', 't23', 't34', 't41', 't22']) lightStart.splice(0, 16, ...toggle(lightStart, m));

const lights: Game = {
  id: 'lights',
  title: 'Lights out, 4 by 4',
  text: `A 4 by 4 grid of lights, rows 1-4 from the top, columns 1-4 from the left. Light at row r, column c is observed as c<r><c> (c11 ... c44), 1 lit and 0 off.
Move t<r><c> (t11 ... t44) flips that light and the up to four lights directly above, below, left and right of it.
At the start these lights are lit: ${lightNames.filter((_, k) => lightStart[k]).join(' ')}; all others are off. Won when every light is off.`,
  moves: lightMoves,
  observe: lightNames,
  start: lightStart,
  apply: toggle,
  look: (s) => s,
  won: (s) => s.every((x) => x === 0),
  pairs: [
    [words('t11 t11'), []],
    [words('t11 t23'), words('t23 t23 t23 t11')],
    [words('t11 t13 t22 t24 t31 t33 t42 t44'), words('t12 t14 t21 t23 t32 t34 t41 t43')],
    [words('t11 t14 t22 t23 t32 t33 t41 t44'), []],
    [words('t11 t12'), words('t21 t22')],
    [words('t12 t13 t21 t24 t31 t34 t42 t43'), []],
  ],
  reach: { target: [1, ...Array(15).fill(0)] },
};

// Hanoi: s[d] is the peg (1-3) of disc d+1 (disc 1 is the smallest).
function hanoiMove(s: number[], m: string): number[] {
  const from = Number(m[1]), to = Number(m[2]);
  const top = (p: number) => s.findIndex((q) => q === p);
  const d = top(from);
  if (d < 0) return s;
  const t = top(to);
  if (t >= 0 && t < d) return s;
  const b = s.slice();
  b[d] = to;
  return b;
}
const hanoi: Game = {
  id: 'hanoi',
  title: 'Tower of Hanoi, 3 discs',
  text: `Three pegs 1, 2, 3 and three discs of sizes 1 (smallest), 2 and 3, all on peg 1 at the start, largest at the bottom.
Move m<a><b> (m12 m13 m21 m23 m31 m32) takes the top disc of peg a and puts it on peg b. If peg a is empty, or the top disc of peg b is smaller than that disc, the move does nothing.
Observed: d1 d2 d3, the peg of each disc. Won when all three discs are on peg 3.`,
  moves: ['m12', 'm13', 'm21', 'm23', 'm31', 'm32'],
  observe: ['d1', 'd2', 'd3'],
  start: [1, 1, 1],
  apply: hanoiMove,
  look: (s) => s,
  won: (s) => s.every((p) => p === 3),
  pairs: [
    [words('m12 m21'), []],
    [words('m12 m12'), words('m12')],
    [words('m12 m23'), words('m13')],
    [words('m12 m13 m21'), words('m13 m12 m31')],
    [words('m12 m21 m12'), words('m12')],
    [words('m13 m31 m13 m31'), words('m13 m31')],
  ],
  reach: { target: [2, 2, 1] },
};

// Sliding puzzle on 2 rows of 3: s[k] is the tile in cell k+1 (row-major), 0 the blank.
function slideMove(s: number[], m: string): number[] {
  const z = s.indexOf(0), r = Math.floor(z / 3), c = z % 3;
  const [dr, dc] = m === 'u' ? [-1, 0] : m === 'd' ? [1, 0] : m === 'l' ? [0, -1] : [0, 1];
  const rr = r + dr, cc = c + dc;
  if (rr < 0 || rr > 1 || cc < 0 || cc > 2) return s;
  return swap(s, z, rr * 3 + cc);
}
const slide: Game = {
  id: 'slide',
  title: 'Sliding puzzle, 2 by 3',
  text: `Five tiles numbered 1-5 and one blank on a board of 2 rows and 3 columns. Cells are numbered 1 2 3 on the top row and 4 5 6 on the bottom row.
Observed: t1 ... t6, the tile in each cell, 0 for the blank. At the start the board reads 4 1 3 / 0 2 5 (t1..t6 = 4 1 3 0 2 5).
Moves u d l r move the blank one cell up, down, left or right by sliding the neighboring tile into it. A move that would take the blank off the board does nothing.
Won when the board reads 1 2 3 / 4 5 0.`,
  moves: ['u', 'd', 'l', 'r'],
  observe: ['t1', 't2', 't3', 't4', 't5', 't6'],
  start: [4, 1, 3, 0, 2, 5],
  apply: slideMove,
  look: (s) => s,
  won: (s) => s.join() === '1,2,3,4,5,0',
  pairs: [
    [words('u d'), []],
    [words('l l l'), words('l l')],
    [words('r l r l'), words('r l')],
    [words('u l d r'), words('l u r d')],
    [words('u u'), words('u')],
    [words('l r'), words('r l')],
  ],
  reach: { target: [2, 1, 3, 4, 5, 0] },
};

// Nim with heaps 3, 4, 5; s = [x, y, z, turn, winner]. Taking the last object wins.
const nimMoves = [1, 2, 3].map((k) => `a${k}`).concat([1, 2, 3, 4].map((k) => `b${k}`), [1, 2, 3, 4, 5].map((k) => `c${k}`));
function nimMove(s: number[], m: string): number[] {
  if (s[4] !== 0) return s;
  const h = 'abc'.indexOf(m[0]), k = Number(m.slice(1));
  if (s[h] < k) return s;
  const b = s.slice();
  b[h] -= k;
  if (b[0] + b[1] + b[2] === 0) b[4] = s[3];
  b[3] = 3 - s[3];
  return b;
}
const nim: Game = {
  id: 'nim',
  title: 'Nim, heaps 3 4 5',
  text: `Two players take turns. Three heaps hold 3, 4 and 5 stones (heaps a, b, c). Player 1 moves first.
Move <h><k> takes k stones from heap h: a1 a2 a3, b1 ... b4, c1 ... c5. Taking more stones than the heap has does nothing (and it stays the same player's turn).
The player who takes the last stone wins; after that, every move does nothing.
Observed: x y z (stones left in heaps a b c), turn (1 or 2, whose move it is), winner (0 while nobody has won, else 1 or 2). Won when winner is not 0.`,
  moves: nimMoves,
  observe: ['x', 'y', 'z', 'turn', 'winner'],
  start: [3, 4, 5, 1, 0],
  apply: nimMove,
  look: (s) => s,
  won: (s) => s[4] !== 0,
  pairs: [
    [words('a1 b1'), words('b1 a1')],
    [words('a1 a1'), words('a2')],
    [words('c5 c5'), words('c5')],
    [words('a3 a1'), words('a3')],
    [words('b2 b2'), words('b4')],
    [words('a1 a2'), words('a2 a1')],
  ],
  reach: { target: [0, 0, 0, 1, 2] },
  winningMove: { won: (s) => s[4] !== 0, mover: (s) => s[3] },
};

// Vending machine: s = [credit, stock].
function vendMove(s: number[], m: string): number[] {
  const [credit, stock] = s;
  if (m === 'n') return [Math.min(30, credit + 5), stock];
  if (m === 'd') return [Math.min(30, credit + 10), stock];
  if (m === 'r') return [0, stock];
  return credit >= 15 && stock > 0 ? [credit - 15, stock - 1] : s;
}
const vend: Game = {
  id: 'vend',
  title: 'Vending machine',
  text: `A drink machine holds 5 drinks and starts with 0 credit. Credit never goes above 30: extra money is lost.
Move n adds 5 credit, move d adds 10, move r refunds (credit becomes 0), move p buys a drink: if credit is at least 15 and a drink is left, credit goes down by 15 and one drink comes out; otherwise nothing happens.
Observed: credit, stock (drinks left). Won when stock is 0.`,
  moves: ['n', 'd', 'r', 'p'],
  observe: ['credit', 'stock'],
  start: [0, 5],
  apply: vendMove,
  look: (s) => s,
  won: (s) => s[1] === 0,
  pairs: [
    [words('n n'), words('d')],
    [words('r r'), words('r')],
    [words('p r'), words('r p')],
    [words('d d d'), words('d d d d')],
    [words('d n p'), words('n d p')],
    [words('r n'), words('n r n')],
  ],
  reach: { target: [25, 0] },
};

// Robot on a 4 by 4 grid with walls: s = [x, y, h], x right, y up, h 0 N 1 E 2 S 3 W.
// Walls are given as cells pairs that cannot be crossed.
const WALLS = new Set(['1,0|1,1', '2,1|3,1', '2,0|3,0', '1,2|2,2', '1,3|2,3', '3,1|3,2', '0,2|1,2']);
const wallKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
function robotMove(s: number[], m: string): number[] {
  const [x, y, h] = s;
  if (m === 'l') return [x, y, (h + 3) % 4];
  if (m === 'r') return [x, y, (h + 1) % 4];
  const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][h];
  const nx = x + dx, ny = y + dy;
  if (nx < 0 || nx > 3 || ny < 0 || ny > 3) return s;
  if (WALLS.has(wallKey(`${x},${y}`, `${nx},${ny}`))) return s;
  return [nx, ny, h];
}
const robot: Game = {
  id: 'robot',
  title: 'Robot in a walled grid',
  text: `A robot stands on a 4 by 4 grid of cells (x, y), x = 0..3 left to right, y = 0..3 bottom to top. It starts at (0, 0) facing north (heading 0; 1 east, 2 south, 3 west).
Move l turns it left (heading - 1, mod 4), move r turns it right, move f steps one cell forward; f does nothing at the grid's edge or if a wall is in the way.
Walls stand between these pairs of cells: (1,0)-(1,1), (2,1)-(3,1), (2,0)-(3,0), (1,2)-(2,2), (1,3)-(2,3), (3,1)-(3,2), (0,2)-(1,2).
Observed: x y h. Won when the robot is at (3, 3), any heading.`,
  moves: ['f', 'l', 'r'],
  observe: ['x', 'y', 'h'],
  start: [0, 0, 0],
  apply: robotMove,
  look: (s) => s,
  won: (s) => s[0] === 3 && s[1] === 3,
  pairs: [
    [words('l r'), []],
    [words('l l'), words('r r')],
    [words('l l l l'), []],
    [words('f l'), words('l f')],
    [words('f f f f'), words('f f f')],
    [words('l l f l l f'), words('f l l f l l')],
  ],
  reach: { target: [3, 0, 0] },
};

// Combination lock: three wheels 0..5.
function dialMove(s: number[], m: string): number[] {
  const add = m === 'a' ? [1, 1, 0] : m === 'b' ? [0, 1, 1] : [1, 0, 1];
  return s.map((v, k) => (v + add[k]) % 6);
}
const dial: Game = {
  id: 'dial',
  title: 'Three-wheel lock',
  text: `A lock has three wheels w1 w2 w3, each showing 0-5, all at 0 at the start. Turning a wheel past 5 brings it back to 0.
Move a turns wheels 1 and 2 forward by one, move b turns wheels 2 and 3, move c turns wheels 1 and 3.
Observed: w1 w2 w3. Won when the wheels read 3 4 5.`,
  moves: ['a', 'b', 'c'],
  observe: ['w1', 'w2', 'w3'],
  start: [0, 0, 0],
  apply: dialMove,
  look: (s) => s,
  won: (s) => s.join() === '3,4,5',
  pairs: [
    [words('a b'), words('b a')],
    [words('a b c'), []],
    [words('a a a a a a'), []],
    [words('a b c a b c a b c'), []],
    [words('a a b'), words('c b b b b b b')],
    [words('a c'), words('b a a')],
  ],
  reach: { target: [1, 0, 0] },
};

export const GAMES: readonly Game[] = [shell, lights, hanoi, slide, nim, vend, robot, dial];
export const gameById = (id: string) => GAMES.find((g) => g.id === id);

export interface Answers {
  /** Fewest moves from the start to a won position (or, in two-player games, to the end of the game). */
  shortest: number;
  /** Number of positions reachable from the start (distinct observations). */
  /** Exact; a bigint when it is too large for a number. */
  reachable: number | bigint;
  /** For each pair: do the two sequences give the same position from every reachable position? */
  same: boolean[];
  /** Can the reach target be reached from the start (with only the given moves, if any)? */
  canReach: boolean;
  /** Two-player games: every first move after which the mover wins whatever the other player does. */
  winningMoves?: string[];
}

const key = (g: Game, s: number[]) => g.look(s).join(',');

export function reachableStates(g: Game, moves = g.moves): Map<string, number[]> {
  const seen = new Map<string, number[]>([[key(g, g.start), g.start]]);
  const queue = [g.start];
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i];
    for (const m of moves) {
      const t = g.apply(s, m);
      const k = key(g, t);
      if (!seen.has(k)) { seen.set(k, t); queue.push(t); }
    }
  }
  return seen;
}

export function shortestWin(g: Game): number {
  const dist = new Map([[key(g, g.start), 0]]);
  const queue = [g.start];
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i];
    const d = dist.get(key(g, s))!;
    if (g.won(s)) return d;
    for (const m of g.moves) {
      const t = g.apply(s, m);
      if (!dist.has(key(g, t))) { dist.set(key(g, t), d + 1); queue.push(t); }
    }
  }
  return -1;
}

export const runMoves = (g: Game, s: number[], seq: readonly string[]) => seq.reduce((t, m) => g.apply(t, m), s);

/** Wins for the player to move, with memo; a position where the game is over is lost for the player to move. */
function winsFor(g: Game, s: number[], memo: Map<string, boolean>): boolean {
  const k = key(g, s);
  const hit = memo.get(k);
  if (hit !== undefined) return hit;
  let win = false;
  if (!g.winningMove!.won(s)) {
    for (const m of g.moves) {
      const t = g.apply(s, m);
      if (key(g, t) === k) continue;
      if (g.winningMove!.won(t) || !winsFor(g, t, memo)) { win = true; break; }
    }
  }
  memo.set(k, win);
  return win;
}

/** The reference answers: from the game's own solver if it has one (big games), else by brute force. */
export function answers(g: Game): Answers {
  const solver = (g as { solve?: () => Answers }).solve;
  return solver ? solver.call(g) : bruteAnswers(g);
}

/** Answers by visiting every reachable position. */
export function bruteAnswers(g: Game): Answers {
  const states = [...reachableStates(g).values()];
  const same = g.pairs.map(([u, v]) => states.every((s) => key(g, runMoves(g, s, u)) === key(g, runMoves(g, s, v))));
  const target = g.reach.target.join(',');
  const out: Answers = {
    shortest: shortestWin(g),
    reachable: states.length,
    same,
    canReach: reachableStates(g, g.reach.moves).has(target),
  };
  if (g.winningMove) {
    const memo = new Map<string, boolean>();
    out.winningMoves = g.moves.filter((m) => {
      const t = g.apply(g.start, m);
      return key(g, t) !== key(g, g.start) && (g.winningMove!.won(t) || !winsFor(g, t, memo));
    });
  }
  return out;
}
