/**
 * Are the param games the same games as the agents' day 3/4 files at the agents' size? Compares
 * the moves only (the start and the target are per-size data a param cannot scale): both games
 * start from the agent's start position, and every reachable position must agree after every
 * move, up to a search limit. Also prints rule lengths in tokens.
 * Run: npx tsx bench/rules-2026-12-30/params-compare.ts
 */
import { readFileSync } from 'node:fs';
import { applyMove, parseRuleGame, type Provided } from '../../src/rules/lang';
import { gflRuleText } from '../../src/rules/report';
import { lengthOf } from '../../src/rules/measure';

const B = 'bench/rules-2026-12-29', P = 'bench/rules-2026-12-30/params';
const cases: [string, string, Provided, (n: string) => string][] = [
  ['ring', `${B}/day4/ring8-gfl/game.gfl`, {}, (n) => n],
  ['cups', `${B}/day4/cups12-gfl/game.gfl`, {}, (n) => n],
  ['topspin', `${B}/day4/topspin-gfl/game.gfl`, {}, (n) => n],
  ['lights', `${B}/day4/lights9-gfl/game.gfl`, {}, (n) => n.replace(/^c/, 'x')],
  ['lights', `${B}/day4/lights3-gfl/game.gfl`, { n: 6, c: 3 }, (n) => n.replace(/^c/, 'x')],
  ['hanoi', `${B}/day4/hanoi12-gfl/game.gfl`, {}, (n) => n],
  ['slide', `${B}/day4/slide15-gfl/game.gfl`, {}, (n) => n],
];
const tokens = (f: string) => lengthOf(gflRuleText(readFileSync(f, 'utf8'))).tokens;
for (const [p, orig, provided, rename] of cases) {
  const a = parseRuleGame(readFileSync(orig, 'utf8'));
  const b = parseRuleGame(readFileSync(`${P}/${p}.gfl`, 'utf8'), provided);
  const idx = a.names.map((n) => b.names.indexOf(rename(n)));
  if (idx.some((k) => k < 0) || b.names.length !== a.names.length) { console.log(p, orig, 'names differ'); continue; }
  const toB = (s: number[]) => { const t = new Array(s.length); s.forEach((v, k) => (t[idx[k]] = v)); return t; };
  const moves = a.moves.map((m) => m.name).filter((m) => b.moves.some((x) => x.name === m));
  let seen = new Set<string>(), queue: number[][] = [a.start], diff: string | null = null, limit = 200_000;
  seen.add(a.start.join());
  for (let i = 0; i < queue.length && !diff && queue.length < limit; i++) {
    for (const m of moves) {
      const sa = applyMove(a, queue[i], m), sb = applyMove(b, toB(queue[i]), m);
      if (toB(sa).join() !== sb.join()) { diff = `${m} at ${queue[i].join(',')}`; break; }
      if (!seen.has(sa.join())) { seen.add(sa.join()); queue.push(sa); }
    }
  }
  console.log(`${orig.split('/').slice(-2, -1)[0]} -> ${p}.gfl ${JSON.stringify(provided)}: moves ${moves.length}/${a.moves.length}, ${diff ? `DIFFER: ${diff}` : `agree on ${queue.length} positions${queue.length >= limit ? ' (stopped)' : ' (all)'}`}; tokens ${tokens(orig)} -> ${tokens(`${P}/${p}.gfl`)}`);
}
const scratch = ['game.gfl', 'scratch-mod3.gfl', 'scratch-mod4.gfl'].map((f) => tokens(`${B}/day3/ring8-gfl/${f}`));
console.log(`day 3 ring8 agent: game + two size copies = ${scratch.join(' + ')} = ${scratch.reduce((x, y) => x + y)} tokens; ring.gfl = ${tokens(`${P}/ring.gfl`)} tokens for every size`);
