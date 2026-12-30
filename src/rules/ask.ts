/**
 * The designer's questions, asked of any rule game by brute force over the
 * positions reachable from the start: shortest win, how many positions, whether
 * two move sequences always do the same thing, whether a position can be
 * reached, a winning first move; and the game's own (law ...) forms, each
 * checked from every reachable position.
 */
import { applyMove, evaluateIn, successors, valueOf, varying, type RuleGame } from './lang';
import { StateIndex } from './states';
import { readForms } from '../gfl/reader';
import { analyze, labelAnswers, positionOf, shiftAnswers, wonPosition, type Structure } from './structure';

export const posKey = (s: readonly number[]) => s.join(',');

export interface Explored { states: number[][]; truncated: boolean }

/** Every position reachable from `from` with the given moves, breadth first, up to `limit` positions. */
export function explore(g: RuleGame, moves = g.moves.map((m) => m.name), limit = 2_000_000, from = g.start): Explored {
  const seen = new StateIndex(from.length, 1024, varying(g));
  seen.add(from);
  const states = [from];
  const some = moves.length === g.moves.length && moves.every((m, i) => m === g.moves[i].name) ? undefined : moves;
  for (let i = 0; i < states.length; i++) {
    const s = states[i];
    for (const t of successors(g, s, some)) {
      if (t === s || seen.add(t) < 0) continue; // a move that changes nothing returns the same array
      if (states.length >= limit) return { states, truncated: true };
      states.push(t);
    }
  }
  return { states, truncated: false };
}

export const runSeq = (g: RuleGame, s: number[], seq: readonly string[]) => seq.reduce((t, m) => applyMove(g, t, m), s);

/** Fewest moves to a position where `goal` holds, and one such sequence; null if none is reachable. */
export function shortest(g: RuleGame, goal: (s: number[]) => boolean, limit = 2_000_000): { length: number; moves: string[] } | null {
  // Queue position i is state index i: parent[i] and by[i] lead back to the start.
  const seen = new StateIndex(g.start.length, 1024, varying(g));
  seen.add(g.start);
  const queue = [g.start];
  const parent: number[] = [-1];
  const by: number[] = [-1];
  for (let i = 0; i < queue.length && queue.length <= limit; i++) {
    const s = queue[i];
    if (goal(s)) {
      const path: string[] = [];
      for (let k = i; parent[k] >= 0; k = parent[k]) path.push(g.moves[by[k]].name);
      path.reverse();
      return { length: path.length, moves: path };
    }
    const next = successors(g, s);
    for (let mi = 0; mi < next.length; mi++) {
      if (next[mi] === s || seen.add(next[mi]) < 0) continue;
      queue.push(next[mi]);
      parent.push(i);
      by.push(mi);
    }
  }
  return null;
}

/**
 * The nearest position (fewest moves from the start) from which two move sequences end apart, the
 * moves that reach it, and only the names on which the two ends differ. Breadth first, so the path
 * is a shortest one. Null if none turns up within the limit.
 */
export function sameCounterexample(g: RuleGame, left: readonly string[], right: readonly string[], limit = 300_000):
  { path: string[]; from: number[]; left: number[]; right: number[]; text: string } | null {
  const r = shortest(g, (s) => posKey(runSeq(g, s, left)) !== posKey(runSeq(g, s, right)), limit);
  if (!r) return null;
  const from = runSeq(g, g.start, r.moves);
  const a = runSeq(g, from, left), b = runSeq(g, from, right);
  const diff = g.names.map((n, k) => (a[k] === b[k] ? null : `${n}=${a[k]} vs ${n}=${b[k]}`)).filter(Boolean);
  const reach = r.moves.length ? `after ${shortList(r.moves)} (${r.moves.length} move${r.moves.length === 1 ? '' : 's'} from the start)` : 'at the start';
  return { path: r.moves, from, left: a, right: b, text: `${reach} the two sides end apart: ${diff.join(', ')}` };
}

/** A long move list, shortened in the middle. */
export const shortList = (ms: readonly string[]) => (ms.length > 60 ? `${ms.slice(0, 30).join(' ')} ... (${ms.length - 60} more) ... ${ms.slice(-30).join(' ')}` : ms.join(' '));

export const isWon = (g: RuleGame) => (s: number[]) => valueOf(g, s, 'won') !== 0;

export interface SameResult { same: boolean; checked: number; counter?: { from: number[]; left: number[]; right: number[] } }

/** Do two move sequences end in the same position from every given position? */
export function same(g: RuleGame, left: readonly string[], right: readonly string[], states: number[][]): SameResult {
  for (let i = 0; i < states.length; i++) {
    const a = runSeq(g, states[i], left), b = runSeq(g, states[i], right);
    if (posKey(a) !== posKey(b)) return { same: false, checked: i + 1, counter: { from: states[i], left: a, right: b } };
  }
  return { same: true, checked: states.length };
}

/** Parses "x=1 y=2" (state or let names) into a test on positions. */
export function positionTest(g: RuleGame, text: string): (s: number[]) => boolean {
  const parts = text.trim().split(/[\s,]+/).map((p) => p.split('='));
  for (const p of parts) if (p.length !== 2 || Number.isNaN(Number(p[1]))) throw new Error(`Cannot read '${p.join('=')}': write name=value`);
  return (s) => parts.every(([n, v]) => valueOf(g, s, n) === Number(v));
}

/**
 * First moves after which the mover wins whatever the other side does, by working back from the
 * positions where the game is over (retrograde analysis over every reachable position). A position
 * where `won` holds is over and lost for the player to move; a move that changes nothing does not
 * count; positions that can go round for ever are not wins. Null when there are too many positions.
 */
export function winningMoves(g: RuleGame, limit = 2_000_000): string[] | null {
  const ex = explore(g, undefined, limit);
  if (ex.truncated) return null;
  const over = isWon(g);
  const index = new StateIndex(g.start.length, ex.states.length, varying(g));
  for (const s of ex.states) index.add(s);
  const n = ex.states.length;
  const succ: number[][] = ex.states.map((s, i) => (over(s) ? [] : [...new Set(successors(g, s).map((t) => index.indexOf(t)))].filter((j) => j !== i)));
  const pred: number[][] = Array.from({ length: n }, () => []);
  succ.forEach((ts, i) => ts.forEach((j) => pred[j].push(i)));
  // 1 win, -1 loss, 0 not settled, for the player to move.
  const value = new Int8Array(n);
  const left = succ.map((ts) => ts.length);
  const queue: number[] = [];
  for (let i = 0; i < n; i++) if (left[i] === 0) { value[i] = -1; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (const p of pred[i]) {
      if (value[p]) continue;
      if (value[i] === -1) { value[p] = 1; queue.push(p); }
      else if (--left[p] === 0) { value[p] = -1; queue.push(p); }
    }
  }
  return g.moves.map((m) => m.name).filter((m) => {
    const j = index.indexOf(applyMove(g, g.start, m));
    return j !== 0 && value[j] === -1;
  });
}

export interface LawResult { name: string; holds: boolean; checked: number; counter?: SameResult['counter']; path?: string[] }

export function checkLaws(g: RuleGame, states = explore(g).states): LawResult[] {
  return g.laws.map((law) => {
    const r = same(g, law.left, law.right, states);
    const c = r.same ? null : sameCounterexample(g, law.left, law.right, states.length);
    return { name: law.name, holds: r.same, checked: r.checked, counter: c ? { from: c.from, left: c.left, right: c.right } : r.counter, path: c?.path };
  });
}

// ---- answers that use the moves' structure (structure.ts), falling back to search ----


export interface Answer<T> { value: T; how: string; proof: boolean }

const cache = new WeakMap<RuleGame, Structure>();
export function structureOf(g: RuleGame): Structure {
  let s = cache.get(g);
  if (!s) { s = analyze(g); cache.set(g, s); }
  return s;
}

export function askSame(g: RuleGame, pairs: [string[], string[]][], limit: number): Answer<boolean>[] {
  // A "false" says where: the shortest way from the start to a position the two sides split on.
  return askSameBare(g, pairs, limit).map((a, i) => {
    if (a.value) return a;
    const c = sameCounterexample(g, pairs[i][0], pairs[i][1], limit);
    return c ? { ...a, how: `${c.text}; ${a.how}` } : a;
  });
}

function askSameBare(g: RuleGame, pairs: [string[], string[]][], limit: number): Answer<boolean>[] {
  const st = structureOf(g);
  if (st.labels.kind === 'labels' && !st.labels.truncated) {
    const a = labelAnswers(g, st.labels);
    const how = st.labels.pureRearrangement
      ? 'every move rearranges cells without reading their values, so one position decides it'
      : `moves only copy values and compare them with ${st.labels.specials.join(' ')}, so one position per pattern of those values decides it (${st.labels.reps.length} patterns)`;
    return pairs.map(([u, v]) => ({ value: a.same(u, v), how, proof: true }));
  }
  if (st.shifts.kind === 'shifts') {
    const a = shiftAnswers(g, st.shifts);
    return pairs.map(([u, v]) => ({ value: a.same(u, v), how: 'every move adds fixed amounts, so the two sides are the same exactly when they add the same amounts', proof: true }));
  }
  const ex = explore(g, undefined, limit);
  return pairs.map(([u, v]) => {
    const r = same(g, u, v, ex.states);
    if (!r.same) return { value: false, how: `search over ${r.checked} positions`, proof: true };
    return { value: true, how: `checked from ${r.checked} positions${ex.truncated ? ' (search stopped early: not a proof)' : ''}`, proof: !ex.truncated };
  });
}

export function askReachable(g: RuleGame, limit: number): Answer<bigint> {
  const st = structureOf(g);
  if (st.labels.kind === 'labels' && st.labels.group) {
    return { value: labelAnswers(g, st.labels).reachable!, how: `${st.labels.reps.length} pattern(s) of the special values times ${st.labels.group.order()} rearrangements of the other values`, proof: true };
  }
  if (st.shifts.kind === 'shifts') return { value: shiftAnswers(g, st.shifts).reachable, how: 'the size of the group of amounts the moves can add (Hermite normal form)', proof: true };
  const ex = explore(g, undefined, limit);
  return { value: BigInt(ex.states.length), how: ex.truncated ? `search stopped after ${limit} positions: at least this many` : 'counted by search', proof: !ex.truncated };
}

/** Can `spec` ("x=1 y=2") be reached, with only `moves` if given? Uses structure when spec names every state. */
export function askReach(g: RuleGame, spec: string, moves: string[] | undefined, limit: number): Answer<boolean | null> {
  let test: (s: number[]) => boolean;
  let full: number[] | null;
  if (spec.trim().startsWith('(')) {
    // An expression, as in a let: (= [p<k> :for k 1 12] [12 11 ...]) or (all (= c<r><k> 0) :for r 1 9 k 1 9).
    const form = readForms(spec)[0];
    const fn = g.compile(form);
    test = (s) => evaluateIn(g, s, fn) !== 0;
    full = positionOf(g, form);
  } else {
    test = positionTest(g, spec);
    const given = new Map(spec.trim().split(/[\s,]+/).map((p) => p.split('=') as [string, string]));
    full = g.names.every((n) => given.has(n)) ? g.names.map((n) => Number(given.get(n))) : null;
  }
  if (full) {
    const st = moves ? analyze(g, moves) : structureOf(g);
    if (st.labels.kind === 'labels' && st.labels.group) {
      const r = labelAnswers(g, st.labels).canReach(full);
      if (r) return { value: r.reachable, how: r.why, proof: true };
    }
    if (st.shifts.kind === 'shifts') {
      const r = shiftAnswers(g, st.shifts).canReach(full);
      if (r.reachable) return { value: true, how: 'the amounts it needs are a sum of the moves\' amounts', proof: true };
      const names = st.shifts.vars.map((k) => g.names[k]);
      const terms = r.coefficients.map((c, i) => (c === 0n ? '' : `${c === 1n ? '' : `${c}*`}${names[i]}`)).filter(Boolean);
      return { value: false, how: `(${terms.join(' + ')}) mod ${r.modulus} is kept by every move; it is ${r.atStart} at the start and ${r.atTarget} there`, proof: true };
    }
  }
  const sh = shortest(g, test, limit);
  if (sh) return { value: true, how: `by ${sh.moves.join(' ') || 'the start itself'}`, proof: true };
  const ex = explore(g, moves, limit);
  if (!ex.truncated) return { value: false, how: `none of the ${ex.states.length} reachable positions`, proof: true };
  return { value: null, how: `not found in the first ${limit} positions (stopped; not a proof)`, proof: false };
}

/** Fewest moves to won: exact by structure for shift games, by a guided search when `guide` names a let that never overestimates, else by search. */
export function askShortest(g: RuleGame, limit: number, guide?: string, maxNodes = 200_000_000): Answer<{ length: number; moves: string[] } | null> {
  const st = structureOf(g);
  const goal = wonPosition(g);
  if (!guide && st.shifts.kind === 'shifts' && goal) {
    const r = shiftAnswers(g, st.shifts).shortest(goal);
    if (r === 'unreachable') return { value: null, how: 'the won position cannot be reached', proof: true };
    if (r) return { value: r, how: 'moves commute, so it is the smallest count over every way the moves can add up to the target', proof: true };
  }
  if (guide) {
    const h = (s: number[]) => valueOf(g, s, guide);
    const won = isWon(g);
    let bound = h(g.start), nodes = 0, inconsistent = 0, checked = 0;
    const path: string[] = [];
    const onPath = new Set<string>([posKey(g.start)]);
    const search = (s: number[], depth: number): number => {
      const f = depth + h(s);
      if (f > bound) return f;
      if (won(s)) return -1;
      if (++nodes > maxNodes) throw new Error('budget');
      let min = Infinity;
      const hs = h(s);
      for (const m of g.moves) {
        const t = applyMove(g, s, m.name);
        const k = posKey(t);
        // A guide that never overestimates drops by at most one per move; count the moves where it drops more.
        checked++;
        if (hs > h(t) + 1) inconsistent++;
        if (onPath.has(k)) continue;
        onPath.add(k); path.push(m.name);
        const r = search(t, depth + 1);
        if (r === -1) return -1;
        onPath.delete(k); path.pop();
        min = Math.min(min, r);
      }
      return min;
    };
    try {
      for (;;) {
        const r = search(g.start, 0);
        if (r === -1) {
          const goalOk = h(runSeq(g, g.start, path)) === 0;
          const note = inconsistent || !goalOk
            ? `; warning: ${guide} dropped by more than 1 on ${inconsistent} of ${checked} moves${goalOk ? '' : ` and is ${h(runSeq(g, g.start, path))} at the won position`}, so it may overestimate and this may not be the shortest`
            : `; ${guide} dropped by at most 1 on all ${checked} moves the search tried and is 0 at the end, as a guide that never overestimates must`;
          return { value: { length: path.length, moves: path.slice() }, how: `iterative deepening guided by ${guide}; shortest if ${guide} never overestimates the moves left${note}`, proof: false };
        }
        if (r === Infinity) return { value: null, how: 'no won position is reachable', proof: true };
        bound = r;
      }
    } catch {
      return { value: null, how: `guided search stopped after ${maxNodes} positions at bound ${bound}`, proof: false };
    }
  }
  const r = shortest(g, isWon(g), limit);
  if (r) return { value: r, how: 'breadth-first search: the shortest', proof: true };
  return { value: null, how: `no won position found within ${limit} positions (not a proof)`, proof: false };
}
