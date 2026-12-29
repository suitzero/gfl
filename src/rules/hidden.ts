/**
 * Day 5's hidden games: the agent sees only what happens when moves are played,
 * never the rules, and writes the shortest rules that reproduce it. Each game is
 * an ordinary reference game (games.ts) whose text is withheld. The traces and
 * probes come from `gfl rules traces` and `gfl rules probe`; held-out runs
 * the agent never sees grade the result (`gfl rules check`).
 */
import type { Game } from './games';
import { mulberry } from './judge';

const mod = (a: number, m: number) => ((a % m) + m) % m;

const dial2: Game = {
  id: 'h-a', title: 'Hidden game A', text: '', observeOnly: true,
  moves: ['a', 'b'], observe: ['x', 'y'], start: [0, 0],
  // a turns x; b adds x to y. Both wrap at 5.
  apply: (s, m) => (m === 'a' ? [mod(s[0] + 1, 5), s[1]] : [s[0], mod(s[1] + s[0], 5)]),
  look: (s) => s, won: (s) => s[0] === 0 && s[1] === 4,
  pairs: [], reach: { target: [0, 0] },
};

const lift: Game = {
  id: 'h-b', title: 'Hidden game B', text: '', observeOnly: true,
  moves: ['u', 'd', 'o'], observe: ['floor', 'door'], start: [0, 0],
  // The car moves only with the door shut, between floors 0 and 4; o opens or shuts the door.
  apply: (s, m) => {
    const [f, door] = s;
    if (m === 'o') return [f, 1 - door];
    if (door) return s;
    return [Math.max(0, Math.min(4, f + (m === 'u' ? 1 : -1))), door];
  },
  look: (s) => s, won: (s) => s[0] === 4 && s[1] === 1,
  pairs: [], reach: { target: [0, 0] },
};

const ring5: Game = {
  id: 'h-c', title: 'Hidden game C', text: '', observeOnly: true,
  moves: ['p1', 'p2', 'p3', 'p4', 'p5'], observe: ['b1', 'b2', 'b3', 'b4', 'b5'], start: [1, 0, 0, 1, 0],
  // pk flips bulb k and the next one round the ring.
  apply: (s, m) => { const k = Number(m[1]) - 1; const t = s.slice(); t[k] ^= 1; t[(k + 1) % 5] ^= 1; return t; },
  look: (s) => s, won: (s) => s.every((v) => v === 0),
  pairs: [], reach: { target: [0, 0, 0, 0, 0] },
};

const cups4: Game = {
  id: 'h-d', title: 'Hidden game D', text: '', observeOnly: true,
  moves: ['s', 'c'], observe: ['q1', 'q2', 'q3', 'q4'], start: [1, 2, 3, 4],
  // s swaps the middle two; c moves the first to the back.
  apply: (s, m) => (m === 's' ? [s[0], s[2], s[1], s[3]] : [s[1], s[2], s[3], s[0]]),
  look: (s) => s, won: (s) => s.join() === '4,3,2,1',
  pairs: [], reach: { target: [1, 2, 3, 4] },
};

const odometer: Game = {
  id: 'h-e', title: 'Hidden game E', text: '', observeOnly: true,
  moves: ['i', 'j'], observe: ['d1', 'd2', 'd3'], start: [0, 0, 0],
  // A three-digit counter in base 3 (d1 lowest): i adds 1, j adds 4; it wraps after 26.
  apply: (s, m) => { const n = mod(s[0] + 3 * s[1] + 9 * s[2] + (m === 'i' ? 1 : 4), 27); return [n % 3, Math.floor(n / 3) % 3, Math.floor(n / 9)]; },
  look: (s) => s, won: (s) => s.join() === '2,2,2',
  pairs: [], reach: { target: [0, 0, 0] },
};

const walker: Game = {
  id: 'h-f', title: 'Hidden game F', text: '', observeOnly: true,
  moves: ['f', 't'], observe: ['pos'], start: [0, 1],
  // A walker on cells 0..6 faces right or left (not observed); f steps unless it would leave
  // the cells or step onto cell 5 from the left (a wall between 4 and 5); t turns round.
  apply: (s, m) => {
    const [p, dir] = s;
    if (m === 't') return [p, -dir];
    const q = p + dir;
    if (q < 0 || q > 6) return s;
    if ((p === 4 && q === 5) || (p === 5 && q === 4)) return s;
    return [q, dir];
  },
  look: (s) => [s[0]], won: (s) => s[0] === 6,
  pairs: [], reach: { target: [0] },
};

// Round two: games whose random traces leave parts of the rules untried.

const tank: Game = {
  id: 'h-g', title: 'Hidden game G', text: '', observeOnly: true,
  moves: ['u', 'd'], observe: ['level'], start: [0],
  // u fills one unit up to 15; d drains one down to 0.
  apply: (s, m) => [Math.max(0, Math.min(15, s[0] + (m === 'u' ? 1 : -1)))],
  look: (s) => s, won: (s) => s[0] === 15,
  pairs: [], reach: { target: [0] },
};

const lock: Game = {
  id: 'h-h', title: 'Hidden game H', text: '', observeOnly: true,
  moves: ['x', 'y', 'z'], observe: ['a', 'b', 'c', 'open'], start: [0, 0, 0, 0],
  // Three wheels 0..3; each move turns one. Once the wheels show 2 3 1 the lock opens for good.
  apply: (s, m) => {
    const t = s.slice();
    const k = m === 'x' ? 0 : m === 'y' ? 1 : 2;
    t[k] = (t[k] + 1) % 4;
    if (t[0] === 2 && t[1] === 3 && t[2] === 1) t[3] = 1;
    return t;
  },
  look: (s) => s, won: (s) => s[3] === 1,
  pairs: [], reach: { target: [0, 0, 0, 0] },
};

const sticky: Game = {
  id: 'h-i', title: 'Hidden game I', text: '', observeOnly: true,
  moves: ['k', 'w'], observe: ['lamp'], start: [0, 0],
  // k toggles the lamp, except that every third k in a row does nothing; w resets the count.
  apply: (s, m) => {
    const [lamp, n] = s;
    if (m === 'w') return [lamp, 0];
    return n === 2 ? [lamp, 0] : [1 - lamp, n + 1];
  },
  look: (s) => [s[0]], won: (s) => s[0] === 1,
  pairs: [], reach: { target: [0] },
};

const grid: Game = {
  id: 'h-j', title: 'Hidden game J', text: '', observeOnly: true,
  moves: ['n', 's', 'e', 'w'], observe: ['x', 'y'], start: [0, 0],
  // A token on a 6x6 board, x and y 0..5; it cannot leave the board or enter cell x=4 y=3.
  apply: (s, m) => {
    const [x, y] = s;
    const [nx, ny] = m === 'n' ? [x, y + 1] : m === 's' ? [x, y - 1] : m === 'e' ? [x + 1, y] : [x - 1, y];
    if (nx < 0 || ny < 0 || nx > 5 || ny > 5 || (nx === 4 && ny === 3)) return s;
    return [nx, ny];
  },
  look: (s) => s, won: (s) => s[0] === 5 && s[1] === 5,
  pairs: [], reach: { target: [0, 0] },
};

const counter: Game = {
  id: 'h-k', title: 'Hidden game K', text: '', observeOnly: true,
  moves: ['i', 'r'], observe: ['n'], start: [0],
  // i counts up and wraps after 11 back to 0; r resets to 0.
  apply: (s, m) => (m === 'r' ? [0] : [(s[0] + 1) % 12]),
  look: (s) => s, won: (s) => s[0] === 11,
  pairs: [], reach: { target: [0] },
};

const phase: Game = {
  id: 'h-l', title: 'Hidden game L', text: '', observeOnly: true,
  moves: ['a', 'b'], observe: ['x'], start: [0, 0],
  // A hidden clock ticks 0,1,2 with every move; a adds the clock (before the tick) to x, mod 7.
  apply: (s, m) => {
    const [x, p] = s;
    return [m === 'a' ? (x + p) % 7 : x, (p + 1) % 3];
  },
  look: (s) => [s[0]], won: (s) => s[0] === 6,
  pairs: [], reach: { target: [0] },
};

export const HIDDEN_GAMES: readonly Game[] = [dial2, lift, ring5, cups4, odometer, walker, tank, lock, sticky, grid, counter, phase];

export interface Trace { moves: string[]; observed: number[][] }

/** Runs of random moves with what is observed at the start and after each move. */
export function traces(g: Game, runs: number, length: number, seed: number): Trace[] {
  const rand = mulberry(seed);
  return Array.from({ length: runs }, () => {
    const moves = Array.from({ length }, () => g.moves[Math.floor(rand() * g.moves.length)]);
    return playTrace(g, moves);
  });
}

export function playTrace(g: Game, moves: string[]): Trace {
  let s = g.start;
  const observed = [g.look(s)];
  for (const m of moves) { s = g.apply(s, m); observed.push(g.look(s)); }
  return { moves, observed };
}

/** The training traces every agent gets (seed 101); the held-out runs use other seeds. */
export const TRAIN = { runs: 3, length: 40, seed: 101 };
export const PROBE_BUDGET = 20;
