/** `gfl budget ...`: photo → GFL under character budgets. See docs/char-budget.md. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { BUDGETS, budgetSweep, checkEntry, VERIFY_SIZE, type BudgetEntry, type Checked } from './budget';
import { BUDGET_TARGETS, type BudgetTarget } from './budgetTargets';

export const BUDGET_USAGE = `Usage:
  gfl budget run [--out public/budget/results.json] [--only id,id] [--budgets ${BUDGETS.join(',')}]
                 [--rounds 1500] [--seeds 1,2] [--digits 1,2]       run the search under every budget, check every entry
  gfl budget merge <results.json>... --out <results.json>             join runs made with --only
  gfl budget check <results.json>                                     re-check every entry: parses, fits, same score
  gfl budget score --target <id> --budget <N> <program.gfl>            score one program, for an agent
  gfl budget targets                                                  list the targets

Length is the minified source (comments and spare spaces removed). The score is the root mean square
error of the reference render at ${VERIFY_SIZE} × ${VERIFY_SIZE} against the target, in percent of full scale.`;

export interface TargetResult {
  id: string;
  name: string;
  kind: BudgetTarget['kind'];
  source?: string;
  sourceChars?: number;
  entries: BudgetEntry[];
  free: Checked & { shapes: number };
}

export interface BudgetResults {
  version: 1;
  budgets: number[];
  rounds: number;
  seeds: number[];
  digits: number[];
  verifySize: number;
  targets: TargetResult[];
}

const numbers = (s: string | undefined, fallback: readonly number[]) => (s ? s.split(',').map(Number) : [...fallback]);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function targetById(id: string): BudgetTarget {
  const t = BUDGET_TARGETS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown target '${id}' (targets: ${BUDGET_TARGETS.map((x) => x.id).join(' ')})`);
  return t;
}

/** Throws unless every entry parses, fits its budget and scores what the file says. */
export function checkResults(results: BudgetResults, log: (line: string) => void = () => {}): number {
  let checked = 0;
  for (const t of results.targets) {
    const target = targetById(t.id);
    const pixels = target.paint(results.verifySize);
    for (const e of t.entries) {
      const again = checkEntry(e.source, pixels, results.verifySize);
      if (again.chars !== e.chars || again.chars > e.budget) throw new Error(`${t.id} @${e.budget}: ${again.chars} characters`);
      if (Math.abs(again.rms - e.rms) > 1e-6) throw new Error(`${t.id} @${e.budget}: score ${again.rms} differs from ${e.rms}`);
      checked++;
    }
    log(`${t.id}: ${t.entries.length} entries check out`);
  }
  return checked;
}

export function budgetCommand(args: string[], log: (line: string) => void): number {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({
    args: rest, allowPositionals: true,
    options: {
      out: { type: 'string' }, only: { type: 'string' }, budgets: { type: 'string' }, rounds: { type: 'string' },
      seeds: { type: 'string' }, digits: { type: 'string' }, target: { type: 'string' }, budget: { type: 'string' },
    },
  });

  if (sub === 'run') {
    const targets = values.only ? values.only.split(',').map(targetById) : BUDGET_TARGETS;
    const budgets = numbers(values.budgets, BUDGETS);
    const rounds = Number(values.rounds ?? 1500);
    const seeds = numbers(values.seeds, [1, 2]);
    const digits = numbers(values.digits, [1, 2]);
    const results: BudgetResults = { version: 1, budgets, rounds, seeds, digits, verifySize: VERIFY_SIZE, targets: [] };
    for (const target of targets) {
      const started = Date.now();
      const sweep = budgetSweep((size) => target.paint(size), {
        budgets, rounds, seeds, digits,
        onEntry: (e) => log(`${target.id} ≤${e.budget}: ${e.chars} chars, ${e.shapes} shapes, error ${pct(e.rms)}${e.carried ? ' (carried)' : ''}`),
      });
      log(`${target.id} free search: ${sweep.free.chars} chars, error ${pct(sweep.free.rms)} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
      results.targets.push({
        id: target.id, name: target.name, kind: target.kind, source: target.source, sourceChars: target.sourceChars,
        entries: sweep.entries, free: sweep.free,
      });
    }
    const out = values.out ?? 'public/budget/results.json';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(results, null, 1)}\n`);
    log(`Wrote ${out}`);
    return 0;
  }

  if (sub === 'merge') {
    if (!values.out || positionals.length === 0) throw new Error(BUDGET_USAGE);
    const parts = positionals.map((p) => JSON.parse(readFileSync(p, 'utf8')) as BudgetResults);
    const merged: BudgetResults = { ...parts[0], targets: [] };
    for (const part of parts) {
      if (part.budgets.join() !== merged.budgets.join() || part.rounds !== merged.rounds) throw new Error('Runs used different settings');
      merged.targets.push(...part.targets);
    }
    const order = BUDGET_TARGETS.map((t) => t.id);
    merged.targets.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, `${JSON.stringify(merged, null, 1)}\n`);
    log(`Wrote ${values.out} (${merged.targets.length} targets)`);
    return 0;
  }

  if (sub === 'check') {
    if (positionals.length !== 1) throw new Error(BUDGET_USAGE);
    const n = checkResults(JSON.parse(readFileSync(positionals[0], 'utf8')) as BudgetResults, log);
    log(`All ${n} entries check out.`);
    return 0;
  }

  if (sub === 'score') {
    if (!values.target || !values.budget || positionals.length !== 1) throw new Error(BUDGET_USAGE);
    const target = targetById(values.target);
    const budget = Number(values.budget);
    const source = readFileSync(positionals[0], 'utf8');
    let result: Checked;
    try {
      result = checkEntry(source, target.paint(VERIFY_SIZE));
    } catch (e) {
      log(`FAIL: ${(e as Error).message}`);
      return 1;
    }
    if (result.chars > budget) {
      log(`FAIL: ${result.chars} characters, over the budget of ${budget}`);
      return 1;
    }
    log(`OK: ${result.chars}/${budget} characters, error ${pct(result.rms)}`);
    return 0;
  }

  if (sub === 'targets') {
    for (const t of BUDGET_TARGETS) log(`${t.id}\t${t.name}${t.sourceChars ? `\t(known program: ${t.sourceChars} characters)` : ''}`);
    return 0;
  }

  log(BUDGET_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}
