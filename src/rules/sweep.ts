/**
 * `gfl rules sweep`: the same rules read at several sizes. A game declares the constants it needs
 * with (param ...); a sweep provides each combination of values, asks the designer's questions at
 * every size, and checks two things a single run cannot:
 *
 *  - the tool's own exact answers (from the moves' structure, structure.ts) against plain search,
 *    at every size small enough to search, so "exact for any size" is tested where it can be;
 *  - the agent's formulas (--expect reachable="m**(n-1)", or in GFL prefix) against the answers at
 *    each size, in exact whole numbers (formula.ts).
 *
 * Agents asked for this in day 3 and day 6 (copying a game to scratch-mod3.gfl to try a smaller
 * modulus; writing a second BFS in Python to sweep sizes). docs/rules.md, "Params and sweeps".
 */
import { askReachable, askSame, askShortest, explore, isWon, sameCounterexample, shortest, structureOf } from './ask';
import { parseRuleGame, type Provided } from './lang';
import { parseFormula } from './formula';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface SweepCheck { what: string; want: string; got: string; ok: boolean; /** The answer was not exact (search stopped), so the formula was only evaluated. */ unchecked?: boolean }
export interface SweepRow {
  params: Record<string, number>;
  reachable?: { value: string; proof: boolean; how: string };
  shortest?: { value: number | null; proof: boolean; how: string };
  laws?: { name: string; holds: boolean; proof: boolean; counterexample?: string }[];
  /** The exact answers checked against plain search, when the game is small enough. */
  cross: SweepCheck[];
  expect: SweepCheck[];
  error?: string;
}

/** "m=2..6", "m=2,3,5" or "m=2..4,9" into a name and its values. */
export function parseRange(text: string): [string, number[]] {
  const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.+)$/.exec(text.trim());
  if (!m) throw new Error(`Write a range as name=lo..hi or name=a,b,c, got '${text}'`);
  const values = m[2].split(',').flatMap((part) => {
    const r = /^(-?\d+)\.\.(-?\d+)$/.exec(part.trim());
    return r ? Array.from({ length: Math.max(0, Number(r[2]) - Number(r[1]) + 1) }, (_, k) => Number(r[1]) + k) : [Number(part)];
  });
  if (!values.length || values.some((v) => !Number.isFinite(v))) throw new Error(`Cannot read the values in '${text}'`);
  return [m[1], values];
}

function* combinations(ranges: [string, number[]][], at = 0, acc: Record<string, number> = {}): Generator<Record<string, number>> {
  if (at === ranges.length) { yield { ...acc }; return; }
  const [name, values] = ranges[at];
  for (const v of values) { acc[name] = v; yield* combinations(ranges, at + 1, acc); }
}

export interface SweepOptions {
  ask: Set<'reachable' | 'shortest' | 'laws'>;
  /** what=formula, e.g. reachable="(pow m (- n 1))" */
  expect: [string, string][];
  limit: number;
  /** Search no further than this to cross-check exact answers. */
  crossLimit: number;
  /** A folder to keep each size's answers in, so the same game, size and limits are not searched twice. */
  cache?: string;
}

/** Cached answers for one size: everything a row holds except the formula checks. */
function cacheFile(dir: string, source: string, params: Record<string, number>, o: SweepOptions, what: string): string {
  const key = createHash('sha1').update(JSON.stringify([source, params, [...o.ask].sort(), o.limit, o.crossLimit, what])).digest('hex').slice(0, 20);
  return join(dir, `${key}.json`);
}

export function sweep(source: string, ranges: [string, number[]][], o: SweepOptions, progress?: (line: string) => void): SweepRow[] {
  const rows: SweepRow[] = [];
  // Read every formula before any search, so a typo fails at once and not after minutes of searching (day 11).
  const formulas = o.expect.map(([what, text]) => [what, parseFormula(text)] as const);
  for (const params of combinations(ranges)) {
    const row: SweepRow = { params, cross: [], expect: [] };
    rows.push(row);
    const label = Object.entries(params).map(([k, v]) => `${k}=${v}`).join(' ');
    const file = o.cache ? cacheFile(o.cache, source, params, o, 'v1') : null;
    if (file && existsSync(file)) {
      // Day 11: GFL runs spent most of their time searching sizes they had already searched.
      Object.assign(row, JSON.parse(readFileSync(file, 'utf8')), { params, expect: [] });
      progress?.(`sweep: ${label} (saved answer)`);
      for (const [what, formula] of formulas) checkFormula(row, what, formula, params);
      continue;
    }
    progress?.(`sweep: ${label}`);
    
    try {
      const g = parseRuleGame(source, params as Provided);
      const st = structureOf(g);
      const exact = (st.labels.kind === 'labels' && !!st.labels.group) || st.shifts.kind === 'shifts';
      const small = exact ? explore(g, undefined, o.crossLimit) : null;
      const searchable = small && !small.truncated ? small : null;
      if (o.ask.has('reachable')) {
        const r = askReachable(g, o.limit);
        row.reachable = { value: `${r.value}${r.proof ? '' : '+'}`, proof: r.proof, how: r.how };
        if (searchable) row.cross.push({ what: 'reachable', want: String(searchable.states.length), got: String(r.value), ok: BigInt(searchable.states.length) === r.value });
      }
      if (o.ask.has('shortest') && g.lets.includes('won')) {
        const r = askShortest(g, o.limit);
        row.shortest = { value: r.value?.length ?? null, proof: r.proof, how: r.how };
        if (searchable && st.shifts.kind === 'shifts') {
          const b = shortest(g, isWon(g), o.crossLimit);
          row.cross.push({ what: 'shortest', want: String(b?.length ?? 'none'), got: String(r.value?.length ?? 'none'), ok: (b?.length ?? null) === (r.value?.length ?? null) });
        }
      }
      if (o.ask.has('laws') && g.laws.length) {
        const answers = askSame(g, g.laws.map((l) => [l.left, l.right]), o.limit);
        row.laws = answers.map((a, i) => {
          const law = g.laws[i];
          const c = a.value ? null : sameCounterexample(g, law.left, law.right, o.limit);
          return { name: law.name, holds: a.value, proof: a.proof, counterexample: c?.text };
        });
        if (searchable) {
          g.laws.forEach((law, i) => {
            const bySearch = !sameCounterexample(g, law.left, law.right, searchable.states.length);
            row.cross.push({ what: `law ${law.name}`, want: String(bySearch), got: String(answers[i].value), ok: bySearch === answers[i].value });
          });
        }
      }
      if (file) { mkdirSync(o.cache!, { recursive: true }); const { expect: _e, ...keep } = row; writeFileSync(file, JSON.stringify(keep)); }
      for (const [what, formula] of formulas) checkFormula(row, what, formula, params);
    } catch (e) {
      row.error = (e as Error).message;
    }
  }
  return rows;
}

function checkFormula(row: SweepRow, what: string, formula: (p: Record<string, number>) => bigint, params: Record<string, number>): void {
  const want = formula(params);
  const a = what === 'reachable' ? row.reachable : what === 'shortest' ? row.shortest : undefined;
  if (!a) throw new Error(`--expect ${what}=...: expect reachable or shortest, and ask for it`);
  const got = what === 'reachable' ? row.reachable!.value : String(row.shortest!.value ?? 'none');
  if (!a.proof) row.expect.push({ what, want: String(want), got, ok: true, unchecked: true });
  else row.expect.push({ what, want: String(want), got, ok: got === String(want) });
}

export function sweepTable(rows: SweepRow[]): string {
  const lines: string[] = [];
  for (const r of rows) {
    const p = Object.entries(r.params).map(([k, v]) => `${k}=${v}`).join(' ');
    if (r.error) { lines.push(`${p}  ERROR ${r.error}`); continue; }
    const parts: string[] = [];
    if (r.reachable) parts.push(`reachable ${r.reachable.value}${r.reachable.proof ? '' : ' (search stopped)'}`);
    if (r.shortest) parts.push(r.shortest.proof ? `shortest ${r.shortest.value ?? 'none (no win can be reached)'}` : r.shortest.value === null ? 'shortest unknown (search stopped)' : `shortest ${r.shortest.value}?`);
    if (r.laws) {
      const failed = r.laws.filter((l) => !l.holds);
      const unsure = r.laws.filter((l) => l.holds && !l.proof).length;
      parts.push(`laws ${r.laws.length - failed.length}/${r.laws.length} hold${unsure ? ` (${unsure} not proved)` : ''}`);
    }
    if (r.cross.length) {
      const bad = r.cross.filter((c) => !c.ok);
      parts.push(bad.length ? `TOOL DISAGREES WITH SEARCH on ${bad.map((c) => `${c.what} (search ${c.want}, tool ${c.got})`).join(', ')}` : 'exact answers match search');
    }
    for (const e of r.expect) parts.push(e.unchecked ? `${e.what}: formula gives ${e.want}, not checked (no exact answer at this size)` : `${e.what} = formula ${e.want}: ${e.ok ? 'yes' : `NO (got ${e.got})`}`);
    lines.push(`${p}  ${parts.join(' | ')}`);
    for (const l of r.laws ?? []) if (!l.holds) lines.push(`    law ${l.name} FAILS${l.counterexample ? `: ${l.counterexample}` : ''}`);
  }
  const all = rows.flatMap((r) => r.expect);
  const checked = all.filter((e) => !e.unchecked);
  if (all.length) lines.push(`formulas: ${checked.filter((e) => e.ok).length} of ${checked.length} checked sizes match${checked.length < all.length ? `; ${all.length - checked.length} not checked (no exact answer there)` : ''}`);
  return lines.join('\n');
}
