/**
 * Edit tasks and their checks. A check reads the edited program the way the
 * compiler does (every spelling compiles to the same AST), so a task passes
 * or fails on what the scene is, not on how it is written.
 */
import type { ASTNode } from '../gfl/types';
import type { Vec3 } from '../gfl/surreal';
import { focalLength } from '../gfl/camera';
import { maskIoU, materialMask, paletteIndex, rowFraction, sceneGeometry, screenPoint, type SceneGeometry } from './geometry';
import { CRATE_YARD, TABLE_ROOM, clone, moveObject, objectById, supportTop, verticalExtent, type SceneSpec } from './scenes';

export interface CheckResult {
  pass: boolean;
  /** Why it failed, for the benchmark's own logs. Agents only see PASS or FAIL. */
  reasons: string[];
}

export interface Task {
  id: string;
  scene: SceneSpec;
  /** What the agent is asked, in plain words. */
  instruction: string;
  /** 'match' tasks come with a target picture. */
  kind: 'edit' | 'match';
  /** The scene after a correct edit. For 'match' tasks this is the hidden target. */
  solve(scene: SceneSpec): SceneSpec;
  check(edited: ASTNode, initial: ASTNode, target: ASTNode): CheckResult;
}

/** Picture size the image checks render at. */
export const CHECK_SIZE = 96;
/** Lowest overlap per color that counts as matching the target picture. */
export const MATCH_IOU = 0.8;

/** Focal length in picture heights for a vertical field of view in degrees. */
export const focalOf = focalLength;

const dist = (a: Vec3, b: Vec3) => Math.hypot(...a.map((x, i) => x - b[i]));

class Checker {
  readonly reasons: string[] = [];
  readonly edited: SceneGeometry;
  readonly initial: SceneGeometry;
  readonly posTol: number;
  readonly scene: SceneSpec;

  constructor(edited: ASTNode, initial: ASTNode, scene: SceneSpec) {
    this.scene = scene;
    this.edited = sceneGeometry(edited);
    this.initial = sceneGeometry(initial);
    this.posTol = 0.02 * scene.frameHalf;
  }

  expect(ok: boolean, reason: string): boolean {
    if (!ok) this.reasons.push(reason);
    return ok;
  }

  object(id: string) {
    const color = objectById(this.scene, id).color;
    const now = this.edited.objects.get(color);
    const before = this.initial.objects.get(color)!;
    if (!this.expect(!!now && now.known, `${id}: missing or no longer measurable`)) return null;
    return { now: now!, before };
  }

  sameSize(id: string, tolerance = 0.06): void {
    const o = this.object(id);
    if (!o) return;
    const ok = o.now.size.every((s, a) => Math.abs(s - o.before.size[a]) <= tolerance * o.before.size[a] + 1e-9);
    this.expect(ok, `${id}: size changed from ${fmt(o.before.size)} to ${fmt(o.now.size)}`);
  }

  /** Everything except the named objects is where it was. */
  othersUnchanged(...moved: string[]): void {
    for (const o of this.scene.objects) {
      if (moved.includes(o.id)) continue;
      const g = this.object(o.id);
      if (!g) continue;
      this.expect(dist(g.now.center, g.before.center) <= this.posTol, `${o.id} moved`);
      this.sameSize(o.id);
    }
    const floor = this.edited.floors.get(this.scene.floor.color);
    this.expect(floor !== undefined && Math.abs(floor - this.scene.floor.y) <= this.posTol, 'floor moved');
    this.expect(dist(this.edited.camera.position, this.initial.camera.position) < 1e-6
      && this.edited.camera.fov === this.initial.camera.fov, 'camera changed');
  }

  restsOn(id: string, support: 'floor' | string): void {
    const o = this.object(id);
    if (!o) return;
    const top = support === 'floor'
      ? this.edited.floors.get(this.scene.floor.color) ?? NaN
      : this.edited.objects.get(objectById(this.scene, support).color)?.bounds.max[1] ?? NaN;
    const gap = o.now.bounds.min[1] - top;
    this.expect(Math.abs(gap) <= this.posTol, `${id}: ${gap.toFixed(3)} above ${support} (tolerance ${this.posTol})`);
  }

  result(): CheckResult {
    return { pass: this.reasons.length === 0, reasons: this.reasons };
  }
}

const fmt = (v: readonly number[]) => `[${v.map((x) => x.toFixed(3)).join(' ')}]`;

function matchCheck(scene: SceneSpec) {
  return (edited: ASTNode, _initial: ASTNode, target: ASTNode): CheckResult => {
    const a = materialMask(edited, CHECK_SIZE);
    const b = materialMask(target, CHECK_SIZE);
    const reasons: string[] = [];
    for (const color of [scene.floor.color, ...scene.objects.map((o) => o.color)]) {
      const iou = maskIoU(a, b, paletteIndex(color));
      if (iou < MATCH_IOU) reasons.push(`${color}: overlap ${iou.toFixed(2)} < ${MATCH_IOU}`);
    }
    return { pass: reasons.length === 0, reasons };
  };
}

/** Puts an object on top of a support, centered on the support's footprint at an offset. */
function placeOn(scene: SceneSpec, id: string, support: string, xz: [number, number]): void {
  const o = objectById(scene, id);
  const [lo] = verticalExtent(o);
  const c = o.parts[0].center;
  moveObject(o, [xz[0] - c[0], supportTop(scene, support) - lo, xz[1] - c[2]]);
  o.restsOn = support;
}

export const TASKS: Task[] = [
  {
    id: 'nudge-left',
    scene: TABLE_ROOM,
    kind: 'edit',
    instruction: 'Move the red ball a little to the left in the picture. Keep it on the floor and the same size, '
      + 'and leave everything else as it is.',
    solve(scene) {
      const s = clone(scene);
      moveObject(objectById(s, 'ball'), [-0.3, 0, 0]);
      return s;
    },
    check(edited, initial) {
      const c = new Checker(edited, initial, TABLE_ROOM);
      const ball = c.object('ball');
      if (ball) {
        const dx = screenPoint(c.edited.camera, ball.now.center)[0] - screenPoint(c.initial.camera, ball.before.center)[0];
        c.expect(dx <= -0.02 && dx >= -0.15, `ball moved ${dx.toFixed(3)} of the picture width (want -0.15 to -0.02)`);
      }
      c.restsOn('ball', 'floor');
      c.sameSize('ball');
      c.othersUnchanged('ball');
      return c.result();
    },
  },
  {
    id: 'ball-on-table',
    scene: TABLE_ROOM,
    kind: 'edit',
    instruction: 'Put the red ball on top of the table, resting on the tabletop (touching it, not floating or sunk '
      + 'into it), somewhere near the middle of the tabletop. Keep its size and leave everything else as it is.',
    solve(scene) {
      const s = clone(scene);
      placeOn(s, 'ball', 'table', [0, 0]);
      return s;
    },
    check(edited, initial) {
      const c = new Checker(edited, initial, TABLE_ROOM);
      c.restsOn('ball', 'table');
      const ball = c.object('ball');
      const table = c.object('table');
      if (ball && table) {
        const [dx, , dz] = ball.now.center.map((x, a) => x - table.now.center[a]);
        c.expect(Math.abs(dx) <= 0.75 * 1.2 && Math.abs(dz) <= 0.75 * 0.7, `ball is ${fmt([dx, 0, dz])} from the table's middle`);
      }
      c.sameSize('ball');
      c.othersUnchanged('ball');
      return c.result();
    },
  },
  {
    id: 'match-table',
    scene: TABLE_ROOM,
    kind: 'match',
    instruction: 'target.png is a picture of how the scene should look. Change the scene so that its picture matches '
      + 'target.png. Only objects moved or changed size; colors and the camera are the same.',
    solve(scene) {
      const s = clone(scene);
      const cube = objectById(s, 'cube');
      cube.parts[0].size = [0.35, 0.35, 0.35];
      placeOn(s, 'cube', 'table', [0.6, -0.2]);
      return s;
    },
    check: matchCheck(TABLE_ROOM),
  },
  {
    id: 'balloon-third',
    scene: CRATE_YARD,
    kind: 'edit',
    instruction: 'Make the pink balloon bigger so that it fills about one third of the picture height. Keep its center '
      + 'where it is and leave everything else as it is.',
    solve(scene) {
      const s = clone(scene);
      const balloon = objectById(s, 'balloon');
      const { position } = s.camera;
      const d = Math.hypot(...balloon.parts[0].center.map((c, a) => c - position[a]));
      balloon.parts[0].size = d / (6 * focalOf(s.camera.fov));
      return s;
    },
    check(edited, initial) {
      const c = new Checker(edited, initial, CRATE_YARD);
      const balloon = c.object('balloon');
      if (balloon) {
        c.expect(dist(balloon.now.center, balloon.before.center) <= c.posTol, 'balloon center moved');
        const rows = rowFraction(materialMask(edited, CHECK_SIZE), CHECK_SIZE, paletteIndex('pink'));
        c.expect(rows >= 0.29 && rows <= 0.38, `balloon fills ${rows.toFixed(3)} of the picture height (want 0.29 to 0.38)`);
      }
      c.othersUnchanged('balloon');
      return c.result();
    },
  },
  {
    id: 'box-on-crate',
    scene: CRATE_YARD,
    kind: 'edit',
    instruction: 'Put the orange box on top of the big dark blue crate, resting on it (touching, not floating or sunk '
      + 'into it). Keep its size and leave everything else as it is.',
    solve(scene) {
      const s = clone(scene);
      placeOn(s, 'box', 'crate', [-2, 0]);
      return s;
    },
    check(edited, initial) {
      const c = new Checker(edited, initial, CRATE_YARD);
      c.restsOn('box', 'crate');
      const box = c.object('box');
      const crate = c.object('crate');
      if (box && crate) {
        const [dx, , dz] = box.now.center.map((x, a) => x - crate.now.center[a]);
        c.expect(Math.abs(dx) <= 1.2 && Math.abs(dz) <= 1.2, `box is ${fmt([dx, 0, dz])} from the crate's middle`);
      }
      c.sameSize('box');
      c.othersUnchanged('box');
      return c.result();
    },
  },
  {
    id: 'match-yard',
    scene: CRATE_YARD,
    kind: 'match',
    instruction: 'target.png is a picture of how the scene should look. Change the scene so that its picture matches '
      + 'target.png. Only objects moved or changed size; colors and the camera are the same.',
    solve(scene) {
      const s = clone(scene);
      placeOn(s, 'balloon', 'crate', [-2, 0]);
      moveObject(objectById(s, 'box'), [-1.4, 0, 1.5]);
      return s;
    },
    check: matchCheck(CRATE_YARD),
  },
];

export const taskById = (id: string): Task => {
  const t = TASKS.find((x) => x.id === id);
  if (!t) throw new Error(`No task '${id}'`);
  return t;
};
