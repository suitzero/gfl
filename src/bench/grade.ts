/**
 * Grading one answer: find the program, parse it, judge it against the spec,
 * and say why it failed. The failure types are what the results table counts.
 */
import { parseGFL, ParseError } from '../gfl/parser';
import type { ASTNode } from '../gfl/types';
import { judge, type Verdict } from '../judge/judge';
import type { ClauseKind, Spec } from '../judge/spec';
import { referenceSource, startSource } from './prompt';
import type { BenchTask } from './suite';

export type Failure =
  | 'no-program' | 'invalid' | 'lost-object' | 'shortcut'
  | 'relation' | 'turn' | 'placement' | 'size' | 'occlusion' | 'picture' | 'collateral';

/** In the order a failure is named by: the first that applies is the answer's failure type. */
export const FAILURES: { id: Failure; about: string }[] = [
  { id: 'no-program', about: 'no program in the answer' },
  { id: 'invalid', about: 'the program does not parse' },
  { id: 'lost-object', about: 'an object the task names is gone or cannot be measured (often a changed color)' },
  { id: 'shortcut', about: 'looks like the reference picture but is physically wrong (floating, sunk, moved in depth and resized)' },
  { id: 'relation', about: 'wrong support relation: not resting on, not over, or passing through another object' },
  { id: 'turn', about: 'wrong heading, or no longer upright' },
  { id: 'placement', about: 'wrong place, or moved the wrong way across the picture' },
  { id: 'size', about: 'wrong size, or wrong share of the picture' },
  { id: 'occlusion', about: 'wrong amount hidden or shown' },
  { id: 'picture', about: 'does not match the target picture' },
  { id: 'collateral', about: 'the asked edit is right, but something else changed' },
];

const CATEGORY: Record<ClauseKind, Failure> = {
  'rests-on': 'relation', over: 'relation', apart: 'relation',
  turn: 'turn',
  place: 'placement', 'screen-move': 'placement', 'in-view': 'placement', 'left-of': 'placement', 'right-of': 'placement', nearer: 'placement',
  size: 'size', fill: 'size',
  visible: 'occlusion', hidden: 'occlusion',
  'looks-like': 'picture',
  keep: 'collateral', 'keep-rest': 'collateral',
};

export interface Graded {
  pass: boolean;
  failure?: Failure;
  /** Clause kinds that failed. */
  failed: ClauseKind[];
  /** Failing clauses as the judge words them. */
  reasons: string[];
  parseError?: string;
  noProgram?: boolean;
  score: number;
  program?: string;
}

/** The program in an answer: the last fenced block that holds a scene, or the whole answer if it is one. */
export function extractProgram(answer: string): string | null {
  const blocks = [...answer.matchAll(/```[a-zA-Z]*\s*\n([\s\S]*?)```/g)].map((m) => m[1]).filter((b) => b.includes('(scene'));
  if (blocks.length) return blocks[blocks.length - 1].trim();
  const at = answer.indexOf('(scene');
  return at < 0 ? null : answer.slice(at).trim();
}

const parsed = new Map<string, ASTNode>();
function cachedParse(source: string): ASTNode {
  let ast = parsed.get(source);
  if (!ast) parsed.set(source, (ast = parseGFL(source)));
  return ast;
}

/** Looks like the reference picture: every color's pixels overlap it by 0.8, the benchmark's picture bar. */
export function looksLikeReference(task: BenchTask, edited: ASTNode): boolean {
  const spec: Spec = { ...task.spec, clauses: [{ kind: 'looks-like', iou: 0.8 }] };
  return judge(spec, edited, { initial: cachedParse(startSource(task)), target: cachedParse(referenceSource(task)) }).pass;
}

export function gradeAnswer(task: BenchTask, answer: string): Graded {
  const program = extractProgram(answer);
  if (program === null) return { pass: false, failure: 'no-program', failed: [], reasons: [], noProgram: true, score: 0 };
  let edited: ASTNode;
  try {
    edited = parseGFL(program);
  } catch (e) {
    if (!(e instanceof ParseError)) return { pass: false, failure: 'invalid', failed: [], reasons: [], parseError: (e as Error).message, score: 0, program };
    return { pass: false, failure: 'invalid', failed: [], reasons: [], parseError: `${e.line}:${e.column}: ${e.message}`, score: 0, program };
  }
  let verdict: Verdict;
  try {
    verdict = judge(task.spec, edited, { initial: cachedParse(startSource(task)), target: cachedParse(referenceSource(task)) });
  } catch (e) {
    return { pass: false, failure: 'invalid', failed: [], reasons: [], parseError: `does not compile: ${(e as Error).message}`, score: 0, program };
  }
  const bad = task.spec.clauses.map((c, i) => ({ c, r: verdict.clauses[i] })).filter((x) => !x.r.pass);
  const graded: Graded = {
    pass: verdict.pass, failed: [...new Set(bad.map((x) => x.c.kind))], reasons: bad.map((x) => `${x.r.clause}: ${x.r.detail}`), score: verdict.score, program,
  };
  if (verdict.pass) return graded;
  if (bad.some((x) => !Number.isFinite(x.r.error) && /missing|can no longer be read/.test(x.r.detail))) graded.failure = 'lost-object';
  else {
    const cats = new Set(bad.map((x) => CATEGORY[x.c.kind]));
    const physical = ['relation', 'turn', 'placement', 'size'].some((f) => cats.has(f as Failure));
    // Only a physical fault can hide behind a right-looking picture; a moved camera or a lost color would show.
    if (physical && looksLikeReference(task, edited)) graded.failure = 'shortcut';
    else graded.failure = FAILURES.map((f) => f.id).find((f) => cats.has(f));
  }
  return graded;
}
