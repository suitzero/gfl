/**
 * Which problem is today's.
 *
 * Day 1 is 2026-12-27. The first 42 days follow a fixed list, easy to hard,
 * mixing the hand-written problems (problems.ts) with spatial edits made by
 * the judge's task generator (src/judge/generate.ts) from a seed fixed by the
 * day. After the list, every day is a harder generated edit. The same date
 * gives the same problem on every machine; only the date itself is local.
 */
import { PROBLEMS, type HandProblem } from './problems';
import { tryTask, HARD, type GenerateTaskOptions, type Op } from '../judge/generate';
import { encodeScene } from '../eval/scenes';
import type { Spec } from '../judge/spec';

export interface EditProblem {
  kind: 'edit';
  id: string;
  category: 'edit';
  title: string;
  level: number;
  /** The generator's instruction, in English. */
  text: string;
  start: string;
  /** The generator's answer: written by a program, not by a person or a model. */
  answer: string;
  spec: Spec;
}

export type DailyProblem = HandProblem | EditProblem;

interface EditSlot {
  edit: GenerateTaskOptions;
  level: number;
}
type Slot = string | EditSlot;

const E = (level: number, ops: readonly Op[], edits = 1, turned = false): EditSlot => ({ edit: { ops, edits, turned }, level });

/** The first six weeks. Strings are hand-written problem ids. */
export const SLOTS: Slot[] = [
  // week 1
  'sit-ball', 'snowman', 'holed-box', E(1, ['nudge']), 'traffic-light', 'fence', 'table',
  // week 2
  'walk-right', 'grid', 'move-box', E(2, ['on']), 'flower', 'bounce-x', 'bob',
  // week 3
  'pillars', 'gravity', E(2, ['fill']), 'sine-row', 'board-rock', 'jump', E(3, ['on', 'nudge', 'fill'], 2),
  // week 4
  'incoming', 'counter', 'windmill-still', E(3, ['match']), 'catch', 'spray', E(3, ['unhide']),
  // week 5
  'respawn', 'robot-still', E(4, ['turn', 'face'], 1, true), 'two-waves', 'flap', E(4, ['stack', 'swap', 'on'], 2), 'stairs',
  // week 6
  'two-balls', E(4, ['hide', 'nudge'], 2, true), 'surfer', E(5, HARD.ops, 2, true), E(5, HARD.ops, 3, true), E(5, ['restage'], 1, true), E(5, HARD.ops, 3, true),
];

export const FIRST_DAY = '2026-12-27';

/** Day number of a local date written YYYY-MM-DD: 1 on FIRST_DAY. */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [y0, m0, d0] = FIRST_DAY.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y0, m0 - 1, d0)) / 86_400_000) + 1;
}

/** The local date of day n. */
export function dateOf(n: number): string {
  const [y0, m0, d0] = FIRST_DAY.split('-').map(Number);
  return new Date(Date.UTC(y0, m0 - 1, d0 + n - 1)).toISOString().slice(0, 10);
}

/** Today's local date, YYYY-MM-DD. */
export function today(now = new Date()): string {
  const p = (x: number) => String(x).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const OP_TITLES: Record<string, string> = {
  on: '위에 올려 놓기', nudge: '옆으로 옮기기', fill: '크기 맞추기', match: '그림대로 옮기기', unhide: '가린 것 꺼내기',
  turn: '돌리기', face: '방향 맞추기', stack: '쌓기', swap: '자리 바꾸기', hide: '숨기기', restage: '그림대로 다시 놓기',
};

function editProblem(n: number, slot: EditSlot): EditProblem {
  // A seed fixed by the day; the generator throws away seeds whose edits don't fit, so try the next index.
  for (let i = 0; i < 200; i++) {
    const t = tryTask(10_000 + n, i, slot.edit);
    if (!t) continue;
    return {
      kind: 'edit', id: `edit-${n}`, category: 'edit', level: slot.level,
      title: t.ops.map((o) => OP_TITLES[o] ?? o).join(' + '),
      text: t.instruction,
      start: encodeScene(t.scene, 'decimal'),
      answer: encodeScene(t.solved, 'decimal'),
      spec: t.spec,
    };
  }
  throw new Error(`No edit task for day ${n}`);
}

/** The problem of day n (1 or more). */
export function problemOfDay(n: number): DailyProblem {
  if (n < 1) n = 1;
  const slot: Slot = SLOTS[n - 1] ?? E(5, HARD.ops, 2 + (n % 2), true);
  if (typeof slot !== 'string') return editProblem(n, slot);
  const p = PROBLEMS.find((q) => q.id === slot);
  if (!p) throw new Error(`Unknown problem '${slot}'`);
  return p;
}
