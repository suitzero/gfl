/**
 * What a checker needs to know about an edited scene, whatever spelling it
 * came in: where each colored object is, how big it is, and how it lands in
 * the camera's picture.
 */
import type { ASTNode } from '../gfl/types';
import { bounds, boundsCenter, boundsSize, type Bounds } from '../gfl/bounds';
import { getParam } from '../gfl/schema';
import { cameraBasis, renderFrame } from '../gfl/cpuRender';
import { colorToPaletteIndex } from '../gfl/palette';
import type { Vec3 } from '../gfl/surreal';
import { dot, normalize, rotateAxis } from '../gfl/interpreter';

export interface ObjectGeometry {
  /** World axis-aligned bounds. */
  bounds: Bounds;
  center: Vec3;
  /**
   * Full extents in the object's own frame (the frame of its first part). For
   * an object that is not turned this is the size of its world bounds; for a
   * turned box it is the box's own width, height and depth.
   */
  size: Vec3;
  /** Columns are the object's own x, y and z axes in world space (a rotation). */
  frame: [Vec3, Vec3, Vec3];
  /** Turn about the vertical, in radians, counter-clockwise seen from above (0 when not turned). */
  yaw: number;
  /** Angle between the object's own up axis and the world's, in radians: 0 for anything standing upright. */
  tilt: number;
  /** True when every part is a sphere, so turning it changes nothing. */
  round: boolean;
  /** False when a repetition, a mirror or a non-constant transform makes the bounds unknown. */
  known: boolean;
}

export interface SceneGeometry {
  camera: { position: Vec3; fov: number };
  /** Objects by color name (or the JSON of an [r g b] color). */
  objects: Map<string, ObjectGeometry>;
  /** Heights of horizontal floor planes by color. */
  floors: Map<string, number>;
}

/** A similarity transform: p -> scale * R p + offset, with R a rotation (row-major). */
interface Transform { scale: number; rot: number[]; offset: Vec3 }
const IDENTITY: Transform = { scale: 1, rot: [1, 0, 0, 0, 1, 0, 0, 0, 1], offset: [0, 0, 0] };
const rotApply = (r: number[], p: readonly number[]): Vec3 => [
  r[0] * p[0] + r[1] * p[1] + r[2] * p[2],
  r[3] * p[0] + r[4] * p[1] + r[5] * p[2],
  r[6] * p[0] + r[7] * p[1] + r[8] * p[2],
];
/** R^T p: a world direction in the frame's own axes. */
const rotApplyT = (r: number[], p: readonly number[]): Vec3 => [
  r[0] * p[0] + r[3] * p[1] + r[6] * p[2],
  r[1] * p[0] + r[4] * p[1] + r[7] * p[2],
  r[2] * p[0] + r[5] * p[1] + r[8] * p[2],
];
const rotMul = (a: number[], b: number[]): number[] => {
  const out = new Array<number>(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return out;
};
/** The rotation the language's (rotate :axis :angle) applies to its child, as a matrix. */
function rotationMatrix(axis: Vec3, angle: number): number[] {
  const k = normalize(axis);
  const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => rotateAxis(e as Vec3, k, angle));
  return [cols[0][0], cols[1][0], cols[2][0], cols[0][1], cols[1][1], cols[2][1], cols[0][2], cols[1][2], cols[2][2]];
}
const apply = (t: Transform, p: readonly number[]): Vec3 => rotApply(t.rot, p).map((c, a) => c * t.scale + t.offset[a]) as Vec3;
const isIdentity = (r: number[]) => r.every((x, i) => Math.abs(x - IDENTITY.rot[i]) < 1e-9);

function colorKey(color: unknown): string {
  return typeof color === 'string' ? color : JSON.stringify(color);
}

/** Corners of a box given by its bounds. */
const corners = (b: Bounds): Vec3[] => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
  i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2],
]);

const boundsOf = (points: Vec3[]): Bounds => ({
  min: [0, 1, 2].map((a) => Math.min(...points.map((p) => p[a]))) as Vec3,
  max: [0, 1, 2].map((a) => Math.max(...points.map((p) => p[a]))) as Vec3,
});

interface Piece {
  /** World points whose bounds are the piece's bounds, in every frame (a box's corners, a sphere's center). */
  points: Vec3[];
  /** Radius to add on every axis (spheres), 0 for boxes. */
  pad: number;
  rot: number[];
  sphere: boolean;
}

/** Collects every primitive's world bounds under the material that colors it. */
export function sceneGeometry(ast: ASTNode): SceneGeometry {
  const pieces = new Map<string, Piece[]>();
  const unknown = new Set<string>();
  const floors = new Map<string, number>();
  let camera = { position: [0, 0, 2.5] as Vec3, fov: 45 };

  const add = (key: string, piece: Piece | null) => {
    if (!pieces.has(key)) pieces.set(key, []);
    if (piece) pieces.get(key)!.push(piece);
    else unknown.add(key);
  };

  const walk = (node: ASTNode, t: Transform | null, color: string) => {
    switch (node.type) {
      case 'camera':
        camera = { position: getParam(node, 'position') as Vec3, fov: getParam(node, 'fov') as number };
        return;
      case 'light':
        return;
      case 'material':
        walk(node.children[0], t, colorKey(getParam(node, 'color')));
        return;
      case 'translate': {
        const o = getParam(node, 'offset');
        const constant = Array.isArray(o) && o.every((c) => typeof c === 'number');
        const next = t && constant ? { ...t, offset: apply(t, o as Vec3) } : null;
        walk(node.children[0], next, color);
        return;
      }
      case 'scale': {
        const f = getParam(node, 'factor');
        walk(node.children[0], t && typeof f === 'number' && f > 0 ? { ...t, scale: t.scale * f } : null, color);
        return;
      }
      case 'rotate': {
        const axis = getParam(node, 'axis');
        const angle = getParam(node, 'angle');
        const constant = Array.isArray(axis) && axis.every((c) => typeof c === 'number') && typeof angle === 'number'
          && Math.hypot(...(axis as number[])) > 0;
        walk(node.children[0], t && constant ? { ...t, rot: rotMul(t.rot, rotationMatrix(axis as Vec3, angle as number)) } : null, color);
        return;
      }
      case 'subtract':
        // The first child is what is drawn; the others only cut it.
        walk(node.children[0], t, color);
        return;
      case 'plane': {
        const b = bounds(node);
        if (b && t && t.scale === 1 && t.offset[1] === 0 && isIdentity(t.rot)) floors.set(color, b.max[1]);
        return;
      }
      case 'sphere': {
        const b = t ? bounds(node) : null;
        if (!b || !t) { add(color, null); return; }
        const r = ((b.max[0] - b.min[0]) / 2) * t.scale;
        const c = apply(t, b.min.map((x, a) => (x + b.max[a]) / 2));
        add(color, { points: [c], pad: r, rot: t.rot, sphere: true });
        return;
      }
      case 'box': {
        const b = t ? bounds(node) : null;
        if (!b || !t) { add(color, null); return; }
        add(color, { points: corners(b).map((p) => apply(t, p)), pad: 0, rot: t.rot, sphere: false });
        return;
      }
      case 'scene':
      case 'union':
      case 'smooth-union':
      case 'intersect':
      case 'refine':
        for (const c of node.children) walk(c, t, color);
        return;
      default:
        // repeat, mirror, ...: the bounds of what is below are no longer simple.
        for (const c of node.children) walk(c, null, color);
    }
  };
  walk(ast, IDENTITY, 'white');

  const objects = new Map<string, ObjectGeometry>();
  for (const [key, ps] of pieces) {
    if (!ps.length) {
      objects.set(key, {
        bounds: { min: [0, 0, 0], max: [0, 0, 0] }, center: [0, 0, 0], size: [0, 0, 0],
        frame: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], yaw: 0, tilt: 0, round: false, known: false,
      });
      continue;
    }
    const pad = (b: Bounds, r: number): Bounds => ({ min: b.min.map((x) => x - r) as Vec3, max: b.max.map((x) => x + r) as Vec3 });
    const world = ps.map((p) => pad(boundsOf(p.points), p.pad));
    const merged = boundsOf(world.flatMap((b) => [b.min, b.max]));
    const round = ps.every((p) => p.sphere);
    // The object's own frame: its first box's rotation (a sphere has no direction).
    const rot = (ps.find((p) => !p.sphere) ?? ps[0]).rot;
    const own = ps.map((p) => pad(boundsOf(p.points.map((q) => rotApplyT(rot, q))), p.pad));
    const ownBounds = boundsOf(own.flatMap((b) => [b.min, b.max]));
    const up: Vec3 = [rot[1], rot[4], rot[7]];
    const x: Vec3 = [rot[0], rot[3], rot[6]];
    objects.set(key, {
      bounds: merged,
      center: boundsCenter(merged),
      size: round ? boundsSize(merged) : boundsSize(ownBounds),
      frame: [x, up, [rot[2], rot[5], rot[8]]],
      // Where the object's own x axis points, measured counter-clockwise from +x seen from above (-z is counter-clockwise of +x).
      yaw: round ? 0 : Math.atan2(-x[2], x[0]),
      tilt: round ? 0 : Math.acos(Math.max(-1, Math.min(1, up[1]))),
      round,
      known: !unknown.has(key),
    });
  }
  return { camera, objects, floors };
}

/** A world point in an object's own frame, measured from its center. */
export function ownOffset(o: ObjectGeometry, p: readonly number[]): Vec3 {
  const d = p.map((c, a) => c - o.center[a]);
  return [dot(d as Vec3, o.frame[0]), dot(d as Vec3, o.frame[1]), dot(d as Vec3, o.frame[2])];
}

/**
 * Where a world point lands in the picture: x from 0 (left) to 1 (right) and
 * y from 0 (top) to 1 (bottom), for a square picture.
 */
export function screenPoint(camera: SceneGeometry['camera'], p: Vec3): [number, number] {
  const cam = cameraBasis(camera);
  const v = p.map((c, a) => c - cam.position[a]) as Vec3;
  const z = dot(v, cam.forward);
  return [0.5 + (cam.focal * dot(v, cam.right)) / z, 0.5 - (cam.focal * dot(v, cam.up)) / z];
}

/** Material number of every pixel of the camera picture (-1 for the background). */
export function materialMask(ast: ASTNode, size: number): Int8Array {
  return renderFrame(ast, { width: size }).material;
}

export const paletteIndex = (color: string) => colorToPaletteIndex(color);

/** Fraction of the picture's rows that show a color. */
export function rowFraction(mask: Int8Array, size: number, index: number): number {
  let top = -1;
  let bottom = -1;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (mask[row * size + col] === index) {
        if (top < 0) top = row;
        bottom = row;
        break;
      }
    }
  }
  return top < 0 ? 0 : (bottom - top + 1) / size;
}

/** Overlap of one color's pixels in two pictures, as intersection over union (1 when neither shows it). */
export function maskIoU(a: Int8Array, b: Int8Array, index: number): number {
  let both = 0;
  let either = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] === index;
    const y = b[i] === index;
    if (x && y) both++;
    if (x || y) either++;
  }
  return either === 0 ? 1 : both / either;
}
