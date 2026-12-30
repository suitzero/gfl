/**
 * How short are counterexamples? Every single-token mutant of the agents' correct (game ...) rules
 * (day 2 small games, day 5 hidden games), graded against the reference three ways:
 *   old:     the first wrong observation in the first run that goes wrong (what `sim`/`fit` printed)
 *   prefix:  the shortest failing prefix over all runs (what they print now)
 *   search:  the fewest moves from the start that tell the mutant from the game (distinguish)
 * Run: npx tsx bench/rules-2026-12-30/mutants.ts > bench/rules-2026-12-30/mutants.json
 */
import { readFileSync, existsSync } from 'node:fs';
import { findGame } from '../../src/rules/catalog';
import { checkRuleGame, distinguish, moveRuns } from '../../src/rules/judge';
import { parseRuleGame, valueOf, applyMove } from '../../src/rules/lang';

const DIRS = [
  ...['shell', 'lights', 'hanoi', 'slide', 'nim', 'vend', 'robot', 'dial'].map((g) => [g, `bench/rules-2026-12-29/day2/${g}-gfl/game.gfl`]),
  ...['a', 'b', 'c', 'd', 'e', 'f'].map((x) => [`h-${x}`, `bench/rules-2026-12-29/day5/round1/h-${x}-gfl/game.gfl`]),
  ...['g', 'h', 'i', 'j', 'k', 'l'].map((x) => [`h-${x}`, `bench/rules-2026-12-29/day5/round2/h-${x}-gfl/game.gfl`]),
];

/** Every source with one number nudged by one, or one comparison or sign flipped. Comments are left alone. */
function* mutants(src: string): Generator<[string, string]> {
  const re = /(?<![A-Za-z0-9_<])(\d+)(?![A-Za-z0-9_>])|(<=|>=|<|>|\+|-)(?=\s)/g;
  const code = src.replace(/;[^\n]*/g, (c) => ' '.repeat(c.length));
  for (const m of code.matchAll(re)) {
    const at = m.index!, tok = m[0];
    const subs = m[1] ? [String(Number(tok) + 1), String(Math.max(0, Number(tok) - 1))] : { '<': ['<='], '<=': ['<'], '>': ['>='], '>=': ['>'], '+': ['-'], '-': ['+'] }[tok]!;
    for (const s of subs) if (s !== tok) yield [`${tok}->${s} at ${at}`, src.slice(0, at) + s + src.slice(at + tok.length)];
  }
}

/** The old report: first run that goes wrong, first wrong move in it. */
function oldFirst(g: ReturnType<typeof findGame> & object, src: string, runs: string[][]): number | null {
  const rg = parseRuleGame(src);
  const want = g.observeOnly ? [...g.observe] : [...g.observe, 'won'];
  for (const run of runs) {
    let s = rg.start, ref = g.start;
    for (let k = 0; k < run.length; k++) {
      s = applyMove(rg, s, run[k]); ref = g.apply(ref, run[k]);
      const exp = g.observeOnly ? g.look(ref) : [...g.look(ref), g.won(ref) ? 1 : 0];
      if (!want.every((n, j) => Math.abs(valueOf(rg, s, n) - exp[j]) < 1e-9)) return k + 1;
    }
  }
  return null;
}

const rows: unknown[] = [];
for (const [id, file] of DIRS) {
  if (!existsSync(file)) continue;
  const g = findGame(id)!;
  const src = readFileSync(file, 'utf8');
  const runs = moveRuns(g);
  if (!checkRuleGame(g, src, runs).ok) { rows.push({ id, skipped: 'original fails' }); continue; }
  for (const [what, m] of mutants(src)) {
    let r;
    try { r = checkRuleGame(g, m, runs); } catch { continue; }
    if (r.error) continue;
    let d;
    try { d = distinguish(g, parseRuleGame(m), 200_000); } catch { continue; }
    const search = d.moves ? d.moves.length : null;
    if (r.ok && search === null) continue; // the same game, or too big to tell
    const prefix = r.first ? Number(/\((\d+) move/.exec(r.first)![1]) : null;
    rows.push({ id, what, old: r.ok ? null : oldFirst(g, m, runs), prefix, search, runsFailed: r.runsFailed, runs: r.runs });
  }
}
console.log(JSON.stringify(rows));
