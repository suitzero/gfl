/**
 * Day 60: does a rule play a game perfectly? Five red-team runs checked a candidate strategy the same way:
 * write it as lets in a copy of the game and see whether the learner then needs no questions. `gfl rules rule`
 * does it directly: the rule is an expression whose value is a move number (moves numbered from 0 in the
 * order of their names, as the learner's leaves number them), with extra lets that do not count as rules.
 * Over every position from which a win can be reached, it says how often the rule picks a best move (one that
 * brings the win one move closer) and lists positions where it does not.
 */
import { DEPTH_LIMIT, exploreGFL } from './depth';
import { parseRuleGame, valueOf, type Provided } from './lang';
import { distanceToWin } from './learn';
import { naturalOrder } from './questions';

export interface RuleCheck {
  positions: number;
  right: number;
  /** Move names in the order the rule numbers them, from 0. */
  order: string[];
  wrong: { values: number[]; chose: string; best: string[] }[];
  names: string[];
  error?: string;
}

/** The game's source with extra forms put inside its (game ...) form, before its last parenthesis. */
export function withForms(source: string, forms: string[]): string {
  const at = source.lastIndexOf(')');
  if (at < 0) throw new Error('no (game ...) form');
  return `${source.slice(0, at)}\n${forms.join('\n')}\n${source.slice(at)}`;
}

export function checkRule(source: string, move: string, lets: string[] = [], keep = 10, provided: Provided = {}): RuleCheck {
  const full = withForms(source, [...lets, `(let __rule ${move})`]);
  const g = parseRuleGame(full, provided, false);
  // the game itself is explored; the rule and its lets are only read at its positions (lets add no state)
  const explored = exploreGFL(source, DEPTH_LIMIT, provided);
  if (!('graph' in explored)) return { positions: 0, right: 0, order: [], wrong: [], names: g.names, error: explored.error || (explored.tooBig ? `more than ${DEPTH_LIMIT} positions` : 'the game could not be explored') };
  const gr = explored.graph;
  const M = gr.moves.length;
  const order = naturalOrder(gr.moves);
  const toGo = distanceToWin(gr);
  let positions = 0, right = 0;
  const wrong: RuleCheck['wrong'] = [];
  for (let s = 0; s < gr.count; s++) {
    if (toGo[s] <= 0) continue;
    positions++;
    const best: number[] = [];
    for (let m = 0; m < M; m++) { const t = gr.edges[s * M + m]; if (t >= 0 && toGo[t] === toGo[s] - 1) best.push(m); }
    // Day 65: a rule that cannot be evaluated at a position (an empty min with no :else) is wrong there, not a stop
    let v: number, why = '';
    try { v = valueOf(g, gr.vecs![s]!, '__rule'); } catch (e) { v = NaN; why = (e as Error).message; }
    const m = Number.isInteger(v) && v >= 0 && v < M ? order[v] : -1;
    if (m >= 0 && best.includes(m)) { right++; continue; }
    if (wrong.length < keep) wrong.push({ values: gr.vecs![s]!, chose: m >= 0 ? gr.moves[m] : why ? `(no value: ${why})` : `(no move: ${v})`, best: best.map((b) => gr.moves[b]) });
  }
  return { positions, right, order: order.map((m) => gr.moves[m]), wrong, names: g.names };
}
