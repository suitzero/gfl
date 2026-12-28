/**
 * Grading a daily answer. Pictures and edits go through the judge
 * (src/judge/judge.ts); games are played next to the reference cart on the
 * same button presses and compared frame by frame (src/game/play.ts).
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { PALETTE } from '../gfl/palette';
import type { ASTNode } from '../gfl/types';
import { judge, JUDGE_SIZE } from '../judge/judge';
import type { Spec } from '../judge/spec';
import { parseCart, type Button, type Cart, type Input } from '../game/cart';
import { cartFrames, frameError, randomInputs } from '../game/play';
import { gflChars } from '../inverse/charCount';
import type { DailyProblem } from './schedule';

export interface Grade {
  pass: boolean;
  /** One line per check, in Korean or as the judge wrote it. */
  lines: string[];
}

/** Frames per run and runs per game check. */
export const GAME_FRAMES = 150;
export const GAME_RUNS = 2;
/** Size of the frames a game is compared at. */
export const GAME_SIZE = 40;
/** Worst frame error (root mean square, fraction of full scale) a game may have. */
export const GAME_WORST = 0.02;

/** Button presses the judge plays a game with: the same every time, so a pass is a pass for everyone. */
export function gameRuns(buttons: readonly Button[]): Input[][] {
  return Array.from({ length: GAME_RUNS }, (_, k) => (buttons.length ? randomInputs(GAME_FRAMES, 7001 + k, buttons) : Array.from({ length: GAME_FRAMES }, () => ({}))));
}

/** Palette indices a picture uses (the backdrop where nothing is hit is -1, left out). */
function colorsIn(mask: Int8Array): Set<number> {
  const out = new Set<number>();
  for (const x of mask) if (x >= 0) out.add(x);
  return out;
}

const pictureMask = (ast: ASTNode, time: number) => renderFrame(ast, { width: JUDGE_SIZE, time }).material;

function gradePicture(answer: string, reference: string, iou: number, times: readonly number[]): Grade {
  const edited = parseGFL(answer);
  const target = parseGFL(reference);
  const lines: string[] = [];
  let pass = true;
  const cache = new Map<string, Int8Array>();
  for (const time of times) {
    // Every color in either picture is checked, so an extra object fails as surely as a missing one.
    const colors = new Set([...colorsIn(pictureMask(edited, time)), ...colorsIn(pictureMask(target, time))]);
    const names = [...colors].map((i) => PALETTE[i].name);
    const spec: Spec = { objects: Object.fromEntries(names.slice(1).map((n) => [n, n])), floor: names[0] ?? 'black', scale: 1, clauses: [{ kind: 'looks-like', iou }] };
    const v = judge(spec, edited, { initial: target, target, time, cache });
    const at = times.length > 1 ? `t = ${time}초: ` : '';
    lines.push(`${at}${v.pass ? '그림이 맞아요' : v.clauses[0].detail}`);
    pass &&= v.pass;
  }
  return { pass, lines };
}

function gradeGame(answer: string, reference: string, buttons: readonly Button[]): Grade {
  let mine: Cart;
  try {
    mine = parseCart(answer);
  } catch (e) {
    return { pass: false, lines: [(e as Error).message] };
  }
  const ref = parseCart(reference);
  let worst = 0;
  let worstAt = '';
  let same = 0;
  let total = 0;
  gameRuns(buttons).forEach((run, r) => {
    let a: Uint8ClampedArray[];
    try {
      a = cartFrames(mine, run, GAME_SIZE, 'fast');
    } catch (e) {
      worst = Infinity;
      worstAt = (e as Error).message;
      return;
    }
    const b = cartFrames(ref, run, GAME_SIZE, 'fast');
    a.forEach((frame, k) => {
      const err = frameError(frame, b[k]);
      total++;
      if (err === 0) same++;
      if (err > worst) { worst = err; worstAt = `${r + 1}번째 판 ${k}번째 프레임`; }
    });
  });
  const pass = worst <= GAME_WORST;
  if (!Number.isFinite(worst)) return { pass: false, lines: [worstAt] };
  return {
    pass,
    lines: [
      `프레임 ${total}장 중 ${same}장이 똑같아요`,
      pass ? '모든 프레임이 정답과 맞아요' : `가장 많이 다른 곳: ${worstAt} (차이 ${(worst * 100).toFixed(1)}%)`,
    ],
  };
}

function gradeEdit(answer: string, p: Extract<DailyProblem, { kind: 'edit' }>): Grade {
  const v = judge(p.spec, parseGFL(answer), { initial: parseGFL(p.start), target: parseGFL(p.answer), cascade: true });
  return { pass: v.pass, lines: v.clauses.filter((c) => !c.skipped).map((c) => `${c.pass ? '✓' : '✗'} ${c.clause}: ${c.detail}`) };
}

/** Grades an answer. Parse errors come back as a failed grade with the message. */
export function grade(p: DailyProblem, answer: string): Grade {
  try {
    switch (p.kind) {
      case 'picture': return gradePicture(answer, p.answer, p.iou ?? 0.8, p.times ?? [0]);
      case 'game': return gradeGame(answer, p.answer, p.buttons);
      case 'edit': return gradeEdit(answer, p);
    }
  } catch (e) {
    return { pass: false, lines: [(e as Error).message] };
  }
}

/** Characters as the budget work counts them: comments and spare spaces are free. */
export function chars(source: string): number {
  try {
    return gflChars(source);
  } catch {
    return [...source].length;
  }
}
