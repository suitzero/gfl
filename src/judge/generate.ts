/**
 * Edit tasks made by a program instead of a person: a random scene, one or
 * two random edits, the instruction in plain words, the reference answer and
 * the spec the judge grades with.
 *
 * Every task checks itself before it is kept: the judge must fail the start
 * and pass the reference answer. A task that does not (an edit that changes
 * nothing visible, an object pushed out of the picture) is thrown away and
 * the next seed is tried, so nobody has to look at the tasks one by one.
 */
import { makeRng, type Rng } from '../gfl/generate';
import { parseGFL } from '../gfl/parser';
import { COLOR_NAMES } from '../gfl/palette';
import { focalLength } from '../gfl/camera';
import type { Vec3 } from '../gfl/surreal';
import { screenPoint } from '../eval/geometry';
import { clone, encodeScene, moveObject, verticalExtent, type SceneObject, type SceneSpec } from '../eval/scenes';
import { judge } from './judge';
import { baseSpec } from './derive';
import type { Clause, Spec } from './spec';

export const OPS = ['on', 'nudge', 'fill', 'match', 'unhide'] as const;
export type Op = (typeof OPS)[number];

export interface GeneratedTask {
  id: string;
  ops: Op[];
  kind: 'edit' | 'match';
  scene: SceneSpec;
  solved: SceneSpec;
  instruction: string;
  spec: Spec;
}

const COLORS = COLOR_NAMES.filter((c) => c !== 'black');
const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
const range = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo);
const round = (x: number) => Math.round(x * 1000) / 1000;
const roundVec = (v: readonly number[]) => v.map(round) as Vec3;

export const nameOf = (o: SceneObject) => `${o.color.replace('-', ' ')} ${o.parts[0].shape === 'sphere' ? 'ball' : 'box'}`;
const halfXZ = (o: SceneObject): [number, number] => {
  const s = o.parts[0].size;
  return typeof s === 'number' ? [s, s] : [s[0], s[2]];
};
const center = (o: SceneObject) => o.parts[0].center;
const radiusXZ = (o: SceneObject) => Math.hypot(...halfXZ(o));

function freeSpot(scene: SceneSpec, o: SceneObject, x: number, z: number, ignore: SceneObject[] = []): boolean {
  const S = scene.frameHalf;
  if (Math.abs(x) > 0.95 * S || Math.abs(z) > 0.95 * S) return false;
  return scene.objects.every((p) => p === o || ignore.includes(p) || p.restsOn !== 'floor'
    || Math.hypot(center(p)[0] - x, center(p)[2] - z) > radiusXZ(p) + radiusXZ(o) + 0.08 * S);
}

function setFloorPlace(scene: SceneSpec, o: SceneObject, x: number, z: number): void {
  const [lo] = verticalExtent(o);
  moveObject(o, [x - center(o)[0], scene.floor.y - lo, z - center(o)[2]]);
  o.parts[0].center = roundVec(o.parts[0].center);
  o.restsOn = 'floor';
}

const inView = (scene: SceneSpec, p: Vec3, margin = 0.08) => {
  const [x, y] = screenPoint(scene.camera, p);
  return x > margin && x < 1 - margin && y > margin && y < 1 - margin;
};

/** A random scene: a floor, three to five objects standing on it, sometimes a floating ball, and a camera that sees them all. */
export function randomScene(rng: Rng, id: string): SceneSpec {
  for (;;) {
    const S = pick(rng, [1, 2, 3, 4]);
    const az = range(rng, -1, 1);
    const dist = S * range(rng, 2.2, 2.8);
    const height = S * range(rng, 0.4, 1.2);
    const floorColor = pick(rng, ['dark-green', 'light-gray', 'dark-gray', 'lavender', 'peach']);
    const scene: SceneSpec = {
      id,
      camera: { position: roundVec([Math.sin(az) * dist, height, Math.cos(az) * dist]), fov: Math.round(range(rng, 40, 55)) },
      floor: { y: round(-0.6 * S), color: floorColor },
      frameHalf: S,
      objects: [],
    };
    const colors = COLORS.filter((c) => c !== floorColor).sort(() => rng() - 0.5);
    const n = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const box = k === 0 || rng() < 0.5;
      const color = colors[k];
      const o: SceneObject = {
        id: `${color}-${box ? 'box' : 'ball'}`,
        color,
        parts: [box
          ? { shape: 'box', center: [0, 0, 0], size: roundVec([range(rng, 0.15, 0.35), range(rng, 0.1, 0.3), range(rng, 0.15, 0.35)].map((x) => x * S)) }
          : { shape: 'sphere', center: [0, 0, 0], size: round(range(rng, 0.1, 0.22) * S) }],
        restsOn: 'floor',
      };
      let placed = false;
      for (let tries = 0; tries < 40 && !placed; tries++) {
        const x = range(rng, -0.8, 0.8) * S;
        const z = range(rng, -0.8, 0.8) * S;
        if (freeSpot(scene, o, x, z)) {
          setFloorPlace(scene, o, x, z);
          scene.objects.push(o);
          placed = true;
        }
      }
    }
    if (rng() < 0.5) {
      const color = colors[n];
      scene.objects.push({
        id: `${color}-ball`, color,
        parts: [{ shape: 'sphere', center: roundVec([range(rng, -0.5, 0.5) * S, range(rng, 0.3, 0.7) * S, range(rng, -0.5, 0.5) * S]), size: round(range(rng, 0.08, 0.15) * S) }],
      });
    }
    if (scene.objects.length >= 3 && scene.objects.every((o) => inView(scene, center(o)))) return scene;
  }
}

interface Edit {
  /** Changes `solved` in place; returns the sentence and clauses, or null when this edit does not fit the scene. */
  apply(rng: Rng, scene: SceneSpec, solved: SceneSpec, used: Set<string>): { text: string; clauses: Clause[] } | null;
}

const byId = (s: SceneSpec, id: string) => s.objects.find((o) => o.id === id)!;
const free = (s: SceneSpec, used: Set<string>, filter: (o: SceneObject) => boolean) => s.objects.filter((o) => !used.has(o.id) && filter(o));

const EDITS: Record<Op, Edit> = {
  on: {
    apply(rng, _scene, solved, used) {
      const supports = free(solved, used, (o) => o.parts[0].shape === 'box' && o.restsOn === 'floor');
      for (const support of supports.sort(() => rng() - 0.5)) {
        const [sx, sz] = halfXZ(support);
        const items = free(solved, used, (o) => o !== support && o.restsOn === 'floor'
          && halfXZ(o)[0] < 0.8 * sx && halfXZ(o)[1] < 0.8 * sz && !solved.objects.some((p) => p.restsOn === o.id));
        if (!items.length) continue;
        const item = pick(rng, items);
        const [lo] = verticalExtent(item);
        const top = verticalExtent(support)[1];
        const c = center(support);
        moveObject(item, [c[0] - center(item)[0], top - lo, c[2] - center(item)[2]]);
        item.parts[0].center = roundVec(item.parts[0].center);
        item.restsOn = support.id;
        used.add(item.id).add(support.id);
        return {
          text: `Put the ${nameOf(item)} on top of the ${nameOf(support)}, resting on it (touching, not floating or sunk into it), near the middle of its top.`,
          clauses: [
            { kind: 'rests-on', item: item.id, support: support.id },
            { kind: 'over', item: item.id, support: support.id, within: 0.75 },
            { kind: 'keep', item: item.id, what: 'size' },
          ],
        };
      }
      return null;
    },
  },
  nudge: {
    apply(rng, _scene, solved, used) {
      const items = free(solved, used, (o) => o.restsOn === 'floor' && !solved.objects.some((p) => p.restsOn === o.id));
      for (const item of items.sort(() => rng() - 0.5)) {
        const sign = rng() < 0.5 ? -1 : 1;
        // Step along the floor, at right angles to the view, until the center has moved 8% of the picture.
        const cam = solved.camera.position;
        const right: Vec3 = [cam[2], 0, -cam[0]];
        const len = Math.hypot(right[0], right[2]);
        const c = center(item);
        const x0 = screenPoint(solved.camera, c)[0];
        let step = 0;
        for (let t = 0.01; t < 2; t += 0.01) {
          const p: Vec3 = [c[0] + (sign * t * solved.frameHalf * right[0]) / len, c[1], c[2] + (sign * t * solved.frameHalf * right[2]) / len];
          if (Math.abs(screenPoint(solved.camera, p)[0] - x0) >= 0.08) { step = t; break; }
        }
        if (!step) continue;
        const nx = c[0] + (sign * step * solved.frameHalf * right[0]) / len;
        const nz = c[2] + (sign * step * solved.frameHalf * right[2]) / len;
        if (!freeSpot(solved, item, nx, nz)) continue;
        setFloorPlace(solved, item, nx, nz);
        if (!inView(solved, center(item))) { setFloorPlace(solved, item, c[0], c[2]); continue; }
        used.add(item.id);
        return {
          text: `Move the ${nameOf(item)} a little to the ${sign < 0 ? 'left' : 'right'} in the picture, keeping it on the floor.`,
          clauses: [
            { kind: 'screen-move', item: item.id, dx: sign < 0 ? [-0.15, -0.02] : [0.02, 0.15] },
            { kind: 'rests-on', item: item.id, support: 'floor' },
            { kind: 'keep', item: item.id, what: 'size' },
          ],
        };
      }
      return null;
    },
  },
  fill: {
    apply(rng, _scene, solved, used) {
      const items = free(solved, used, (o) => o.parts[0].shape === 'sphere' && o.restsOn === undefined);
      if (!items.length) return null;
      const item = items[0];
      const [frac, words] = pick(rng, [[0.2, 'a fifth'], [0.25, 'a quarter'], [1 / 3, 'a third'], [0.4, 'two fifths']] as const);
      const d = Math.hypot(...center(item).map((x, a) => x - solved.camera.position[a]));
      item.parts[0].size = round((frac * d) / (2 * focalLength(solved.camera.fov)));
      used.add(item.id);
      return {
        text: `Change the size of the ${nameOf(item)} so that it fills about ${words} of the picture height, keeping its center where it is.`,
        clauses: [
          { kind: 'keep', item: item.id, what: 'place' },
          { kind: 'fill', item: item.id, range: [round(frac * 0.87), round(frac * 1.14)] },
        ],
      };
    },
  },
  match: {
    apply(rng, _scene, solved, used) {
      const items = free(solved, used, (o) => o.restsOn === 'floor' && !solved.objects.some((p) => p.restsOn === o.id));
      const count = Math.min(items.length, 1 + Math.floor(rng() * 2));
      const moved: SceneObject[] = [];
      for (const item of items.sort(() => rng() - 0.5).slice(0, count)) {
        for (let tries = 0; tries < 40; tries++) {
          const x = range(rng, -0.8, 0.8) * solved.frameHalf;
          const z = range(rng, -0.8, 0.8) * solved.frameHalf;
          const away = Math.hypot(x - center(item)[0], z - center(item)[2]) > 0.4 * solved.frameHalf;
          if (away && freeSpot(solved, item, x, z)) {
            const before = clone(item);
            setFloorPlace(solved, item, x, z);
            if (inView(solved, center(item))) { moved.push(item); break; }
            Object.assign(item, before);
          }
        }
      }
      if (!moved.length) return null;
      for (const o of moved) used.add(o.id);
      return {
        text: 'target.png is a picture of how the scene should look. Move objects so that the picture matches target.png. '
          + 'Objects that stand on the floor stay standing on it, sizes, colors and the camera are the same.',
        clauses: [
          { kind: 'looks-like', iou: 0.8 },
          ...moved.map((o): Clause => ({ kind: 'rests-on', item: o.id, support: 'floor' })),
        ],
      };
    },
  },
  unhide: {
    apply(rng, scene, solved, used) {
      // Put a box between the camera and an object so that it hides most of it; the task is to bring the object out.
      const blockers = free(solved, used, (o) => o.parts[0].shape === 'box' && o.restsOn === 'floor' && !solved.objects.some((p) => p.restsOn === o.id));
      for (const blocker of blockers.sort(() => rng() - 0.5)) {
        const items = free(solved, used, (o) => o !== blocker && o.restsOn === 'floor' && !solved.objects.some((p) => p.restsOn === o.id)
          && verticalExtent(o)[1] - verticalExtent(o)[0] <= verticalExtent(blocker)[1] - verticalExtent(blocker)[0] + 1e-9
          && radiusXZ(o) <= 0.9 * Math.min(...halfXZ(blocker)) * Math.SQRT2);
        if (!items.length) continue;
        const item = pick(rng, items);
        const cam = solved.camera.position;
        const c = center(item);
        const toward = [cam[0] - c[0], cam[2] - c[2]];
        const len = Math.hypot(toward[0], toward[1]);
        const gap = radiusXZ(item) + radiusXZ(blocker) + 0.05 * solved.frameHalf;
        // Both scene and solved start with the blocker in front of the item.
        for (const s of [scene, solved]) setFloorPlace(s, byId(s, blocker.id), c[0] + (toward[0] / len) * gap, c[2] + (toward[1] / len) * gap);
        const right: Vec3 = [cam[2], 0, -cam[0]];
        const rl = Math.hypot(right[0], right[2]);
        const sign = rng() < 0.5 ? -1 : 1;
        const shift = 2.2 * (radiusXZ(item) + radiusXZ(blocker));
        const nx = c[0] + (sign * shift * right[0]) / rl;
        const nz = c[2] + (sign * shift * right[2]) / rl;
        if (!freeSpot(solved, item, nx, nz, [blocker])) continue;
        setFloorPlace(solved, item, nx, nz);
        if (!inView(solved, center(item))) continue;
        used.add(item.id).add(blocker.id);
        return {
          text: `The ${nameOf(item)} is hidden behind the ${nameOf(blocker)}. Move the ${nameOf(item)} along the floor so that it can be seen whole in the picture.`,
          clauses: [
            { kind: 'visible', item: item.id, min: 0.9 },
            { kind: 'in-view', item: item.id },
            { kind: 'rests-on', item: item.id, support: 'floor' },
            { kind: 'keep', item: item.id, what: 'size' },
          ],
        };
      }
      return null;
    },
  },
};

export interface GenerateTaskOptions {
  /** One or two edits per task. */
  edits?: number;
  /** Only these edits. */
  ops?: readonly Op[];
}

/** Makes one task from a seed, or null when the drawn edits do not fit the drawn scene or the task fails its own check. */
export function tryTask(seed: number, index: number, opts: GenerateTaskOptions = {}): GeneratedTask | null {
  const r = attemptTask(seed, index, opts);
  return typeof r === 'string' ? null : r;
}

/** Like tryTask, but says why a seed gave no task. */
export function attemptTask(seed: number, index: number, opts: GenerateTaskOptions = {}): GeneratedTask | 'no-fit' | 'self-check' {
  const rng = makeRng(seed, index);
  const id = `gen-${seed}-${index}`;
  const scene = randomScene(rng, id);
  const solved = clone(scene);
  const used = new Set<string>();
  const ops: Op[] = [];
  const texts: string[] = [];
  const clauses: Clause[] = [];
  const allowed = opts.ops ?? OPS;
  const count = opts.edits ?? 1;
  // A picture to match already says everything, so it is never combined with another edit.
  const first = pick(rng, allowed);
  const order: Op[] = first === 'match' || count === 1 ? [first] : [first, pick(rng, allowed.filter((o) => o !== 'match' && o !== first))];
  for (const op of order) {
    const r = EDITS[op].apply(rng, scene, solved, used);
    if (!r) return 'no-fit';
    ops.push(op);
    texts.push(r.text);
    clauses.push(...r.clauses);
  }
  clauses.push({ kind: 'keep-rest' });
  const spec = baseSpec(scene, clauses);
  const instruction = `${texts.join(' ')} ${ops.includes('match') ? '' : 'Keep the sizes of objects unless asked, and leave everything else as it is.'}`.trim();
  const task: GeneratedTask = { id, ops, kind: ops.includes('match') ? 'match' : 'edit', scene, solved, instruction, spec };
  return selfCheck(task) ? task : 'self-check';
}

/** The judge fails the start and passes the reference answer. */
export function selfCheck(task: GeneratedTask): boolean {
  const initial = parseGFL(encodeScene(task.scene, 'decimal'));
  const target = parseGFL(encodeScene(task.solved, 'decimal'));
  const ctx = { initial, target };
  return !judge(task.spec, initial, ctx).pass && judge(task.spec, target, ctx).pass;
}

export interface Suite {
  tasks: GeneratedTask[];
  /** Seeds tried, including the ones thrown away. */
  tried: number;
  rejected: number;
  /** Seeds whose drawn edit had nothing in the scene to act on. */
  noFit: number;
  /** Seeds whose task the judge did not fail at the start or pass at the reference. */
  failedSelfCheck: number;
}

/** The first n tasks from a seed that pass their own check. */
export function generateSuite(seed: number, n: number, opts: GenerateTaskOptions = {}): Suite {
  const tasks: GeneratedTask[] = [];
  let index = 0;
  let noFit = 0;
  let failedSelfCheck = 0;
  while (tasks.length < n) {
    const t = attemptTask(seed, index++, opts);
    if (t === 'no-fit') noFit++;
    else if (t === 'self-check') failedSelfCheck++;
    else tasks.push(t);
    if (index > n * 50) throw new Error('The generator keeps failing; something is wrong with it');
  }
  return { tasks, tried: index, rejected: noFit + failedSelfCheck, noFit, failedSelfCheck };
}
