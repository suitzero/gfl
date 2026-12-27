/** Turning result rows into the leaderboard: pass rates by tier and what the failures were. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FAILURES, type Failure } from './grade';
import type { ResultRow } from './run';
import { TIERS, type Split } from './suite';
import type { Setting } from './prompt';

export interface Entry {
  model: string;
  setting: Setting;
  split: Split;
  /** A baseline rather than a model. */
  baseline: boolean;
  tasks: number;
  /** Tasks whose run broke and are not scored. */
  errors: number;
  pass: number;
  firstPass: number;
  byTier: Record<string, { tasks: number; pass: number; firstPass: number }>;
  /** Failure type of the first answer, over tasks whose first answer failed. */
  firstFailures: Partial<Record<Failure, number>>;
  /** Failure type of the last answer, over tasks never passed. */
  failures: Partial<Record<Failure, number>>;
  meanAnswers: number;
  inputTokens: number;
  outputTokens: number;
  note?: string;
}

export function readResults(dir: string): ResultRow[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort().flatMap((f) =>
    readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as ResultRow));
}

const BASELINE_NAMES = ['reference answer', 'unchanged scene', 'blind search'];

export function summarize(rows: ResultRow[], notes: Record<string, string> = {}): Entry[] {
  const groups = new Map<string, ResultRow[]>();
  for (const r of rows) {
    const k = `${r.model}\u0000${r.setting}\u0000${r.split}`;
    if (!groups.has(k)) groups.set(k, []);
    // A task run twice counts once: the last run.
    const g = groups.get(k)!;
    const at = g.findIndex((x) => x.task === r.task);
    if (at >= 0) g.splice(at, 1);
    g.push(r);
  }
  const entries: Entry[] = [];
  for (const g of groups.values()) {
    const scored = g.filter((r) => !r.error);
    const e: Entry = {
      model: g[0].model, setting: g[0].setting, split: g[0].split,
      baseline: BASELINE_NAMES.some((b) => g[0].model.startsWith(b)),
      tasks: scored.length, errors: g.length - scored.length,
      pass: scored.filter((r) => r.pass).length, firstPass: scored.filter((r) => r.firstPass).length,
      byTier: {}, firstFailures: {}, failures: {},
      meanAnswers: scored.length ? scored.reduce((s, r) => s + r.answers.length, 0) / scored.length : 0,
      inputTokens: scored.reduce((s, r) => s + r.answers.reduce((t, a) => t + (a.inputTokens ?? 0), 0), 0),
      outputTokens: scored.reduce((s, r) => s + r.answers.reduce((t, a) => t + (a.outputTokens ?? 0), 0), 0),
      ...(notes[g[0].model] ? { note: notes[g[0].model] } : {}),
    };
    for (const t of TIERS) {
      const inTier = scored.filter((r) => r.tier === t.id);
      if (inTier.length) e.byTier[t.id] = { tasks: inTier.length, pass: inTier.filter((r) => r.pass).length, firstPass: inTier.filter((r) => r.firstPass).length };
    }
    for (const r of scored) {
      if (r.firstFailure) e.firstFailures[r.firstFailure] = (e.firstFailures[r.firstFailure] ?? 0) + 1;
      if (!r.pass && r.failure) e.failures[r.failure] = (e.failures[r.failure] ?? 0) + 1;
    }
    entries.push(e);
  }
  const rank = (e: Entry) => (e.baseline ? 1 : 0);
  return entries.sort((a, b) => a.split.localeCompare(b.split) || a.setting.localeCompare(b.setting) || rank(a) - rank(b) || b.pass / Math.max(1, b.tasks) - a.pass / Math.max(1, a.tasks));
}

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : '');

export function markdown(entries: Entry[]): string {
  const out: string[] = [];
  for (const split of ['public', 'heldout'] as Split[]) {
    for (const setting of ['single', 'feedback'] as Setting[]) {
      const es = entries.filter((e) => e.split === split && e.setting === setting);
      if (!es.length) continue;
      out.push(`### ${split === 'public' ? 'Public' : 'Held-out'} split, ${setting === 'single' ? 'one answer' : `up to 3 answers with a picture of each`}\n`);
      const score = setting === 'single' ? (x: { pass: number }) => x.pass : (x: { pass: number }) => x.pass;
      out.push(`| model | all | ${TIERS.map((t) => t.id).join(' | ')} |${setting === 'feedback' ? ' first answer |' : ''}`);
      out.push(`|---|---|${TIERS.map(() => '---').join('|')}|${setting === 'feedback' ? '---|' : ''}`);
      for (const e of es) {
        const tiers = TIERS.map((t) => (e.byTier[t.id] ? `${score(e.byTier[t.id])}/${e.byTier[t.id].tasks}` : '')).join(' | ');
        out.push(`| ${e.model} | **${score(e)}/${e.tasks}** (${pct(score(e), e.tasks)}) | ${tiers} |${setting === 'feedback' ? ` ${e.firstPass}/${e.tasks} |` : ''}`);
      }
      out.push('');
      const failing = es.filter((e) => Object.keys(e.failures).length);
      if (failing.length) {
        const kinds = FAILURES.filter((f) => failing.some((e) => e.failures[f.id]));
        out.push(`Why unpassed tasks failed (last answer):\n`);
        out.push(`| model | ${kinds.map((k) => k.id).join(' | ')} |`);
        out.push(`|---|${kinds.map(() => '---').join('|')}|`);
        for (const e of failing) out.push(`| ${e.model} | ${kinds.map((k) => e.failures[k.id] ?? 0).join(' | ')} |`);
        out.push('');
      }
    }
  }
  return out.join('\n');
}
