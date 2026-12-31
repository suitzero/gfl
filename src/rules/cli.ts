/** `gfl rules ...`: small rule games written by agents in GFL and in Python. See docs/rules.md. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { answers, type Game } from './games';
import { ALL_GAMES as GAMES, findGame as gameById } from './catalog';
import { checkGFL, checkPython, gradeGFL, scoreAnswers, traceCart, type SimResult } from './judge';
import { applyMove, parseRuleGame, parseSequence, valueOf, type Provided } from './lang';
import { parseRange, sweep, sweepTable, type SweepRow } from './sweep';
import { guess, type Point } from './guess';
import { parseFormula } from './formula';

function* combos(ranges: [string, number[]][], at = 0, acc: Record<string, number> = {}): Generator<Record<string, number>> {
  if (at === ranges.length) { yield { ...acc }; return; }
  for (const v of ranges[at][1]) yield* combos(ranges, at + 1, { ...acc, [ranges[at][0]]: v });
}
import { askReach, askReachable, askSame, askShortest, structureOf, winningMoves } from './ask';
import { DESIGN_THEMES, designSheet, hiddenSheet, taskSheet } from './task';
import { DEPTH_LIMIT, PLAYOUTS, depthOf, depthScore, depthSettings, whyNot, type DesignRules, type Depth, splitLines } from './depth';
import { availableParallelism } from 'node:os';
import { DFS_ORDERS } from './cheap';
import { learnSettings, learntDepth } from './learn';
import { playTrace, PROBE_BUDGET, traces, TRAIN, type Trace } from './hidden';
import { appendFileSync } from 'node:fs';

/** The training traces plus the probes in ./probes.log, as move lists. */
function trainingRuns(g: Game): string[][] {
  const probes: Trace[] = existsSync('probes.log') ? readFileSync('probes.log', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  return [...traces(g, TRAIN.runs, TRAIN.length, TRAIN.seed), ...probes].map((t) => t.moves);
}
import { checkRule } from './rulecheck';
import { exprText, gflRuleText, gflDesignText, reportRuns, reportTable, ruleParts } from './report';
import { expandMoves, gaps, shortMoves } from './gaps';
import { lengthOf, stripPython } from './measure';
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
  gfl rules ask <game.gfl> reach "(= [p<k> :for k 1 12] [...])"  the position as an expression, as in a let
  gfl rules check <game> <dir>            grade game.gfl + moves.json, game.py and answers.json in <dir>
  A mismatch is shown as the shortest failing prefix of any run; for (game ...) rules, also the
  fewest moves from the start after which they and the game can be told apart.
  gfl rules sweep <game.gfl> m=2..6 [n=3,4] [--ask reachable,shortest,laws] [--expect reachable="m**(n-1)"]
                                          the same rules at every size: answers, laws, the tool's exact answers
                                          checked against search, and your formulas checked
  sweep and guess keep each size's answers in .gfl-cache next to the game, so a size is searched once (--no-cache to search again)
  --set m=3 (any command that reads a game.gfl): a value for the game's (param m ...)
  gfl rules traces <h-game> | probe <h-game> --moves a,b | fit <h-game> <file>   hidden games (day 5)
  gfl rules gaps <game> <game.gfl>        hidden games: pairs of your rules no trace or probe has tried, and a probe for them
  gfl rules design --theme two|three|grid|row|wrap|free --lang game|py   day 6 task sheet
  gfl rules depth <game.gfl|game.py> [--round 1..9, default 9] [--brief] [--far N] [--no-learn] [--seeds N] [--split N] [--rule-depth N] [--wrong N]
  gfl rules depth <a.gfl> <b.gfl> ... [--workers N] [--round 9] [--seeds N]  measure many games at once on worker threads, one line each
                                          positions, fewest moves to win, random play, cheap players, tokens, score;
                                          --brief prints one line, --far N the N positions farthest from the start, --no-learn skips the learners (faster, for scanning variants), --seeds N repeats the skill ladder over N splits (default 5; the score is the middle one), --split N shows split N's ladder, rule and mistakes in full (default 1), --rule-depth N prints N levels of each learnt rule
  gfl rules designreport <dir> [--out f] [--round 1]  score every <name>-gfl and <name>-py design
  gfl rules guess <game.gfl> n=2..12 [m=2..6] [--what reachable|shortest] [--at n=40,m=7 ...]
                                          suggest a formula from the counts at every size: the shortest closed form
                                          (cases by remainder if needed) and a recurrence for one param, each fitted
                                          on the smaller sizes and checked on the largest; --at predicts other sizes.
                                          --from sweep.json reads a saved sweep (--out) instead of running one
  gfl rules eval "<formula>" n=40,45,60 [m=3]   a formula's exact value at each size (Python style or GFL prefix)
  gfl rules rule <game.gfl> --move "<expr>" [--let "(let n e)" ...]   does a rule (its value a move number, from 0 in name order) play perfectly?
  gfl rules tokens <game.gfl|game.py> [--expr "(...)"]   the rules' length in tokens, form by form (line by line for Python); --expr prices one expression
  gfl rules report <dir> [--out results.json]   grade every <game>-gfl and <game>-py folder in <dir>`;

export function rulesCommand(args: string[], log: (line: string) => void, cli: string): number | Promise<number> {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { lang: { type: 'string' }, table: { type: 'string' }, moves: { type: 'string' }, out: { type: 'string' }, limit: { type: 'string' }, guide: { type: 'string' }, set: { type: 'string', multiple: true }, ask: { type: 'string' }, expect: { type: 'string', multiple: true }, steps: { type: 'boolean' }, gaps: { type: 'boolean' }, theme: { type: 'string' }, round: { type: 'string' }, solution: { type: 'boolean' }, what: { type: 'string' }, at: { type: 'string', multiple: true }, from: { type: 'string' }, brief: { type: 'boolean' }, far: { type: 'string' }, 'no-cache': { type: 'boolean' }, 'no-learn': { type: 'boolean' }, seeds: { type: 'string' }, 'rule-depth': { type: 'string' }, workers: { type: 'string' }, wrong: { type: 'string' }, split: { type: 'string' }, expr: { type: 'string', multiple: true }, move: { type: 'string' }, let: { type: 'string', multiple: true } } });
  const game = (id: string | undefined) => {
    const g = id ? gameById(id) : undefined;
    if (!g) throw new Error(`Unknown game '${id}'. Games: ${GAMES.map((x) => x.id).join(' ')}`);
    return g;
  };
  const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
  // --set m=3 --set n=4, or --set m=3,n=4: values for the game's (param ...) forms.
  const provided: Provided = Object.fromEntries((values.set ?? []).flatMap((x) => x.split(',')).filter(Boolean).map((kv) => {
    const [k, v] = kv.split('=');
    if (v === undefined || !Number.isFinite(Number(v))) throw new Error(`--set takes name=number, got '${kv}'`);
    return [k.trim(), Number(v)];
  }));
  const load = (file: string) => parseRuleGame(readFileSync(file, 'utf8'), provided);
  const mismatch = (r: SimResult) => `${r.first ? `\nshortest failing prefix ${r.first}${r.runsFailed ? ` (${r.runsFailed} of ${r.runs} runs go wrong)` : ''}` : ''}${r.shortest ? `\nfewest moves that tell your rules from the game: ${r.shortest}` : ''}${r.agreed ? `\n${r.agreed.all ? `the same game: every one of the ${r.agreed.pairs} pairs of positions agrees (proved)` : `no difference in the first ${r.agreed.pairs} pairs of positions (search stopped)`}` : ''}`;
  if (sub === 'list') {
    for (const g of GAMES) log(`${g.id.padEnd(8)} ${g.title} (${g.moves.length} moves, ${g.observe.length} observed)`);
    return 0;
  }
  if (sub === 'task' && positionals[0]?.startsWith('h-')) {
    const g = game(positionals[0]);
    log(hiddenSheet(g, values.lang === 'py' ? 'py' : 'game', cli, PROBE_BUDGET, TRAIN, Boolean(values.gaps)));
    return 0;
  }
  if (sub === 'traces') {
    const g = game(positionals[0]);
    if (!g.observeOnly) throw new Error('traces are for hidden games (h-...)');
    const runs = traces(g, TRAIN.runs, TRAIN.length, TRAIN.seed);
    if (values.steps) {
      runs.forEach((t, r) => {
        log(`run ${r + 1}\nstep move   ${g.observe.join(' ')}`);
        t.observed.forEach((o, k) => log(`${String(k).padStart(4)} ${(k ? t.moves[k - 1] : 'start').padEnd(6)} ${o.join(' ')}`));
      });
      return 0;
    }
    log(JSON.stringify({ moves: g.moves, observe: g.observe, runs }));
    return 0;
  }
  if (sub === 'probe') {
    const g = game(positionals[0]);
    if (!g.observeOnly) throw new Error('probes are for hidden games (h-...)');
    const moves = expandMoves(values.moves ?? '', g.moves);
    if (moves.length > 30) throw new Error(`A probe plays at most 30 moves (this one is ${moves.length})`);
    const t = playTrace(g, moves);
    appendFileSync('probes.log', `${JSON.stringify(t)}\n`);
    const used = readFileSync('probes.log', 'utf8').split('\n').filter(Boolean).length;
    log(`move   ${g.observe.join(' ')}`);
    t.observed.forEach((o, k) => log(`${(k ? moves[k - 1] : 'start').padEnd(6)} ${o.join(' ')}`));
    log(`(probe ${used} of ${PROBE_BUDGET})`);
    return 0;
  }
  if (sub === 'fit') {
    const g = game(positionals[0]);
    const file = positionals[1];
    if (!file) throw new Error(RULES_USAGE);
    const runs = trainingRuns(g);
    const src = readFileSync(file, 'utf8');
    const r = file.endsWith('.py') ? checkPython(g, file, runs) : checkGFL(g, src, null, runs, provided);
    let tokens = '';
    try { tokens = `\nyour rules: ${lengthOf(file.endsWith('.py') ? stripPython(src) : gflRuleText(src)).tokens} tokens`; } catch { /* does not parse */ }
    log(r.error ? `ERROR ${r.error}` : `${r.matched}/${r.steps} moves match the traces and your probes${mismatch(r)}${tokens}`);
    return r.ok ? 0 : 1;
  }
  if (sub === 'design') {
    const theme = values.theme ?? 'free';
    if (!DESIGN_THEMES[theme]) throw new Error(`themes: ${Object.keys(DESIGN_THEMES).join(' ')}`);
    log(designSheet(theme, values.lang === 'py' ? 'py' : 'game', cli, DEPTH_LIMIT, PLAYOUTS, sheetRound(values.round)));
    return 0;
  }
  if (sub === 'depth') {
    const file = positionals[0];
    if (!file) throw new Error('gfl rules depth <game.gfl|game.py> [--solution] [--round 1..9] [--brief] [--far N] [--no-learn] [--seeds N] [--rule-depth N]');
    // Day 70: the current round's rules unless another is asked for. Two designers in two rounds measured with
    // --no-learn and no --round, got round 3's rules ("no shortest win uses ...") and took it for a hidden rule.
    const round = parseRound(values.round ?? '9');
    depthSettings.learn = !values['no-learn'];
    depthSettings.seeds = Math.max(1, Math.min(20, Number(values.seeds ?? 5) || 5));
    // day 56: with --seeds 1, --split N measures split N alone (it used to fall back to split 1)
    depthSettings.split = Math.max(1, Math.min(depthSettings.seeds > 1 ? depthSettings.seeds : Infinity, Math.floor(Number(values.split ?? 1)) || 1));
    depthSettings.oldLearners = round >= 5 && round <= 8;
    learnSettings.ruleDepth = Math.max(1, Math.min(8, Number(values['rule-depth'] ?? 2) || 2));
    if (positionals.length > 1 || values.workers) return depthMany(positionals, round, Number(values.workers ?? 0) || availableParallelism(), cli, log);
    const show = (d: Depth): number => {
      if (d.error) { log(`ERROR ${d.error}`); return 1; }
      const why = whyNot(d, round);
      // with --no-learn a learnt score is not measured: say whether the game counts, not a 0 that reads as a score
      const scoreLine = !depthSettings.learn && round >= 5
        ? `score: not measured with --no-learn${why ? ` - this game does not count: ${why}` : '; the game counts (all checks pass)'}`
        : `score: ${depthScore(d, round).toFixed(3)} (${SCORE_MEANING[round]})${why ? ` - this game does not count: ${why}` : ''}`;
      if (values.brief) {
        // One line, for trying many variants (asked for on day 10).
        const c = d.cheap;
        log(`${d.tooBig ? 'too big' : `${d.positions} positions`}, shortest ${d.shortest ?? '-'}, ${d.tokens} tokens${c ? `, merged ${c.merged}, bfs ${c.bfs} dfs ${c.dfs.toFixed(0)} greedy ${c.greedy ?? '-'} (${c.best} sets it), ratio ${c.ratio.toFixed(2)}` : ''}; ${scoreLine}`);
        return 0;
      }
      log(`positions: ${d.tooBig ? `more than ${DEPTH_LIMIT.toLocaleString('en-US')} (too big to count)` : d.positions} (the search stops at won positions)`);
      log(`fewest moves to win: ${d.shortest ?? 'no won position is reachable'}`);
      if (d.solution.length) {
        const shown = values.solution ? d.solution : d.solution.slice(0, 60);
        log(`one solution: ${shortMoves(shown)}${shown.length < d.solution.length ? ` ... (${d.solution.length} moves; --solution prints all)` : ''}`);
      }
      if (!d.tooBig) {
        if (round < 4) {
          log(`moves no shortest win uses: ${d.unused.length ? d.unused.join(' ') : 'none'}`);
          log(`positions on no shortest win: ${(100 * d.offPath).toFixed(2)}%`);
          log(`wrong turns ahead of the start (off every shortest win, can still win without going back through the start): ${Math.round(d.wrongTurns * d.positions)} of ${d.positions} (${(100 * d.wrongTurns).toFixed(2)}%), costing ${d.wrongTurnCost.toFixed(1)} extra moves on average`);
          log(`random play: ${d.randomWins} of ${PLAYOUTS.runs} games of ${PLAYOUTS.length} moves won`);
        }
        if (d.cheap) {
          const c = d.cheap;
          const mergedNote = c.merged < d.positions ? ` (${d.positions - c.merged} of ${d.positions} positions merged: ${(100 * (1 - c.merged / d.positions)).toFixed(1)}%)` : ' (none merged)';
          log(`cheap players, each counting positions as it first sees them, up to and including the first won one:`);
          log(`  merged positions no player can tell apart: ${c.merged}${mergedNote}`);
          log(`  breadth-first (moves in the order written): ${c.bfs}`);
          log(`  depth-first in random move order: ${c.dfs.toFixed(0)} on average over ${DFS_ORDERS} fixed orders (seeds 1 to ${DFS_ORDERS})`);
          log(`  greedy, nearest values to the won position first (ties: the one seen first), on unmerged positions: ${c.greedy ?? 'n/a (positions are not lists of numbers)'}`);
          log(`  the best win: ${d.shortest! + 1} positions; ${c.best} looked at the fewest, so the depth ratio is ${c.ratio.toFixed(2)}`);
        }
        if (d.learnt || d.skill) {
          const l = d.learnt;
          const lg = d.learntGfl;
          const lg2 = d.learntGfl2;
          const own = d.learntOwn;
          const sk = d.skill;
          const ss = d.skillSeeds;
          if (ss) { const sorted = [...ss].sort((a, b) => a - b); log(`skill depth over ${ss.length} different splits into studied and tested positions: ${ss.map((x) => x.toFixed(2)).join(' ')} (lowest ${sorted[0].toFixed(2)}, middle ${sorted[sorted.length >> 1].toFixed(2)}, highest ${sorted[sorted.length - 1].toFixed(2)}); the score uses the middle one`); }
          if (sk) log(`skill ladder of split ${depthSettings.split} (gain / questions by tree depth): ${sk.steps.map((x) => `${x.depth}: ${x.gain.toFixed(2)} / ${x.splits}`).join(', ')}; the shortest rule within 90% of the best asks ${sk.questions} question${sk.questions === 1 ? '' : 's'}, skill depth ${sk.bits.toFixed(2)} bits`);
          if (sk?.rule && !d.learnt) log(`the ${sk.questions}-question rule of split ${depthSettings.split} starts ${sk.rule}`);
          if (d.skillSplits && d.skillSplits.length > 1) for (const line of splitLines(d.skillSplits)) log(line);
          const nWrong = Number(values.wrong ?? 0);
          if (sk && nWrong > 0) {
            const ws = (sk.wrong ?? []).slice(0, nWrong);
            // day 38: name each value by its state, as a designer wrote it
            let names: string[] | null = null;
            try { if (file.endsWith('.gfl')) names = parseRuleGame(readFileSync(file, 'utf8'), provided).names; } catch { names = null; }
            log(`tested positions the ${sk.questions}-question rule plays wrongly (split ${depthSettings.split}): ${ws.length ? '' : 'none'}`);
            for (const w of ws) log(`  ${w.values.map((v, i) => (names?.[i] ? `${names[i]}=${v}` : String(v))).join(' ')}: it chose ${w.chose}; best ${w.best.join(' ')}`);
            const mix = sk.mix;
            if (mix && mix.wrong) {
              log(`its commonest mistakes, over all ${mix.tested} tested positions (${mix.wrong} wrong):`);
              for (const t of mix.top) log(`  ${t.n} x chose ${t.chose} where ${t.best.join(' or ')} was best`);
            }
          }
          if (own) log(`what experience buys, building its own lets: right on ${(100 * own.tree).toFixed(1)}% (fixed move ${(100 * own.fixed).toFixed(1)}%), gain ${own.gain.toFixed(3)}, learnt depth ${learntDepth(d.cheap?.ratio ?? 1, own).toFixed(2)}; the rule starts ${own.rule}`);
          if (lg2) log(`what experience buys, with whole-board GFL reductions too: right on ${(100 * lg2.tree).toFixed(1)}% (fixed move ${(100 * lg2.fixed).toFixed(1)}%), gain ${lg2.gain.toFixed(3)}, learnt depth ${learntDepth(d.cheap?.ratio ?? 1, lg2).toFixed(2)}; the rule starts ${lg2.rule}`);
          if (lg) log(`what experience buys, learning in GFL expressions: right on ${(100 * lg.tree).toFixed(1)}% (fixed move ${(100 * lg.fixed).toFixed(1)}%), gain ${lg.gain.toFixed(3)}, learnt depth ${learntDepth(d.cheap?.ratio ?? 1, lg).toFixed(2)}; the rule starts ${lg.rule}`);
          if (l) log(`what experience buys: a small decision tree studied ${Math.floor(l.positions / 2)} positions' best moves and picked a best move on ${(100 * l.tree).toFixed(1)}% of ${l.positions - Math.floor(l.positions / 2)} others; the best fixed move did ${(100 * l.fixed).toFixed(1)}%; gain ${l.gain.toFixed(3)}; learnt depth (log2 of the depth ratio x gain) ${learntDepth(d.cheap?.ratio ?? 1, l).toFixed(2)}`);
        }
        const nFar = values.far ? Number(values.far) : 0;
        if (nFar && d.far) {
          log(`the ${Math.min(nFar, d.far.length)} positions farthest from the start:`);
          for (const f of d.far.slice(0, nFar)) log(`  ${f.distance} moves: ${f.values ? f.values.join(' ') : '(values not shown)'}${f.won ? ' (won)' : ''}`);
        }
      }
      log(`your rules: ${d.tokens} tokens`);
      log(scoreLine);
      return 0;
    };
    // Day 31: a .gfl game's splits run side by side on worker threads, so five splits take about as long as one
    if (file.endsWith('.gfl') && depthSettings.learn && depthSettings.seeds > 1 && values.workers === undefined) {
      return depthSplitsParallel(file, provided, cli).then(show);
    }
    return show(depthOf(file, provided, values.brief ? undefined : (line) => process.stderr.write(`${line}\n`)));
  }
  if (sub === 'tokens') {
    // Day 57: two designers wanted the cost of one expression, to compare spellings without editing the game
    const priceExprs = () => { for (const e of values.expr ?? []) { const t = exprText(e); log(`${String(lengthOf(t).tokens).padStart(4)}  ${t}  (--expr)`); } };
    const file = positionals[0];
    if (!file && values.expr?.length) { priceExprs(); return 0; }
    if (!file) throw new Error('gfl rules tokens <game.gfl|game.py> [--expr "(...)" ...]');
    const src = readFileSync(file, 'utf8');
    if (file.endsWith('.py')) {
      const text = stripPython(src);
      log(`${lengthOf(text).tokens} tokens in all (comments and docstrings removed); by line:`);
      for (const line of text.split('\n').filter((l) => l.trim())) log(`${String(lengthOf(line).tokens).padStart(4)}  ${line}`);
    } else {
      const text = gflRuleText(src);
      log(`${lengthOf(gflDesignText(src)).tokens} tokens count toward a design's limit (start values are free; ${lengthOf(text).tokens} in all, comments and layout removed); by form:`);
      const parts = ruleParts(src);
      const counts = parts.map((part) => lengthOf(part.startsWith('(state') ? gflDesignText(part) : part).tokens);
      // the rest is the (game name ...) around the forms, which also counts (a designer asked where it went)
      const header = lengthOf(gflDesignText(src)).tokens - counts.reduce((a, b) => a + b, 0);
      const name = /\(\s*game\s+([^\s()]+)/.exec(src)?.[1];
      if (name !== undefined && header > 0) log(`${String(header).padStart(4)}  (game ${name} ...)`);
      parts.forEach((part, i) => log(`${String(counts[i]).padStart(4)}  ${part}`));
    }
    priceExprs();
    return 0;
  }
  if (sub === 'designreport') {
    const dir = positionals[0];
    if (!dir) throw new Error('gfl rules designreport <dir> [--round 1]');
    const round = parseRound(values.round);
    const rows = readdirSync(dir).filter((d) => /-(gfl|py)$/.test(d)).sort().map((d) => {
      const file = join(dir, d, d.endsWith('-py') ? 'game.py' : 'game.gfl');
      const r = existsSync(file) ? depthOf(file) : null;
      return { run: d, ...(r ? { positions: r.positions, tooBig: r.tooBig, shortest: r.shortest, randomWins: r.randomWins, tokens: r.tokens, offPath: r.offPath, wrongTurns: r.wrongTurns, wrongTurnCost: r.wrongTurnCost, unused: r.unused, cheap: r.cheap, learnt: r.learnt, learntGfl: r.learntGfl, learntGfl2: r.learntGfl2, learntOwn: r.learntOwn, skill: r.skill, score: depthScore(r, round), counts: !whyNot(r, round), why: whyNot(r, round) ?? undefined } : { missing: true }) };
    });
    log('| run | rules (tokens) | positions | fewest moves to win | off every shortest win | wrong turns ahead of the start (average extra moves) | merged positions | BFS / DFS / greedy effort | depth ratio | learnt rule / fixed move / gain | learnt depth | in GFL expressions: rule / gain / depth | with board reductions: rule / gain / depth | own lets: rule / gain / depth | skill: best gain / questions / bits | score | why it does not count |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of rows) {
      if (!('tokens' in r)) { log(`| ${r.run} | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | missing |`); continue; }
      const sk = r.skill as { steps: { gain: number }[]; questions: number; bits: number } | null | undefined;
      const own = r.learntOwn as { tree: number; gain: number } | null | undefined;
      const lg2 = r.learntGfl2 as { tree: number; gain: number } | null | undefined;
      const lg = r.learntGfl as { positions: number; tree: number; fixed: number; gain: number } | null | undefined;
      const l = r.learnt as { positions: number; tree: number; fixed: number; gain: number } | null | undefined;
      const c = r.cheap as { merged: number; bfs: number; dfs: number; greedy: number | null; ratio: number } | undefined;
      log(`| ${r.run} | ${r.tokens} | ${r.tooBig ? 'too many' : r.positions} | ${r.shortest ?? '-'} | ${(100 * (r.offPath as number)).toFixed(1)}% | ${(100 * (r.wrongTurns as number)).toFixed(1)}% (${(r.wrongTurnCost as number).toFixed(1)}) | ${c ? c.merged : '-'} | ${c ? `${c.bfs} / ${c.dfs.toFixed(0)} / ${c.greedy ?? '-'}` : '-'} | ${c ? c.ratio.toFixed(2) : '-'} | ${l ? `${(100 * l.tree).toFixed(0)}% / ${(100 * l.fixed).toFixed(0)}% / ${l.gain.toFixed(2)}` : '-'} | ${c && l ? learntDepth(c.ratio, l as never).toFixed(2) : '-'} | ${lg ? `${(100 * lg.tree).toFixed(0)}% / ${lg.gain.toFixed(2)} / ${learntDepth(c?.ratio ?? 1, lg as never).toFixed(2)}` : '-'} | ${lg2 ? `${(100 * lg2.tree).toFixed(0)}% / ${lg2.gain.toFixed(2)} / ${learntDepth(c?.ratio ?? 1, lg2 as never).toFixed(2)}` : '-'} | ${own ? `${(100 * own.tree).toFixed(0)}% / ${own.gain.toFixed(2)} / ${learntDepth(c?.ratio ?? 1, own as never).toFixed(2)}` : '-'} | ${sk ? `${Math.max(...sk.steps.map((x) => x.gain)).toFixed(2)} / ${sk.questions} / ${sk.bits.toFixed(2)}` : '-'} | ${(r.score as number).toFixed(1)} | ${r.why ?? ''} |`);
    }
    if (values.out) { mkdirSync(dirname(values.out), { recursive: true }); writeFileSync(values.out, JSON.stringify(rows, null, 1)); }
    return 0;
  }
  if (sub === 'gaps') {
    const g = game(positionals[0]);
    const file = positionals[1];
    if (!file || file.endsWith('.py')) throw new Error('gfl rules gaps <game> <game.gfl>');
    const rg = load(file);
    const r = gaps(rg, trainingRuns(g), Number(values.limit ?? 200_000));
    const show = (s: number[]) => g.observe.map((n) => `${n}=${+valueOf(rg, s, n).toFixed(6)}`).join(' ');
    log(`your rules reach ${r.truncated ? `more than ${r.positions}` : r.positions} positions from the start${r.truncated ? ' (they set no bound here, and the traces cannot show one)' : ''}`);
    log(`the traces and your probes tried ${r.tried} of their ${r.pairs} (position, move) pairs; on the other ${r.pairs - r.tried}, any outcome fits what you have seen`);
    for (const u of r.untried.slice(0, 8)) log(`  untried: ${u.move} at ${show(u.position)}   (from the start: ${u.path.length ? shortMoves(u.path) : 'nothing'})`);
    if (r.untried.length > 8) log(`  ... and ${r.untried.length - 8} more`);
    if (r.probe.covers) log(`a probe that tries ${r.probe.covers} of them: --moves ${shortMoves(r.probe.moves)}`);
    return 0;
  }
  if (sub === 'task') {
    log(taskSheet(game(positionals[0]), values.lang === 'py' ? 'py' : values.lang === 'game' ? 'game' : 'gfl', cli));
    return 0;
  }
  if (sub === 'answers') {
    log(JSON.stringify(answers(game(positionals[0])), (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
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
    const r = gradeGFL(g, readFileSync(positionals[1], 'utf8'), values.table ? json(values.table) : null, undefined, provided);
    log(r.error ? `ERROR ${r.error}` : `${r.ok ? 'PASS' : 'FAIL'} ${r.matched}/${r.steps} moves match${mismatch(r)}`);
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
      const sim = gradeGFL(g, src, table, undefined, provided);
      let chars: number | null = null;
      try { chars = gflRuleText(src).length; } catch { /* does not parse */ }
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
  if (sub === 'rule') {
    // Day 60: check a candidate strategy over every position, without writing it into a copy of the game
    const file = positionals[0];
    if (!file || !values.move) throw new Error('gfl rules rule <game.gfl> --move "<expression giving a move number>" [--let "(let name expr)" ...] [--wrong 10]');
    const r = checkRule(readFileSync(file, 'utf8'), values.move, values.let ?? [], Number(values.wrong ?? 10), provided);
    if (r.error) { log(r.error); return 1; }
    const shown = r.order.slice(0, 8).map((m, i) => `${i} ${m}`).join(', ');
    log(`moves are numbered from 0 in the order of their names: ${shown}${r.order.length > 8 ? ', ...' : ''}`);
    log(`the rule picks a best move (one that brings the win one move closer) on ${r.right} of ${r.positions} positions from which a win can be reached (${(100 * r.right / Math.max(1, r.positions)).toFixed(2)}%)${r.right === r.positions ? ': it plays the game perfectly' : ''}`);
    for (const w of r.wrong) log(`  ${w.values.map((v, i) => (r.names[i] ? `${r.names[i]}=${v}` : String(v))).join(' ')}: it chose ${w.chose}; best ${w.best.join(' ')}`);
    return r.right === r.positions ? 0 : 1;
  }
  if (sub === 'play') {
    if (!positionals[0]) throw new Error(RULES_USAGE);
    const rg = load(positionals[0]);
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
    const rg = load(positionals[0]);
    const limit = values.limit ? Number(values.limit) : SEARCH_LIMIT;
    if (!rg.laws.length) { log('no (law ...) forms'); return 0; }
    const answers = askSame(rg, rg.laws.map((l) => [l.left, l.right]), limit);
    answers.forEach((r, i) => log(`${r.value ? (r.proof ? 'holds' : 'holds?') : 'FAILS'}  ${rg.laws[i].name}  (${r.how})`));
    log(JSON.stringify(Object.fromEntries(answers.map((r, i) => [rg.laws[i].name, r.value]))));
    return answers.some((r) => !r.value) ? 1 : 0;
  }
  if (sub === 'structure') {
    if (!positionals[0]) throw new Error(RULES_USAGE);
    const rg = load(positionals[0]);
    const st = structureOf(rg);
    if (st.labels.kind === 'labels') {
      const L = st.labels;
      const special = L.specials.length ? `compare values only for equality and with ${L.specials.join(' ')}` : 'never compare a value with a constant';
      log(`rearrangements: yes. The moves only copy values and ${special} (won and other lets the moves do not read are not counted).`);
      if (!L.labels.length) log(`  Every value is special, so a pattern is a whole position: this is plain search (${L.reps.length}${L.truncated ? '+, stopped' : ''} positions).`);
      else {
        log(`  The other values are ${L.labels.length} labels; positions fall into ${L.reps.length}${L.truncated ? '+ (stopped)' : ''} pattern(s) of where the special values are.`);
        log(L.group ? `  The label rearrangements reachable at the start make a group of order ${L.group.order()}${L.group.allEven() ? ', all even (so a parity is kept)' : ''}: same, laws, reachable and reach are exact.` : '  Some pattern cannot get back to the start, so only same and laws are exact.');
      }
    } else log(`rearrangements: not this kind (${st.labels.why})`);
    if (st.shifts.kind === 'shifts') log(`fixed amounts: yes. Every move adds fixed amounts to ${st.shifts.vars.length} name(s), modulo ${[...new Set(st.shifts.mods)].join(' or ')}: same, laws, reachable, reach and shortest are exact.`);
    else log(`fixed amounts: not this kind (${st.shifts.why})`);
    if (st.labels.kind !== 'labels' && st.shifts.kind !== 'shifts') log('Neither kind: answers come from search, which stops after the --limit.');
    return 0;
  }
  if (sub === 'ask') {
    const [file, q, a, b] = positionals;
    if (!file || !q) throw new Error(RULES_USAGE);
    const rg = load(file);
    const limit = values.limit ? Number(values.limit) : SEARCH_LIMIT;
    const note = (r: { how: string; proof: boolean }) => `(${r.how})`;
    if (q === 'shortest') {
      const r = askShortest(rg, limit, values.guide);
      const ms = r.value?.moves ?? [];
      const shown = ms.length > 60 ? `${ms.slice(0, 30).join(' ')} ... (${ms.length - 60} more) ... ${ms.slice(-30).join(' ')}` : ms.join(' ');
      log(r.value ? `${r.value.length}: ${shown || '(already won)'}  ${note(r)}` : `none  ${note(r)}`);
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
      const w = winningMoves(rg, limit);
      log(w === null ? `too many positions to work back from (more than ${limit}; --limit N)` : w.length ? w.join(' ') : 'none');
    } else throw new Error(RULES_USAGE);
    return 0;
  }
  if (sub === 'sweep') {
    const [file, ...rs] = positionals;
    if (!file || !rs.length) throw new Error('gfl rules sweep <game.gfl> m=2..6 [n=3,4] [--ask reachable,shortest,laws] [--expect reachable="..."]');
    const ask = new Set((values.ask ?? 'reachable,shortest,laws').split(',').map((x) => x.trim()));
    for (const a of ask) if (!['reachable', 'shortest', 'laws'].includes(a)) throw new Error(`--ask takes reachable, shortest, laws; got '${a}'`);
    const expect = (values.expect ?? []).map((e) => {
      const k = e.indexOf('=');
      if (k < 0) throw new Error(`--expect takes what=formula, as in reachable="m**7"; got '${e}'`);
      return [e.slice(0, k).trim(), e.slice(k + 1).trim().replace(/^"|"$/g, '')] as [string, string];
    });
    const rows = sweep(readFileSync(file, 'utf8'), rs.map(parseRange), { ask: ask as never, expect, limit: values.limit ? Number(values.limit) : SEARCH_LIMIT, crossLimit: SEARCH_LIMIT, cache: values['no-cache'] ? undefined : join(dirname(file), '.gfl-cache') }, (line) => process.stderr.write(`${line}\n`));
    log(sweepTable(rows));
    if (values.out) { mkdirSync(dirname(values.out), { recursive: true }); writeFileSync(values.out, JSON.stringify(rows, null, 1)); }
    const bad = rows.some((r) => r.error || r.cross.some((c) => !c.ok) || r.expect.some((e) => !e.ok) || r.laws?.some((l) => !l.holds));
    return bad ? 1 : 0;
  }
  if (sub === 'eval') {
    // A formula's value at sizes, with no game and no search (asked for on days 9 and 11).
    const [formula, ...rs] = positionals;
    if (!formula || !rs.length) throw new Error('gfl rules eval "<formula>" n=40,45,60 [m=3]');
    const f = parseFormula(formula);
    const rows = [...combos(rs.map(parseRange))];
    for (const p of rows) log(`${Object.entries(p).map(([k, v]) => `${k}=${v}`).join(' ')}  ${f(p)}`);
    return 0;
  }
  if (sub === 'guess') {
    const [file, ...rs] = positionals;
    const what = values.what ?? 'reachable';
    if (what !== 'reachable' && what !== 'shortest') throw new Error(`--what takes reachable or shortest, got '${what}'`);
    if (!values.from && (!file || !rs.length)) throw new Error('gfl rules guess <game.gfl> n=2..12 [m=2..6] [--what reachable|shortest] [--at n=40,m=7]');
    const rows: SweepRow[] = values.from ? JSON.parse(readFileSync(values.from, 'utf8'))
      : sweep(readFileSync(file, 'utf8'), rs.map(parseRange), { ask: new Set([what]) as never, expect: [], limit: values.limit ? Number(values.limit) : SEARCH_LIMIT, crossLimit: 0, cache: values['no-cache'] ? undefined : join(dirname(file), '.gfl-cache') }, (line) => process.stderr.write(`${line}\n`));
    const points: Point[] = [];
    const skipped: string[] = [];
    for (const r of rows) {
      const p = Object.entries(r.params).map(([k, v]) => `${k}=${v}`).join(' ');
      const a = what === 'reachable' ? r.reachable : r.shortest;
      if (r.error || !a || !a.proof || a.value === null) { skipped.push(`${p} (${r.error ?? (a && !a.proof ? 'search stopped' : 'no answer')})`); continue; }
      points.push({ params: r.params, value: BigInt(a.value) });
    }
    if (skipped.length) log(`left out ${skipped.length} size(s) without an exact answer: ${skipped.join(', ')}`);
    if (points.length < 4) throw new Error(`Only ${points.length} exact answers; a guess needs at least 4 sizes`);
    const g = guess(points);
    const held = g.heldOut.idx.map((i) => Object.entries(points[i].params).map(([k, v]) => `${k}=${v}`).join(' ')).join(', ');
    log(`${what} at ${points.length} sizes; held out the largest ${g.heldOut.idx.length} (${held}) to check each guess`);
    if (g.closed) {
      log(`closed form: ${g.closed.formula}`);
      log(`  ${g.closed.cases.length > 1 ? `${g.closed.cases.length} cases by ${g.closed.split}; ` : ''}fitted on the smaller sizes, it predicts ${g.heldOut.closedOk ?? 0} of ${g.heldOut.idx.length} held-out sizes${g.heldOut.closedOk === g.heldOut.idx.length ? '' : ' (a different formula fits all sizes; trust it less)'}`);
    } else log('closed form: none of size 9 or less fits (in params, 1 to 4, + - * // ** factorial gcd, cases by remainder)');
    if (g.recurrence) {
      log(`recurrence: ${g.recurrence.text}, from ${g.recurrence.start.map((s) => `a(${s.n}) = ${s.value}`).join(', ')}`);
      // Always say how far the recurrence was checked; day 11 runs re-derived one by hand when this line was missing.
      if (g.heldOut.recurrenceOk !== null) log(`  fitted on the smaller sizes, it predicts ${g.heldOut.recurrenceOk} of ${g.heldOut.recurrenceHeld} held-out sizes`);
      else log(`  NOT checked on held-out sizes: it needs every size to fit at all (an order-${g.recurrence.text.split('a(').length - 2} recurrence from ${points.length} sizes); give more sizes, or check it with sweep --expect on a size you did not use`);
      if (g.recurrence.formula) log(`  as one formula in whole numbers (a digit of its generating function in a large base): ${g.recurrence.formula}`);
    }
    // --at n=14,18,22 is a list of sizes; --at n=40,m=7 is one size; several --at are allowed.
    const ats = (values.at ?? []).flatMap((at) => {
      const parts = at.split(',').map((x) => x.trim());
      if (parts.every((x) => x.includes('='))) return [parts];
      const [k] = parts[0].split('=');
      return parts.map((x) => [x.includes('=') ? x : `${k}=${x}`]);
    });
    for (const at of ats) {
      const params = { ...points[points.length - 1].params };
      for (const part of at) { const [k, v] = part.split('='); if (!(k.trim() in params) || !Number.isInteger(Number(v))) throw new Error(`--at takes name=value, as in n=40 or n=14,18,22 or n=40,m=7; got '${part}'`); params[k.trim()] = Number(v); }
      const p = g.predict(params);
      const label = Object.entries(params).map(([k, v]) => `${k}=${v}`).join(' ');
      log(`at ${label}: ${[p.closed && `closed form ${p.closed}`, p.recurrence && `recurrence ${p.recurrence}`].filter(Boolean).join(', ') || 'no prediction'}`);
    }
    log('A guess fits the sizes it saw; it is not a proof. Check it on more sizes with sweep --expect.');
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

/** Day 27: `rules depth a.gfl b.gfl ... [--workers N]` measures every game on worker threads, one line each. */
async function depthMany(files: string[], round: DesignRules, workers: number, cli: string, log: (line: string) => void): Promise<number> {
  for (const f of files) if (!f.endsWith('.gfl')) throw new Error(`rules depth with several games measures .gfl games only: ${f}`);
  const { depthBatch } = await import('./batch');
  const t0 = Date.now();
  const spec = { games: files.map((name) => ({ name, source: readFileSync(name, 'utf8') })), seeds: depthSettings.seeds, oldLearners: depthSettings.oldLearners, learn: depthSettings.learn, ruleDepth: learnSettings.ruleDepth };
  const { rows, stats } = await depthBatch(spec, Math.max(1, Math.min(workers, files.length * spec.seeds)), await depthWorkers(cli), undefined, (line) => process.stderr.write(`${line}\n`));
  let bad = 0;
  for (const r of rows) {
    if (r.failed || r.depth?.error) { bad++; log(`${r.name}: ERROR ${r.failed ?? r.depth!.error}`); continue; }
    const d = r.depth!, why = whyNot(d, round), ss = d.skillSeeds;
    const splits = ss ? `; skill splits ${ss.map((x) => x.toFixed(2)).join(' ')}` : '';
    log(`${r.name}: score ${depthScore(d, round).toFixed(3)}${why ? ` (does not count: ${why})` : ''}; ${d.tooBig ? 'too big' : `${d.positions} positions, shortest ${d.shortest ?? '-'}`}, ${d.tokens} tokens${splits}`);
  }
  log(`${files.length} games on ${workers} workers in ${((Date.now() - t0) / 1000).toFixed(1)} s (${stats.grains} grains, ${stats.deaths.length} workers lost${stats.deaths.length ? ` (${stats.deaths.map((d) => d.reason).join(", ")})` : ""}, ${stats.suspected} quiet for a while (${stats.recovered} came back), ${stats.hedges} hedged)`);
  return bad ? 1 : 0;
}

/** `--round N` for depth and designreport: rounds 1 to 9 of the design series, 3 if not given (depth passes 9). */
const parseRound = (v: string | undefined): DesignRules => (v && /^[1-9]$/.test(v) ? Number(v) : 3) as DesignRules;
/** The design sheet has its own text for rounds 4, 8 and 9 only. */
const sheetRound = (v: string | undefined): 3 | 4 | 8 | 9 => { const r = parseRound(v); return r === 4 || r === 8 || r === 9 ? r : 3; };

/** What each round's score means, for the score line. */
const SCORE_MEANING: Record<DesignRules, string> = {
  1: 'fewest moves to win / tokens', 2: 'fewest moves to win / tokens', 3: 'fewest moves to win / tokens',
  4: "depth ratio: the best cheap player's count / positions on the best win",
  5: 'learnt depth: log2 of the depth ratio x what a learnt rule gains',
  6: 'learnt depth with rules in GFL expressions',
  7: 'learnt depth with whole-board GFL reductions',
  8: 'learnt depth with lets the learner builds itself',
  9: 'skill depth: bits in the shortest rule that plays 90% as well as the best learnt one, middle of the splits',
};

/** One .gfl game measured with its splits on worker threads (day 31). */
async function depthSplitsParallel(file: string, provided: Provided, cli: string): Promise<Depth> {
  const { depthBatch } = await import('./batch');
  const spec = { games: [{ name: file, source: readFileSync(file, 'utf8'), provided }], seeds: depthSettings.seeds, split: depthSettings.split, oldLearners: depthSettings.oldLearners, learn: true, ruleDepth: learnSettings.ruleDepth };
  const workers = Math.min(depthSettings.seeds, availableParallelism());
  const say = (line: string) => process.stderr.write(`${line}\n`);
  say(`measuring ${depthSettings.seeds} splits on ${workers} workers (--seeds 1 measures one, a fifth of the work, for trying many variants side by side)...`);
  const { rows } = await depthBatch(spec, workers, await depthWorkers(cli), undefined, say);
  const r = rows[0];
  if (r.failed) throw new Error(r.failed);
  return r.depth!;
}

/** Starts depth workers: this same bundle, as a worker thread with the role 'depth'. */
async function depthWorkers(cli: string): Promise<() => import('./batch').DepthPort> {
  const { Worker } = await import('node:worker_threads');
  return () => {
    const w = new Worker(cli, { workerData: { role: 'depth' } });
    w.on('error', () => {}); // a worker that throws goes silent; the supervisor notices
    return { post: (msg) => w.postMessage(msg), onMessage: (h) => w.on('message', h), terminate: () => void w.terminate() };
  };
}
