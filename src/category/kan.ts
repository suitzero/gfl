/**
 * Kan extensions on a grid of yes/no answers.
 *
 * The board is days of practice (x) by board size (y); more of either is easier,
 * so the hidden answer is monotone: success at a cell means success at every
 * cell up and to the right. Observing a few cells is a functor F from the
 * observed cells into {fail < success}, and extending it along the inclusion K
 * into the whole board has two best answers:
 *   Lan(b) = max { F(a) : a <= b }   the least extension (success only when forced)
 *   Ran(b) = min { F(a) : a >= b }   the greatest extension (fail only when forced)
 * Every monotone guess that agrees with the observations lies between them.
 */

export const N = 6;
export type Obs = Map<number, boolean>;
export const idx = (x: number, y: number) => y * N + x;
export const xy = (i: number): [number, number] => [i % N, Math.floor(i / N)];
const leq = (a: number, b: number) => xy(a)[0] <= xy(b)[0] && xy(a)[1] <= xy(b)[1];

export function lan(obs: Obs): boolean[] {
  return Array.from({ length: N * N }, (_, b) => [...obs].some(([a, v]) => v && leq(a, b)));
}

export function ran(obs: Obs): boolean[] {
  return Array.from({ length: N * N }, (_, b) => ![...obs].some(([a, v]) => !v && leq(b, a)));
}

/** Per cell: true / false where the observations force it, null where Lan and Ran disagree. */
export function forced(obs: Obs): (boolean | null)[] {
  const l = lan(obs), r = ran(obs);
  return l.map((v, i) => (v === r[i] ? v : null));
}

/** A hidden monotone answer: a staircase given by, for each x, the smallest y that succeeds (N = never). */
export type Stair = number[];
export const answer = (s: Stair, i: number) => xy(i)[1] >= s[xy(i)[0]];

export function randomStair(rand: () => number): Stair {
  // Non-increasing thresholds: more days never needs a bigger board.
  const s: number[] = [2 + Math.floor(rand() * (N - 1))];
  for (let x = 1; x < N; x++) s.push(Math.max(0, s[x - 1] - Math.floor(rand() * 2.2)));
  return s;
}

/** Count of staircases still consistent with the observations. */
function consistent(obs: Obs): Stair[] {
  const out: Stair[] = [];
  const rec = (x: number, prefix: number[], maxT: number) => {
    if (x === N) { out.push([...prefix]); return; }
    for (let t = 0; t <= maxT; t++) {
      let ok = true;
      for (const [i, v] of obs) {
        const [ox, oy] = xy(i);
        if (ox === x && (oy >= t) !== v) { ok = false; break; }
      }
      if (!ok) continue;
      prefix.push(t);
      rec(x + 1, prefix, t);
      prefix.pop();
    }
  };
  rec(0, [], N);
  return out;
}

/** The unknown cell whose answer splits the remaining possibilities most evenly. */
export function bestTest(obs: Obs): number | null {
  const f = forced(obs);
  const stairs = consistent(obs);
  let best: number | null = null, bestScore = Infinity;
  f.forEach((v, i) => {
    if (v !== null) return;
    const yes = stairs.filter((s) => answer(s, i)).length;
    const score = Math.abs(2 * yes - stairs.length);
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

/** Tests the planner needs to pin down a staircase. */
export function testsNeeded(s: Stair): number {
  const obs: Obs = new Map();
  let n = 0;
  for (;;) {
    const t = bestTest(obs);
    if (t === null) return n;
    obs.set(t, answer(s, t));
    n++;
  }
}

/** Level 9: the fixed observations the player reasons from. */
export const L9_OBS: Obs = new Map([
  [idx(2, 3), true], [idx(4, 1), true], [idx(1, 2), false], [idx(3, 0), false],
]);
