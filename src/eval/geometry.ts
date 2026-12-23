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
import { dot } from '../gfl/interpreter';

export interface ObjectGeometry {
  bounds: Bounds;
  center: Vec3;
  size: Vec3;
  /** False when a rotation or repetition makes the bounds unknown. */
  known: boolean;
}

export interface SceneGeometry {
  camera: { position: Vec3; fov: number };
  /** Objects by color name (or the JSON of an [r g b] color). */
  objects: Map<string, ObjectGeometry>;
  /** Heights of horizontal floor planes by color. */
  floors: Map<string, number>;
}

interface Transform { scale: number; offset: Vec3 }
const IDENTITY: Transform = { scale: 1, offset: [0, 0, 0] };
const apply = (t: Transform, p: Vec3): Vec3 => p.map((c, a) => c * t.scale + t.offset[a]) as Vec3;

function colorKey(color: unknown): string {
  return typeof color === 'string' ? color : JSON.stringify(color);
}

/** Collects every primitive's world bounds under the material that colors it. */
export function sceneGeometry(ast: ASTNode): SceneGeometry {
  const objects = new Map<string, ObjectGeometry>();
  const floors = new Map<string, number>();
  let camera = { position: [0, 0, 2.5] as Vec3, fov: 45 };

  const add = (key: string, b: Bounds | null) => {
    const prev = objects.get(key);
    if (!b) {
      if (prev) prev.known = false;
      else objects.set(key, { bounds: { min: [0, 0, 0], max: [0, 0, 0] }, center: [0, 0, 0], size: [0, 0, 0], known: false });
      return;
    }
    const merged = prev && prev.size.some((s) => s > 0)
      ? { min: prev.bounds.min.map((x, a) => Math.min(x, b.min[a])) as Vec3, max: prev.bounds.max.map((x, a) => Math.max(x, b.max[a])) as Vec3 }
      : b;
    objects.set(key, { bounds: merged, center: boundsCenter(merged), size: boundsSize(merged), known: prev ? prev.known : true });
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
        const next = t && constant ? { scale: t.scale, offset: apply(t, o as Vec3) } : null;
        walk(node.children[0], next, color);
        return;
      }
      case 'scale': {
        const f = getParam(node, 'factor');
        walk(node.children[0], t && typeof f === 'number' ? { scale: t.scale * f, offset: t.offset } : null, color);
        return;
      }
      case 'subtract':
        // The first child is what is drawn; the others only cut it.
        walk(node.children[0], t, color);
        return;
      case 'plane': {
        const b = bounds(node);
        if (b && t && t.scale === 1 && t.offset[1] === 0) floors.set(color, b.max[1]);
        return;
      }
      case 'sphere':
      case 'box': {
        const b = t ? bounds(node) : null;
        add(color, b && { min: apply(t!, b.min), max: apply(t!, b.max) });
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
        // rotate, repeat, mirror, ...: the bounds of what is below are no longer simple.
        for (const c of node.children) walk(c, null, color);
    }
  };
  walk(ast, IDENTITY, 'white');
  return { camera, objects, floors };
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
