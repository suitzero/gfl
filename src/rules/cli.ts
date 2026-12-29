/** `gfl rules ...`: small rule games written by agents in GFL and in Python. See docs/rules.md. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { answers } from './games';
import { ALL_GAMES as GAMES, findGame as gameById } from './catalog';
import { cartRuleChars, checkGFL, checkPython, scoreAnswers, traceCart } from './judge';
import { applyMove, parseRuleGame, parseSequence, valueOf } from './lang';
import { askReach, askReachable, askSame, askShortest, structureOf, winningMoves } from './ask';
import { taskSheet } from './task';
import { reportRuns, reportTable } from './report';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** How many positions a search visits before it stops. */
const SEARCH_LIMIT = 300_000;

export const RULES_USAGE = `Usage:
  gfl rules list                          the games
  gfl rules task <game> --lang gfl|game|py   the task sheet an agent gets (gfl: a cart; game: a (game ...) form)
  gfl rules answers <game>                the reference answers
  gfl rules run <cart.gfl> --table <moves.json> --moves a,b,...   every state after each move
  gfl rules sim <game> <game.gfl> [--table <moves.json>]          grade a simulation ((game ...) form, or a cart with a table)
  gfl rules play <game.gfl> --moves a,b,...                     every state and let after each move
  gfl rules laws <game.gfl>                                     check every (law ...) from every reachable position
  gfl rules structure <game.gfl>                                 what the tool sees in the moves (labels, shifts)
  gfl rules ask <game.gfl> shortest [--guide <let>] | reachable | winning
  gfl rules ask <game.gfl> same "a b a" "b a b"                 do they end the same from every reachable position?
  gfl rules ask <game.gfl> same "a b a = b a b; a a = -"        several pairs at once, with a list of answers
  Answers say how they were found. When the moves only rearrange or only add fixed amounts,
  same, reachable, reach and (for added amounts) shortest are exact for any size;
  otherwise searches stop after 300000 positions (--limit N) and say so.
  --guide names a let that never overestimates the moves left, for shortest by guided search.
  gfl rules ask <game.gfl> reach "x=1 y=2" [--moves a,b]        can that position be reached (with only those moves)?
  gfl rules check <game> <dir>            grade game.gfl + moves.json, game.py and answers.json in <dir>
  gfl rules report <dir> [--out results.json]   grade every <game>-gfl and <game>-py folder in <dir>`;

export function rulesCommand(args: string[], log: (line: string) => void, cli: string): number {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { lang: { type: 'string' }, table: { type: 'string' }, moves: { type: 'string' }, out: { type: 'string' }, limit: { type: 'string' }, guide: { type: 'string' } } });
  const game = (id: string | undefined) => {
    const g = id ? gameById(id) : undefined;
    if (!g) throw new Error(`Unknown game '${id}'. Games: ${GAMES.map((x) => x.id).join(' ')}`);
    return g;
  };
  const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
  if (sub === 'list') {
    for (const g of GAMES) log(`${g.id.padEnd(8)} ${g.title} (${g.moves.length} moves, ${g.observe.length} observed)`);
    return 0;
  }
  if (sub === 'task') {
    log(taskSheet(game(positionals[0]), values.lang === 'py' ? 'py' : values.lang === 'game' ? 'game' : 'gfl', cli));
    return 0;
  }
  if (sub === 'answers') {
    log(JSON.stringify(answers(game(positionals[0]))));
    return 0;
  }
  if (sub === 'run') {
    if (!positionals[0] || !values.table) throw new Error(RULES_USAGE);
    const moves = values.moves ? values.moves.split(',').filter(Boolean) : [];
    const { names, rows } = traceCart(readFileSync(positionals[0], 'utf8'), json(values.table), moves);
    log(`move   ${names.join(' ')}`);
    rows.forEach((r, k) => log(`${(k ? moves[k - 1] : 'start').padEnd(6)} ${r.map((v) => +v.toFixed(6)).join(' ')}`));
    return 0;
  }
  if (sub === 'sim') {
    const g = game(positionals[0]);
    if (!positionals[1]) throw new Error(RULES_USAGE);
    const r = checkGFL(g, readFileSync(positionals[1], 'utf8'), values.table ? json(values.table) : null);
    log(r.error ? `ERROR ${r.error}` : `${r.ok ? 'PASS' : 'FAIL'} ${r.matched}/${r.steps} moves match${r.first ? `\nfirst mismatch ${r.first}` : ''}`);
    return r.ok ? 0 : 1;
  }
  if (sub === 'check') {
    const g = game(positionals[0]);
    const dir = positionals[1];
    if (!dir) throw new Error(RULES_USAGE);
    const out: Record<string, unknown> = { game: g.id };
    if (existsSync(join(dir, 'game.gfl'))) {
      const src = readFileSync(join(dir, 'game.gfl'), 'utf8');
      const table = existsSync(join(dir, 'moves.json')) ? json(join(dir, 'moves.json')) : null;
      const sim = checkGFL(g, src, table);
      let chars: number | null = null;
      try { chars = cartRuleChars(src); } catch { /* does not parse */ }
      out.gfl = { ...sim, ruleChars: chars };
    }
    if (existsSync(join(dir, 'game.py'))) {
      const src = readFileSync(join(dir, 'game.py'), 'utf8');
      out.py = { ...checkPython(g, join(dir, 'game.py')), ruleChars: src.length };
    }
    if (existsSync(join(dir, 'answers.json'))) out.answers = scoreAnswers(g, json(join(dir, 'answers.json')));
    log(JSON.stringify(out, null, 1));
    return 0;
  }
  if (sub === 'play') {
    if (!positionals[0]) throw new Error(RULES_USAGE);
    const rg = parseRuleGame(readFileSync(positionals[0], 'utf8'));
    const moves = values.moves ? parseSequence(rg, values.moves) : [];
    const cols = [...rg.names, ...rg.lets];
    log(`move   ${cols.join(' ')}`);
    let s = rg.start;
    const row = (label: string) => log(`${label.padEnd(6)} ${cols.map((c) => +valueOf(rg, s, c).toFixed(6)).join(' ')}`);
    row('start');
    for (const m of moves) { s = applyMove(rg, s, m); row(m); }
    return 0;
  }
  if (sub === 'laws') {
    if (!positionals[0]) throw new Error(RULES_USAGE);
    const rg = parseRuleGame(readFileSync(positionals[0], 'utf8'));
    const limit = values.limit ? Number(values.limit) : SEARCH_LIMIT;
    if (!rg.laws.length) { log('no (law ...) forms'); return 0; }
    const answers = askSame(rg, rg.laws.map((l) => [l.left, l.right]), limit);
    answers.forEach((r, i) => log(`${r.value ? (r.proof ? 'holds' : 'holds?') : 'FAILS'}  ${rg.laws[i].name}  (${r.how})`));
    log(JSON.stringify(Object.fromEntries(answers.map((r, i) => [rg.laws[i].name, r.value]))));
    return answers.some((r) => !r.value) ? 1 : 0;
  }
  if (sub === 'structure') {
    if (!positionals[0]) throw new Error(RULES_USAGE);
    const rg = parseRuleGame(readFileSync(positionals[0], 'utf8'));
    const st = structureOf(rg);
    if (st.labels.kind === 'labels') {
      const L = st.labels;
      log(`labels: moves only copy values and compare them with ${L.specials.length ? L.specials.join(' ') : 'nothing'}; ${L.labels.length} label(s), ${L.reps.length} pattern(s)${L.truncated ? ' (stopped)' : ''}`);
      log(L.group ? `  the rearrangements of the labels reachable at the start make a group of order ${L.group.order()}${L.group.allEven() ? ', all even' : ''}` : '  some pattern cannot get back to the start, so no group');
    } else log(`labels: no (${st.labels.why})`);
    if (st.shifts.kind === 'shifts') log(`shifts: every move adds fixed amounts to ${st.shifts.vars.length} name(s), modulo ${[...new Set(st.shifts.mods)].join(' or ')}`);
    else log(`shifts: no (${st.shifts.why})`);
    return 0;
  }
  if (sub === 'ask') {
    const [file, q, a, b] = positionals;
    if (!file || !q) throw new Error(RULES_USAGE);
    const rg = parseRuleGame(readFileSync(file, 'utf8'));
    const limit = values.limit ? Number(values.limit) : SEARCH_LIMIT;
    const note = (r: { how: string; proof: boolean }) => `(${r.how})`;
    if (q === 'shortest') {
      const r = askShortest(rg, limit, values.guide);
      log(r.value ? `${r.value.length}: ${r.value.moves.join(' ') || '(already won)'}  ${note(r)}` : `none  ${note(r)}`);
    } else if (q === 'reachable') {
      const r = askReachable(rg, limit);
      log(`${r.value}${r.proof ? '' : ' or more'}  ${note(r)}`);
    } else if (q === 'same') {
      // Several pairs at once: "a b a = b a b; a a = -".
      const pairs: [string[], string[]][] = b !== undefined ? [[parseSequence(rg, a), parseSequence(rg, b)]] : (a ?? '').split(';').filter((p) => p.trim()).map((p) => {
        const [l, r] = p.split('=');
        if (r === undefined) throw new Error(`Write each pair as "left = right", got "${p.trim()}"`);
        return [parseSequence(rg, l), parseSequence(rg, r)];
      });
      const results = askSame(rg, pairs, limit);
      results.forEach((r, i) => log(`${r.value}${r.value && !r.proof ? '?' : ''}  ${pairs[i][0].join(' ') || '-'} vs ${pairs[i][1].join(' ') || '-'}  ${note(r)}`));
      if (pairs.length > 1) log(JSON.stringify(results.map((r) => r.value)));
    } else if (q === 'reach') {
      if (!a) throw new Error(RULES_USAGE);
      const r = askReach(rg, a, values.moves ? values.moves.split(',') : undefined, limit);
      log(`${r.value === null ? 'unknown' : r.value}  ${note(r)}`);
    } else if (q === 'winning') {
      const w = winningMoves(rg);
      log(w.length ? w.join(' ') : 'none');
    } else throw new Error(RULES_USAGE);
    return 0;
  }
  if (sub === 'report') {
    if (!positionals[0]) throw new Error(RULES_USAGE);
    const rows = reportRuns(positionals[0]);
    log(reportTable(rows));
    if (values.out) {
      mkdirSync(dirname(values.out), { recursive: true });
      writeFileSync(values.out, `${JSON.stringify(rows, null, 1)}\n`);
      log(`Wrote ${values.out}`);
    }
    return 0;
  }
  log(RULES_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}
