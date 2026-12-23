/**
 * Scenes for the edit benchmark, kept as plain data and written out in each
 * number representation. The same scene in four spellings is what lets the
 * benchmark compare representations and nothing else.
 */
import { parseGFL } from '../gfl/parser';
import { compactProgram } from '../gfl/compact';
import type { Vec3 } from '../gfl/surreal';

export interface Part {
  shape: 'sphere' | 'box';
  center: Vec3;
  /** Radius for a sphere, half extents for a box. */
  size: number | Vec3;
  /** A box turned about the vertical through its center, in radians, counter-clockwise seen from above. */
  yaw?: number;
}

export interface SceneObject {
  id: string;
  /** Palette color. Each object has its own, so checks can find it in the AST and in a render. */
  color: string;
  parts: Part[];
  /** What it stands on: 'floor' or another object's id. Only the relational spelling writes this down. */
  restsOn?: string;
}

export interface SceneSpec {
  id: string;
  camera: { position: Vec3; fov: number };
  floor: { y: number; color: string };
  objects: SceneObject[];
  /** Half size of the frame that frame-relative spellings measure in. */
  frameHalf: number;
}

export const REPRESENTATIONS = ['decimal', 'frame-decimal', 'tree', 'relational'] as const;
export type Representation = (typeof REPRESENTATIONS)[number];

export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Lowest and highest y of an object. */
export function verticalExtent(object: SceneObject): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of object.parts) {
    const h = typeof p.size === 'number' ? p.size : p.size[1];
    lo = Math.min(lo, p.center[1] - h);
    hi = Math.max(hi, p.center[1] + h);
  }
  return [lo, hi];
}

/** Moves every part of an object by the same offset. */
export function moveObject(object: SceneObject, offset: Vec3): void {
  for (const p of object.parts) p.center = p.center.map((c, a) => c + offset[a]) as Vec3;
}

export const objectById = (scene: SceneSpec, id: string): SceneObject => {
  const o = scene.objects.find((x) => x.id === id);
  if (!o) throw new Error(`No object '${id}' in scene '${scene.id}'`);
  return o;
};

/** Top of whatever an object rests on. */
export function supportTop(scene: SceneSpec, support: string): number {
  return support === 'floor' ? scene.floor.y : verticalExtent(objectById(scene, support))[1];
}

// ---------------------------------------------------------------------------
// The scenes

const tableParts: Part[] = [
  { shape: 'box', center: [0, 0, 0], size: [1.2, 0.08, 0.7] },
  ...[[-1.05, -0.6], [1.05, -0.6], [-1.05, 0.6], [1.05, 0.6]].map(([x, z]): Part => (
    { shape: 'box', center: [x, -0.54, z], size: [0.06, 0.46, 0.06] }
  )),
];

/** A table with a ball and a cube on the floor. World units around 1. */
export const TABLE_ROOM: SceneSpec = {
  id: 'table-room',
  camera: { position: [0, 1.3, 4.25], fov: 50 },
  floor: { y: -1, color: 'dark-green' },
  frameHalf: 2,
  objects: [
    { id: 'table', color: 'brown', parts: tableParts, restsOn: 'floor' },
    { id: 'ball', color: 'red', parts: [{ shape: 'sphere', center: [-1.1, -0.7, 0.9], size: 0.3 }], restsOn: 'floor' },
    { id: 'cube', color: 'blue', parts: [{ shape: 'box', center: [1.6, -0.75, 0.6], size: [0.25, 0.25, 0.25] }], restsOn: 'floor' },
  ],
};

/** Two crates and a balloon, at a larger world scale (units around 3). */
export const CRATE_YARD: SceneSpec = {
  id: 'crate-yard',
  camera: { position: [4, 3, 8], fov: 45 },
  floor: { y: -3, color: 'light-gray' },
  frameHalf: 4,
  objects: [
    { id: 'crate', color: 'dark-blue', parts: [{ shape: 'box', center: [-2, -1.5, 0], size: [1.5, 1.5, 1.5] }], restsOn: 'floor' },
    { id: 'box', color: 'orange', parts: [{ shape: 'box', center: [2.2, -2.4, -0.5], size: [0.6, 0.6, 0.6] }], restsOn: 'floor' },
    { id: 'balloon', color: 'pink', parts: [{ shape: 'sphere', center: [1.5, 1.8, -1.5], size: 0.5 }] },
  ],
};

export const SCENES: Record<string, SceneSpec> = { [TABLE_ROOM.id]: TABLE_ROOM, [CRATE_YARD.id]: CRATE_YARD };

// ---------------------------------------------------------------------------
// Spellings

const round = (x: number, digits: number) => {
  const r = Math.round(x * 10 ** digits) / 10 ** digits;
  return Object.is(r, -0) ? 0 : r;
};
const num = (x: number) => String(round(x, 3));
const vec = (v: readonly number[]) => `[${v.map(num).join(' ')}]`;
/** `~0.6`: a frame-relative decimal; it always has a point. */
const frameNum = (x: number, half: number) => {
  const s = String(round(x / half, 3));
  return `~${s.includes('.') ? s : `${s}.0`}`;
};
const frameVec = (v: readonly number[], half: number) => `[${v.map((c) => frameNum(c, half)).join(' ')}]`;

interface Writer {
  len(x: number): string;
  place(v: Vec3): string;
  size(v: Vec3): string;
}

function partSource(p: Part, w: Writer): string {
  const { center } = p;
  if (p.shape === 'sphere') return `(sphere :radius ${w.len(p.size as number)} :center ${w.place(center)})`;
  const box = `(box :size ${w.size(p.size as Vec3)})`;
  return p.yaw ? `(translate :offset ${w.place(center)} (rotate :axis [0 1 0] :angle ${num(p.yaw)} ${box}))` : `(translate :offset ${w.place(center)} ${box})`;
}

function objectSource(o: SceneObject, w: Writer, indent: string, onSupport = false): string {
  // Under (on ...) a whole object is lifted as one piece, so its own y does not matter. Write it
  // with its lowest point at y = 0, which keeps the parts' heights relative to each other.
  let parts = o.parts;
  if (onSupport) {
    const [lo] = verticalExtent(o);
    parts = o.parts.map((p) => ({ ...p, center: [p.center[0], p.center[1] - lo, p.center[2]] as Vec3 }));
  }
  const body = parts.length === 1
    ? partSource(parts[0], w)
    : `(union\n${parts.map((p) => `${indent}    ${partSource(p, w)}`).join('\n')})`;
  return `(material :color "${o.color}" ${body})`;
}

const floorSource = (scene: SceneSpec, w: Writer) => `(material :color "${scene.floor.color}" (plane :offset ${w.len(-scene.floor.y)}))`;

function plainSource(scene: SceneSpec, w: Writer): string {
  const lines = [
    `(scene`,
    `  (camera :position ${vec(scene.camera.position)} :fov ${num(scene.camera.fov)})`,
    `  ${floorSource(scene, w)}`,
    ...scene.objects.map((o) => `  ${objectSource(o, w, '  ')}`),
  ];
  return `${lines.join('\n')})`;
}

const decimalWriter: Writer = { len: num, place: vec, size: vec };

/** Relational: every object that rests on something is written inside (on support ...). */
function relationalSource(scene: SceneSpec): string {
  const w = decimalWriter;
  const restingOn = (support: string) => scene.objects.filter((o) => o.restsOn === support);
  const tree = (o: SceneObject, indent: string): string => {
    const own = objectSource(o, w, indent, o.restsOn !== undefined);
    const above = restingOn(o.id);
    if (!above.length) return own;
    return `(on ${own}\n${above.map((a) => `${indent}    ${tree(a, `${indent}    `)}`).join('\n')})`;
  };
  const free = scene.objects.filter((o) => o.restsOn === undefined).map((o) => `  ${tree(o, '  ')}`);
  const onFloor = restingOn('floor');
  const floor = onFloor.length
    ? `  (on ${floorSource(scene, w)}\n${onFloor.map((o) => `    ${tree(o, '    ')}`).join('\n')})`
    : `  ${floorSource(scene, w)}`;
  return [
    `(scene`,
    `  (camera :position ${vec(scene.camera.position)} :fov ${num(scene.camera.fov)})`,
    floor,
    ...free,
  ].join('\n') + ')';
}

/** Picture height the tree spelling is made precise for. Its literals hold up to half a pixel at this size. */
export const TREE_SIZE = 128;

export function encodeScene(scene: SceneSpec, rep: Representation): string {
  switch (rep) {
    case 'decimal':
      return plainSource(scene, decimalWriter);
    case 'frame-decimal': {
      const h = scene.frameHalf;
      const w: Writer = { len: (x) => frameNum(x, h), place: (v) => frameVec(v, h), size: (v) => frameVec(v, h) };
      return `(frame :size ${num(h)}\n${plainSource(scene, w)})`;
    }
    case 'tree':
      return compactProgram(parseGFL(plainSource(scene, decimalWriter)), { size: TREE_SIZE }).source;
    case 'relational':
      return relationalSource(scene);
  }
}
