/** Questions about a row of cells read as it stands: first and last cells where something holds, runs, falls. */
import type { Feature } from './learn';

/**
 * Day 21: "the first cell where ..." as features, and as pointers to a move. Day 20's agents won
 * with puzzles whose perfect rule is one sentence ("press the button of the leftmost wrong lamp");
 * a decision tree needed eight levels to say it. With these, the sentence is one leaf.
 */
export function indexFeatures(L: number, goal?: number[]): Feature[] {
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
export function runFeatures(L: number, goal?: number[]): { point: Feature[]; plain: Feature[] } {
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
 * Day 65: where a row of places last goes down, the place there and the place after it (the card to pull to the
 * front, when the row is the places of the values taken in the won position's order).
 */
export function lastFallFeatures(what: string, row: (x: number[]) => number[]): Feature[] {
  const lastDown = (y: number[]) => { for (let k = y.length - 2; k >= 0; k--) if (y[k] > y[k + 1]) return k + 1; return 0; };
  return [
    { text: `(on ${what}: the last place larger than the one after it)`, at: (x) => lastDown(row(x)) },
    { text: `(on ${what}: the place at the last one larger than the one after it)`, at: (x) => { const y = row(x), k = lastDown(y); return k ? y[k - 1] : -1; } },
    { text: `(on ${what}: the place after the last one larger than the one after it)`, at: (x) => { const y = row(x), k = lastDown(y); return k ? y[k] : -1; } },
  ];
}
