/**
 * What the traces leave open (day 5). Traces and probes fix a set of rules only on
 * the (position, move) pairs they actually tried; on every other pair of the
 * agent's own rules, any outcome would fit them equally well. `gfl rules gaps`
 * lists those untried pairs and suggests one probe that tries as many as it can.
 * It works on the agent's rules, so it can only see positions those rules have:
 * hidden state the rules leave out is invisible to it.
 */
import { applyMove, type RuleGame } from './lang';
import { posKey } from './ask';

export interface Gaps {
  positions: number;
  truncated: boolean;
  pairs: number;
  tried: number;
  /** Untried pairs, nearest first: how to get there from the start, and the move to try. */
  untried: { path: string[]; move: string; position: number[] }[];
  /** One probe (at most `maxProbe` moves, from the start) and how many untried pairs it tries. */
  probe: { moves: string[]; covers: number };
}

export function gaps(g: RuleGame, runs: readonly (readonly string[])[], limit = 200_000, maxProbe = 30): Gaps {
  const moves = g.moves.map((m) => m.name);
  const parent = new Map<string, [string, string] | null>([[posKey(g.start), null]]);
  const states = [g.start];
  let truncated = false;
  outer: for (let i = 0; i < states.length; i++) {
    for (const m of moves) {
      const t = applyMove(g, states[i], m);
      const k = posKey(t);
      if (parent.has(k)) continue;
      if (states.length >= limit) { truncated = true; break outer; }
      parent.set(k, [posKey(states[i]), m]);
      states.push(t);
    }
  }
  const pathTo = (k: string): string[] => {
    const out: string[] = [];
    for (let p = parent.get(k); p; p = parent.get(p[0])) out.unshift(p[1]);
    return out;
  };
  const tried = new Set<string>();
  for (const run of runs) {
    let s = g.start;
    for (const m of run) { tried.add(`${posKey(s)}|${m}`); s = applyMove(g, s, m); }
  }
  const untried: Gaps['untried'] = [];
  let triedHere = 0;
  for (const s of states) {
    for (const m of moves) {
      if (tried.has(`${posKey(s)}|${m}`)) triedHere++;
      else untried.push({ path: pathTo(posKey(s)), move: m, position: s });
    }
  }
  return { positions: states.length, truncated, pairs: states.length * moves.length, tried: triedHere, untried, probe: suggestProbe(g, tried, parent, maxProbe) };
}

/** Greedy: walk to the nearest untried pair, try it, repeat while the probe has room. */
function suggestProbe(g: RuleGame, tried: Set<string>, known: Map<string, unknown>, maxProbe: number): Gaps['probe'] {
  const moves = g.moves.map((m) => m.name);
  const done = new Set(tried);
  const seq: string[] = [];
  let covers = 0;
  let cur = g.start;
  for (;;) {
    const room = maxProbe - seq.length;
    if (room <= 0) break;
    // breadth first from cur over the rules, to the nearest position with an untried move
    const prev = new Map<string, [string, string, number[]] | null>([[posKey(cur), null]]);
    const queue: number[][] = [cur];
    let found: { path: string[]; move: string } | null = null;
    for (let i = 0; i < queue.length && !found; i++) {
      const s = queue[i];
      const k = posKey(s);
      const depth = (() => { let d = 0; for (let p = prev.get(k); p; p = prev.get(p[0])) d++; return d; })();
      if (depth + 1 > room) break;
      const m = moves.find((mv) => !done.has(`${k}|${mv}`));
      if (m) {
        const path: string[] = [];
        for (let p = prev.get(k); p; p = prev.get(p[0])) path.unshift(p[1]);
        found = { path, move: m };
        break;
      }
      for (const mv of moves) {
        const t = applyMove(g, s, mv);
        const tk = posKey(t);
        if (!prev.has(tk) && known.has(tk)) { prev.set(tk, [k, mv, s]); queue.push(t); }
      }
    }
    if (!found) break;
    for (const m of [...found.path, found.move]) {
      const key = `${posKey(cur)}|${m}`;
      if (!done.has(key)) { done.add(key); covers++; }
      cur = applyMove(g, cur, m);
      seq.push(m);
    }
  }
  return { moves: seq, covers };
}

/** Writes a run of moves short: a,a,a,b becomes a^3,b. */
export function shortMoves(moves: readonly string[]): string {
  const out: string[] = [];
  for (let i = 0; i < moves.length;) {
    let j = i;
    while (j < moves.length && moves[j] === moves[i]) j++;
    out.push(j - i > 1 ? `${moves[i]}^${j - i}` : moves[i]);
    i = j;
  }
  return out.join(',');
}

/** Reads a probe's moves: commas or spaces between moves, m^n repeats a move, (a b)^n a group. */
export function expandMoves(text: string, valid: readonly string[]): string[] {
  const toks = text.replace(/,/g, ' ').match(/\(|\)\^?\d*|[^\s()]+/g) ?? [];
  let i = 0;
  const list = (inside: boolean): string[] => {
    const out: string[] = [];
    while (i < toks.length) {
      const t = toks[i++];
      if (t === '(') { const inner = list(true); out.push(...inner); continue; }
      if (t.startsWith(')')) {
        if (!inside) throw new Error('Unmatched )');
        const n = t.length > 1 ? Number(t.slice(2)) : 1;
        return Array.from({ length: n }, () => out).flat();
      }
      const [name, rep] = t.split('^');
      if (!valid.includes(name)) throw new Error(`Not a move: ${name}`);
      const n = rep === undefined ? 1 : Number(rep);
      if (!Number.isInteger(n) || n < 0) throw new Error(`Bad repeat: ${t}`);
      for (let k = 0; k < n; k++) out.push(name);
    }
    if (inside) throw new Error('Unmatched (');
    return out;
  };
  return list(false);
}
