/**
 * Turns a run folder into numbers: one row per trial, then tables by
 * representation and by feedback mode.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readAttempts, readHidden, MAX_CHECKS } from './trial';
import { countTokens } from './tokens';

export interface TrialRow {
  id: string;
  task: string;
  rep: string;
  mode: string;
  seed: number;
  pass: boolean;
  /** Checks used until the first PASS, or all checks used on a fail. */
  checks: number;
  parseErrors: number;
  sceneTokens: number;
  guideTokens: number;
  promptTokens: number;
  finalTokens: number;
  /** Tokens of the edit: how much of the scene the agent rewrote. */
  editTokens: number;
  lastReasons: string[];
  /** Everything the agent read and wrote, as reported by the agent runner. */
  agentTokens?: number;
  agentToolUses?: number;
  agentSeconds?: number;
}

/** Tokens in the lines that differ between two programs (a plain line diff, both sides). */
function editTokens(before: string, after: string): number {
  const a = before.trim().split('\n').map((l) => l.trim());
  const b = after.trim().split('\n').map((l) => l.trim());
  const inA = new Map<string, number>();
  for (const l of a) inA.set(l, (inA.get(l) ?? 0) + 1);
  let tokens = 0;
  for (const l of b) {
    const n = inA.get(l) ?? 0;
    if (n > 0) inA.set(l, n - 1);
    else tokens += countTokens(l);
  }
  for (const [l, n] of inA) tokens += n * countTokens(l);
  return tokens;
}

interface AgentUsage { tokens?: number; toolUses?: number; seconds?: number }

export function collectRun(runDir: string): TrialRow[] {
  const usagePath = join(runDir, 'agent-usage.json');
  const usage: Record<string, AgentUsage> = existsSync(usagePath) ? JSON.parse(readFileSync(usagePath, 'utf8')) : {};
  const rows: TrialRow[] = [];
  for (const name of readdirSync(runDir).sort()) {
    const dir = join(runDir, name);
    if (name.startsWith('.') || !statSync(dir).isDirectory()) continue;
    const hidden = readHidden(dir);
    const attempts = readAttempts(dir);
    // A trial nobody ran is left out, not counted as a fail.
    if (attempts.length === 0) continue;
    const passAt = attempts.findIndex((a) => a.pass);
    const last = attempts[attempts.length - 1];
    const final = last?.source ?? hidden.initialSource;
    const u = usage[hidden.id] ?? {};
    rows.push({
      id: hidden.id,
      task: hidden.task,
      rep: hidden.rep,
      mode: hidden.mode,
      seed: hidden.seed ?? 0,
      pass: passAt >= 0,
      checks: passAt >= 0 ? passAt + 1 : Math.max(attempts.length, MAX_CHECKS),
      parseErrors: attempts.filter((a) => a.parseError).length,
      sceneTokens: hidden.promptTokens.scene,
      guideTokens: hidden.promptTokens.guide,
      promptTokens: hidden.promptTokens.task,
      finalTokens: countTokens(final),
      editTokens: editTokens(hidden.initialSource, final),
      lastReasons: passAt >= 0 ? [] : last ? (last.parseError ? [`parse error: ${last.parseError}`] : last.reasons) : ['never checked'],
      agentTokens: u.tokens,
      agentToolUses: u.toolUses,
      agentSeconds: u.seconds,
    });
  }
  return rows;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '-');
const f0 = (x: number) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '-');

export interface GroupSummary {
  key: string;
  trials: number;
  passed: number;
  /** Mean checks over all trials, a fail counting as MAX_CHECKS. */
  meanChecks: number;
  firstTry: number;
  sceneTokens: number;
  guideTokens: number;
  agentTokens: number;
}

export function summarize(rows: TrialRow[], key: (r: TrialRow) => string): GroupSummary[] {
  const groups = new Map<string, TrialRow[]>();
  for (const r of rows) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
  return [...groups].map(([k, rs]) => ({
    key: k,
    trials: rs.length,
    passed: rs.filter((r) => r.pass).length,
    meanChecks: mean(rs.map((r) => r.checks)),
    firstTry: rs.filter((r) => r.pass && r.checks === 1).length,
    sceneTokens: mean(rs.map((r) => r.sceneTokens)),
    guideTokens: mean(rs.map((r) => r.guideTokens)),
    agentTokens: mean(rs.filter((r) => r.agentTokens !== undefined).map((r) => r.agentTokens!)),
  }));
}

export function summaryTable(groups: GroupSummary[], label: string): string {
  const lines = [
    `| ${label} | passed | first try | mean checks | scene tokens | guide tokens | agent tokens |`,
    '|---|---|---|---|---|---|---|',
    ...groups.map((g) => `| ${g.key} | ${g.passed}/${g.trials} | ${g.firstTry}/${g.trials} | ${f1(g.meanChecks)} | ${f0(g.sceneTokens)} | ${f0(g.guideTokens)} | ${f0(g.agentTokens)} |`),
  ];
  return lines.join('\n');
}

/** Task by representation grid: checks to pass, or x for a fail. */
export function gridTable(rows: TrialRow[], rowKey: (r: TrialRow) => string, colKey: (r: TrialRow) => string): string {
  const rowsK = [...new Set(rows.map(rowKey))];
  const cols = [...new Set(rows.map(colKey))];
  const cell = (rk: string, ck: string) => {
    const rs = rows.filter((r) => rowKey(r) === rk && colKey(r) === ck);
    return rs.length ? rs.map((r) => (r.pass ? String(r.checks) : 'x')).join(' ') : '';
  };
  return [
    `| task | ${cols.join(' | ')} |`,
    `|---|${cols.map(() => '---').join('|')}|`,
    ...rowsK.map((rk) => `| ${rk} | ${cols.map((ck) => cell(rk, ck)).join(' | ')} |`),
  ].join('\n');
}
