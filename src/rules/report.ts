/** Grades a folder of agent runs (<game>-gfl and <game>-py) and prints the comparison table. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Game } from './games';
import { ALL_GAMES as GAMES } from './catalog';
import { checkGFL, checkPython, scoreAnswers } from './judge';
import { lengthOf, stripPython, type Length } from './measure';
import { readForms } from '../gfl/reader';
import { printForm } from '../game/cart';
import { minifyGFL } from '../inverse/charCount';

export interface RunRow {
  game: string;
  lang: 'gfl' | 'py';
  simOk: boolean;
  matched: number;
  steps: number;
  answersRight: number;
  asked: number;
  /** The rules: the GFL forms that are not the picture, or game.py. */
  rules: Length | null;
  /** Python only: the code written to answer the questions (solve.py). */
  solver: Length | null;
}

/** GFL text of everything but the picture: (state) (step) for carts; for games, the whole (game ...) form. */
export function gflRuleText(source: string): string {
  const keep = new Set(['state', 'step', 'game']);
  const forms = readForms(source).filter((f) => f.kind === 'list' && f.items[0]?.kind === 'symbol' && keep.has(f.items[0].value));
  return minifyGFL(forms.map(printForm).join('\n'));
}

export function gradeRun(g: Game, dir: string, lang: 'gfl' | 'py', simulate: (g: Game, dir: string) => { ok: boolean; matched: number; steps: number } ): RunRow {
  const sim = simulate(g, dir);
  const ans = existsSync(join(dir, 'answers.json')) ? scoreAnswers(g, JSON.parse(readFileSync(join(dir, 'answers.json'), 'utf8'))) : { right: 0, asked: 0 };
  let rules: Length | null = null, solver: Length | null = null;
  if (lang === 'gfl' && existsSync(join(dir, 'game.gfl'))) rules = lengthOf(gflRuleText(readFileSync(join(dir, 'game.gfl'), 'utf8')));
  if (lang === 'py' && existsSync(join(dir, 'game.py'))) rules = lengthOf(stripPython(readFileSync(join(dir, 'game.py'), 'utf8')));
  // Everything else the Python agent wrote to answer the questions: solve.py and any helpers.
  const helpers = lang === 'py' ? readdirSync(dir).filter((f) => f.endsWith('.py') && f !== 'game.py').sort() : [];
  if (helpers.length) solver = lengthOf(helpers.map((f) => stripPython(readFileSync(join(dir, f), 'utf8'))).join('\n'));
  return { game: g.id, lang, simOk: sim.ok, matched: sim.matched, steps: sim.steps, answersRight: ans.right, asked: ans.asked, rules, solver };
}

export const cartSim = (g: Game, dir: string) => {
  const src = join(dir, 'game.gfl');
  if (!existsSync(src)) return { ok: false, matched: 0, steps: 0 };
  const table = existsSync(join(dir, 'moves.json')) ? JSON.parse(readFileSync(join(dir, 'moves.json'), 'utf8')) : null;
  return checkGFL(g, readFileSync(src, 'utf8'), table);
};
export const pySim = (g: Game, dir: string) => (existsSync(join(dir, 'game.py')) ? checkPython(g, join(dir, 'game.py')) : { ok: false, matched: 0, steps: 0 });

export function reportRuns(root: string, gflSim = cartSim): RunRow[] {
  const rows: RunRow[] = [];
  for (const g of GAMES) {
    if (existsSync(join(root, `${g.id}-gfl`))) rows.push(gradeRun(g, join(root, `${g.id}-gfl`), 'gfl', gflSim));
    if (existsSync(join(root, `${g.id}-py`))) rows.push(gradeRun(g, join(root, `${g.id}-py`), 'py', pySim));
  }
  return rows;
}

export function reportTable(rows: RunRow[]): string {
  const lines = ['| game | GFL rules (tokens) | Python game.py (tokens) | Python question code (tokens) | GFL sim / answers | Python sim / answers |', '|---|---|---|---|---|---|'];
  for (const g of GAMES) {
    const a = rows.find((r) => r.game === g.id && r.lang === 'gfl');
    const b = rows.find((r) => r.game === g.id && r.lang === 'py');
    if (!a && !b) continue;
    const cell = (r?: RunRow) => (r ? `${r.simOk ? 'pass' : `${r.matched}/${r.steps}`} / ${r.answersRight}/${r.asked}` : '-');
    lines.push(`| ${g.id} | ${a?.rules?.tokens ?? '-'} | ${b?.rules?.tokens ?? '-'} | ${b?.solver?.tokens ?? '-'} | ${cell(a)} | ${cell(b)} |`);
  }
  const sum = (lang: 'gfl' | 'py', k: 'rules' | 'solver') => rows.filter((r) => r.lang === lang).reduce((s, r) => s + (r[k]?.tokens ?? 0), 0);
  lines.push(`| total | ${sum('gfl', 'rules')} | ${sum('py', 'rules')} | ${sum('py', 'solver')} | | |`);
  return lines.join('\n');
}
