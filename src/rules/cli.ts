/** `gfl rules ...`: small rule games written by agents in GFL and in Python. See docs/rules.md. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { answers, GAMES, gameById } from './games';
import { cartRuleChars, checkCart, checkPython, scoreAnswers, traceCart } from './judge';
import { taskSheet } from './task';
import { reportRuns, reportTable } from './report';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const RULES_USAGE = `Usage:
  gfl rules list                          the games
  gfl rules task <game> --lang gfl|py     the task sheet an agent gets
  gfl rules answers <game>                the reference answers
  gfl rules run <cart.gfl> --table <moves.json> --moves a,b,...   every state after each move
  gfl rules sim <game> <cart.gfl> --table <moves.json>            grade a cart's simulation
  gfl rules check <game> <dir>            grade game.gfl + moves.json, game.py and answers.json in <dir>
  gfl rules report <dir> [--out results.json]   grade every <game>-gfl and <game>-py folder in <dir>`;

export function rulesCommand(args: string[], log: (line: string) => void, cli: string): number {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { lang: { type: 'string' }, table: { type: 'string' }, moves: { type: 'string' }, out: { type: 'string' } } });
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
    log(taskSheet(game(positionals[0]), values.lang === 'py' ? 'py' : 'gfl', cli));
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
    if (!positionals[1] || !values.table) throw new Error(RULES_USAGE);
    const r = checkCart(g, readFileSync(positionals[1], 'utf8'), json(values.table));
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
      const table = existsSync(join(dir, 'moves.json')) ? json(join(dir, 'moves.json')) : {};
      const sim = checkCart(g, src, table);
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
