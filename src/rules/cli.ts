/** `gfl rules ...`: small rule games written by agents in GFL and in Python. See docs/rules.md. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { answers } from './games';
import { ALL_GAMES as GAMES, findGame as gameById } from './catalog';
import { cartRuleChars, checkGFL, checkPython, scoreAnswers, traceCart } from './judge';
import { applyMove, parseRuleGame, valueOf } from './lang';
import { checkLaws, explore, isWon, positionTest, same, shortest, winningMoves } from './ask';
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
  gfl rules ask <game.gfl> shortest | reachable | winning
  gfl rules ask <game.gfl> same "a b a" "b a b"                 do they end the same from every reachable position?
  gfl rules ask <game.gfl> same "a b a = b a b; a a = -"        several pairs at once, with a list of answers
  (searches stop after 300000 positions; --limit N changes that)
  gfl rules ask <game.gfl> reach "x=1 y=2" [--moves a,b]        can that position be reached (with only those moves)?
  gfl rules check <game> <dir>            grade game.gfl + moves.json, game.py and answers.json in <dir>
  gfl rules report <dir> [--out results.json]   grade every <game>-gfl and <game>-py folder in <dir>`;

export function rulesCommand(args: string[], log: (line: string) => void, cli: string): number {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { lang: { type: 'string' }, table: { type: 'string' }, moves: { type: 'string' }, out: { type: 'string' }, limit: { type: 'string' } } });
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
    const moves = values.moves ? values.moves.split(',').filter(Boolean) : [];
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
    const ex = explore(rg, undefined, values.limit ? Number(values.limit) : SEARCH_LIMIT);
    if (ex.truncated) log(`(search stopped: only the first ${ex.states.length} reachable positions were checked, so "holds" is not a proof)`);
    let bad = 0;
    for (const r of checkLaws(rg, ex.states)) {
      if (r.holds) log(`holds  ${r.name}  (${r.checked} positions)`);
      else {
        bad++;
        const show = (x: number[]) => rg.names.map((n, k) => `${n}=${x[k]}`).join(' ');
        log(`FAILS  ${r.name}  from ${show(r.counter!.from)}: left gives ${show(r.counter!.left)}, right gives ${show(r.counter!.right)}`);
      }
    }
    if (!rg.laws.length) log('no (law ...) forms');
    else log(JSON.stringify(Object.fromEntries(checkLaws(rg, ex.states).map((r) => [r.name, r.holds]))));
    return bad ? 1 : 0;
  }
  if (sub === 'ask') {
    const [file, q, a, b] = positionals;
    if (!file || !q) throw new Error(RULES_USAGE);
    const rg = parseRuleGame(readFileSync(file, 'utf8'));
    const limit = values.limit ? Number(values.limit) : SEARCH_LIMIT;
    if (q === 'shortest') {
      const r = shortest(rg, isWon(rg), limit);
      log(r ? `${r.length}: ${r.moves.join(' ') || '(already won)'}` : `no won position found within ${limit} positions`);
    } else if (q === 'reachable') {
      const ex = explore(rg, undefined, limit);
      log(`${ex.states.length}${ex.truncated ? ` or more (stopped after ${limit} positions)` : ''}`);
    } else if (q === 'same') {
      const words = (t?: string) => (t ?? '').split(/[\s,]+/).filter((w) => w && w !== '-');
      // Several pairs at once: "a b a = b a b; a a = -".
      const pairs: [string[], string[]][] = b !== undefined ? [[words(a), words(b)]] : (a ?? '').split(';').filter((p) => p.trim()).map((p) => {
        const [l, r] = p.split('=');
        if (r === undefined) throw new Error(`Write each pair as "left = right", got "${p.trim()}"`);
        return [words(l), words(r)];
      });
      const ex = explore(rg, undefined, limit);
      const show = (x: number[]) => rg.names.map((n, k) => `${n}=${x[k]}`).join(' ');
      const results = pairs.map(([l, r]) => same(rg, l, r, ex.states));
      results.forEach((r, i) => log(r.same ? `true (${r.checked} positions${ex.truncated ? ', search stopped early: not a proof' : ''})` : `false: ${pairs[i][0].join(' ') || '-'} vs ${pairs[i][1].join(' ') || '-'}: from ${show(r.counter!.from)} the left gives ${show(r.counter!.left)}, the right ${show(r.counter!.right)}`));
      if (pairs.length > 1) log(JSON.stringify(results.map((r) => r.same)));
    } else if (q === 'reach') {
      if (!a) throw new Error(RULES_USAGE);
      const test = positionTest(rg, a);
      const ex = explore(rg, values.moves ? values.moves.split(',') : undefined, limit);
      log(ex.states.some(test) ? 'true' : ex.truncated ? `not found in the first ${limit} positions (stopped; not a proof)` : 'false');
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
