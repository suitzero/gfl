/**
 * The six benchmark tasks written as judge specs. Each spec says the same
 * thing as the task's hand-written check in tasks.ts; `gfl judge agree`
 * measures that the two give the same verdict on every recorded attempt.
 */
import { baseSpec } from '../judge/derive';
import type { Spec } from '../judge/spec';
import { MATCH_IOU } from './tasks';
import { CRATE_YARD, TABLE_ROOM } from './scenes';

export const TASK_SPECS: Record<string, Spec> = {
  'nudge-left': baseSpec(TABLE_ROOM, [
    { kind: 'screen-move', item: 'ball', dx: [-0.15, -0.02] },
    { kind: 'rests-on', item: 'ball', support: 'floor' },
    { kind: 'keep', item: 'ball', what: 'size' },
    { kind: 'keep-rest' },
  ]),
  'ball-on-table': baseSpec(TABLE_ROOM, [
    { kind: 'rests-on', item: 'ball', support: 'table' },
    { kind: 'over', item: 'ball', support: 'table', within: 0.75 },
    { kind: 'keep', item: 'ball', what: 'size' },
    { kind: 'keep-rest' },
  ]),
  'match-table': baseSpec(TABLE_ROOM, [{ kind: 'looks-like', iou: MATCH_IOU }]),
  'balloon-third': baseSpec(CRATE_YARD, [
    { kind: 'keep', item: 'balloon', what: 'place' },
    { kind: 'fill', item: 'balloon', range: [0.29, 0.38] },
    { kind: 'keep-rest' },
  ]),
  'box-on-crate': baseSpec(CRATE_YARD, [
    { kind: 'rests-on', item: 'box', support: 'crate' },
    { kind: 'over', item: 'box', support: 'crate', within: 0.8 },
    { kind: 'keep', item: 'box', what: 'size' },
    { kind: 'keep-rest' },
  ]),
  'match-yard': baseSpec(CRATE_YARD, [{ kind: 'looks-like', iou: MATCH_IOU }]),
};

/**
 * What the picture tasks should have asked for: the same picture, and every
 * object still standing on something. The picture alone cannot tell a box
 * moved toward the camera and shrunk from one left where it was.
 */
export const STRICT_SPECS: Record<string, Spec> = {
  'match-table': baseSpec(TABLE_ROOM, [
    { kind: 'looks-like', iou: MATCH_IOU },
    { kind: 'rests-on', item: 'cube', support: 'table' },
    { kind: 'keep-rest' },
  ]),
  'match-yard': baseSpec(CRATE_YARD, [
    { kind: 'looks-like', iou: MATCH_IOU },
    { kind: 'rests-on', item: 'balloon', support: 'crate' },
    { kind: 'rests-on', item: 'box', support: 'floor' },
    { kind: 'keep-rest' },
  ]),
};
