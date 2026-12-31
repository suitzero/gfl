/** Grades a folder of agent runs (<game>-gfl and <game>-py) and prints the comparison table. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Game } from './games';
import { ALL_GAMES as GAMES } from './catalog';
import { checkGFL, checkPython, scoreAnswers } from './judge';
import { lengthOf, stripPython, type Length } from './measure';
import { readForms, type SExpr } from '../gfl/reader';
import { printForm } from '../game/cart';
import { minifyGFL } from '../inverse/charCount';
import { answers } from './games';
import { parseRuleGame } from './lang';
import { askReach, askReachable, askSame, askShortest } from './ask';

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
  /** GFL (game ...) forms only: what `gfl rules ask` answers from the agent's rules alone, right and proved. */
  tool?: ToolScore;
}

export interface ToolScore { right: number; proved: number; asked: number; marks: Record<string, string> }

/**
 * Asks the tool every designer question about an agent's (game ...) form and checks it against the reference:
 * how many it gets right, and how many of those it proves (rather than leaving after a stopped search).
 */
export function toolScore(g: Game, source: string, limit = 300_000): ToolScore {
  const rg = parseRuleGame(source);
  const ref = answers(g);
  const marks: Record<string, string> = {};
  let right = 0, proved = 0, asked = 0;
  const mark = (k: string, ok: boolean, proof: boolean) => { asked++; if (ok) right++; if (ok && proof) proved++; marks[k] = ok ? (proof ? 'proved' : 'right, not proved') : 'not answered or wrong'; };
  const sh = askShortest(rg, limit);
  mark('shortest', sh.value?.length === ref.shortest, sh.proof);
  const re = askReachable(rg, limit);
  mark('reachable', re.proof && re.value === BigInt(ref.reachable), re.proof);
  askSame(rg, g.pairs, limit).forEach((r, i) => mark(`same${i + 1}`, r.value === ref.same[i], r.proof));
  const spec = g.observe.map((n, k) => `${n}=${g.reach.target[k]}`).join(' ');
  const cr = askReach(rg, spec, g.reach.moves, limit);
  mark('canReach', cr.value === ref.canReach, cr.proof);
  return { right, proved, asked, marks };
}

/** GFL text of everything but the picture: (state) (step) for carts; for games, the whole (game ...) form. */
/** The rule text cut into its parts, as `rules tokens` shows them: each form inside (game ...), minified. */
export function ruleParts(source: string): string[] {
  const keep = new Set(['state', 'step', 'game']);
  const forms = readForms(source).filter((f) => f.kind === 'list' && f.items[0]?.kind === 'symbol' && keep.has(f.items[0].value));
  return forms.flatMap((f) => (f.kind === 'list' && f.items[0]?.kind === 'symbol' && f.items[0].value === 'game' ? f.items.slice(2) : [f]).map((x) => minifyGFL(printForm(x))));
}

export function gflRuleText(source: string): string {
  const keep = new Set(['state', 'step', 'game']);
  const forms = readForms(source).filter((f) => f.kind === 'list' && f.items[0]?.kind === 'symbol' && keep.has(f.items[0].value));
  return minifyGFL(forms.map(printForm).join('\n'));
}

/**
 * Day 50: the rules as a design's token cap counts them, with every state's start value written as 0.
 * Six of nine designers wrote that a start list cost a token or two per cell, so they picked the start
 * position to save tokens ((- 9 k), a full reversal) rather than for good play. The start is where a game
 * begins, not one of its rules.
 */
/** Day 57: the tokens of one expression, with layout removed as the cap counts it (to compare two spellings). */
export function exprText(text: string): string {
  return minifyGFL(readForms(text).map(printForm).join(' '));
}

export function gflDesignText(source: string): string {
  const blank = (f: SExpr): SExpr => {
    if (f.kind !== 'list' || f.items[0]?.kind !== 'symbol') return f;
    if (f.items[0].value === 'game') return { ...f, items: f.items.map(blank) };
    if (f.items[0].value !== 'state') return f;
    const items = [...f.items];
    for (let i = 1; i + 1 < items.length && items[i].kind !== 'keyword'; i += 2) items[i + 1] = { ...items[i + 1], kind: 'number', value: 0 } as SExpr;
    return { ...f, items };
  };
  return gflRuleText(readForms(source).map((f) => printForm(blank(f))).join('\n'));
}

function gradeRun(g: Game, dir: string, lang: 'gfl' | 'py', simulate: (g: Game, dir: string) => { ok: boolean; matched: number; steps: number } ): RunRow {
  const sim = simulate(g, dir);
  const ans = existsSync(join(dir, 'answers.json')) ? scoreAnswers(g, JSON.parse(readFileSync(join(dir, 'answers.json'), 'utf8'))) : { right: 0, asked: 0 };
  let rules: Length | null = null, solver: Length | null = null;
  if (lang === 'gfl' && existsSync(join(dir, 'game.gfl'))) rules = lengthOf(gflRuleText(readFileSync(join(dir, 'game.gfl'), 'utf8')));
  if (lang === 'py' && existsSync(join(dir, 'game.py'))) rules = lengthOf(stripPython(readFileSync(join(dir, 'game.py'), 'utf8')));
  // Everything else the Python agent wrote to answer the questions: solve.py and any helpers.
  const helpers = lang === 'py' ? readdirSync(dir).filter((f) => f.endsWith('.py') && f !== 'game.py').sort() : [];
  if (helpers.length) solver = lengthOf(helpers.map((f) => stripPython(readFileSync(join(dir, f), 'utf8'))).join('\n'));
  let tool: ToolScore | undefined;
  if (lang === 'gfl' && existsSync(join(dir, 'game.gfl'))) {
    const src = readFileSync(join(dir, 'game.gfl'), 'utf8');
    if (!g.observeOnly && /\(\s*game\b/.test(src)) try { tool = toolScore(g, src); } catch { /* does not parse */ }
  }
  return { game: g.id, lang, simOk: sim.ok, matched: sim.matched, steps: sim.steps, answersRight: ans.right, asked: ans.asked, rules, solver, tool };
}

const cartSim = (g: Game, dir: string) => {
  const src = join(dir, 'game.gfl');
  if (!existsSync(src)) return { ok: false, matched: 0, steps: 0 };
  const table = existsSync(join(dir, 'moves.json')) ? JSON.parse(readFileSync(join(dir, 'moves.json'), 'utf8')) : null;
  return checkGFL(g, readFileSync(src, 'utf8'), table);
};
const pySim = (g: Game, dir: string) => (existsSync(join(dir, 'game.py')) ? checkPython(g, join(dir, 'game.py')) : { ok: false, matched: 0, steps: 0 });

export function reportRuns(root: string, gflSim = cartSim): RunRow[] {
  const rows: RunRow[] = [];
  for (const g of GAMES) {
    if (existsSync(join(root, `${g.id}-gfl`))) rows.push(gradeRun(g, join(root, `${g.id}-gfl`), 'gfl', gflSim));
    if (existsSync(join(root, `${g.id}-py`))) rows.push(gradeRun(g, join(root, `${g.id}-py`), 'py', pySim));
  }
  return rows;
}

export function reportTable(rows: RunRow[]): string {
  const lines = ['| game | GFL rules (tokens) | Python game.py (tokens) | Python question code (tokens) | GFL sim / answers | Python sim / answers | tool on GFL rules: right / proved |', '|---|---|---|---|---|---|---|'];
  for (const g of GAMES) {
    const a = rows.find((r) => r.game === g.id && r.lang === 'gfl');
    const b = rows.find((r) => r.game === g.id && r.lang === 'py');
    if (!a && !b) continue;
    const cell = (r?: RunRow) => (r ? `${r.simOk ? 'pass' : `${r.matched}/${r.steps}`} / ${r.answersRight}/${r.asked}` : '-');
    const tool = a?.tool ? `${a.tool.right}/${a.tool.asked} / ${a.tool.proved}/${a.tool.asked}` : '-';
    lines.push(`| ${g.id} | ${a?.rules?.tokens ?? '-'} | ${b?.rules?.tokens ?? '-'} | ${b?.solver?.tokens ?? '-'} | ${cell(a)} | ${cell(b)} | ${tool} |`);
  }
  const sum = (lang: 'gfl' | 'py', k: 'rules' | 'solver') => rows.filter((r) => r.lang === lang).reduce((s, r) => s + (r[k]?.tokens ?? 0), 0);
  const tsum = (k: 'right' | 'proved' | 'asked') => rows.reduce((x, r) => x + (r.tool?.[k] ?? 0), 0);
  lines.push(`| total | ${sum('gfl', 'rules')} | ${sum('py', 'rules')} | ${sum('py', 'solver')} | | | ${tsum('asked') ? `${tsum('right')}/${tsum('asked')} / ${tsum('proved')}/${tsum('asked')}` : ''} |`);
  return lines.join('\n');
}
