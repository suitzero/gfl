/** Raymarches an interpreted program. Mirrors main() of the generated shader step by step. */
import type { ASTNode } from './types';
import {
  addScaled, cross, dot, interpret, normalize, type CompiledScene, type Field, type Vec3,
} from './interpreter';
import { PALETTE } from './palette';

export const MAX_DISTANCE = 100;
const MAX_STEPS = 100;
const HIT_DISTANCE = 0.001;
const LIGHT_DIR = normalize([1, 2, 1]);
const AMBIENT = 0.2;

/** One rendered frame. Row 0 is the top of the image. */
export interface Frame {
  width: number;
  height: number;
  /** Shaded RGBA, 8 bits per channel. */
  color: Uint8ClampedArray;
  /** Distance along the view direction; Infinity for the background. */
  depth: Float32Array;
  /** Unit normal in camera space (+x right, +y up, +z toward the viewer); 0 0 0 for the background. */
  normal: Float32Array;
  /** Palette index per pixel; -1 for the background. */
  material: Int8Array;
}

export interface CameraBasis {
  position: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  /** Focal length in units of image height. */
  focal: number;
}

export function cameraBasis({ position, fov }: CompiledScene['camera']): CameraBasis {
  const forward = normalize([-position[0], -position[1], -position[2]]);
  const right = normalize(cross(forward, Math.abs(forward[1]) < 0.9999 ? [0, 1, 0] : [0, 0, -1]));
  return { position, right, up: cross(right, forward), forward, focal: 1 / Math.tan((fov * 0.5 * Math.PI) / 180) };
}

export function pixelRay(cam: CameraBasis, col: number, row: number, width: number, height: number): Vec3 {
  const u = (col + 0.5 - 0.5 * width) / height;
  const v = (0.5 * height - row - 0.5) / height;
  return normalize([
    u * cam.right[0] + v * cam.up[0] + cam.focal * cam.forward[0],
    u * cam.right[1] + v * cam.up[1] + cam.focal * cam.forward[1],
    u * cam.right[2] + v * cam.up[2] + cam.focal * cam.forward[2],
  ]);
}

/** Distance along the ray to the surface, or Infinity on a miss. */
export function march(field: Field, origin: Vec3, dir: Vec3): number {
  let t = 0;
  for (let i = 0; i < MAX_STEPS; i++) {
    const d = field.dist(addScaled(origin, dir, t));
    if (d < HIT_DISTANCE) break;
    t += d;
    if (t > MAX_DISTANCE) break;
  }
  return t < MAX_DISTANCE ? t : Infinity;
}

export function surfaceNormal(field: Field, p: Vec3): Vec3 {
  const e = 0.5773 * 0.0005;
  const n: Vec3 = [0, 0, 0];
  for (const [sx, sy, sz] of [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]]) {
    const d = field.dist([p[0] + sx * e, p[1] + sy * e, p[2] + sz * e]);
    n[0] += sx * d;
    n[1] += sy * d;
    n[2] += sz * d;
  }
  return dot(n, n) > 0 ? normalize(n) : [0, 0, 0];
}

export interface RenderOptions {
  width: number;
  height?: number;
  budget?: number;
}

export function renderFrame(ast: ASTNode, { width, height = width, budget }: RenderOptions): Frame {
  const { field, camera } = interpret(ast, budget);
  const cam = cameraBasis(camera);
  const count = width * height;
  const frame: Frame = {
    width,
    height,
    color: new Uint8ClampedArray(count * 4),
    depth: new Float32Array(count).fill(Infinity),
    normal: new Float32Array(count * 3),
    material: new Int8Array(count).fill(-1),
  };

  for (let i = 0; i < count; i++) {
    frame.color[i * 4 + 3] = 255;
    if (!field) continue;
    const dir = pixelRay(cam, i % width, Math.floor(i / width), width, height);
    const t = march(field, cam.position, dir);
    if (t === Infinity) continue;

    const p = addScaled(cam.position, dir, t);
    const n = surfaceNormal(field, p);
    const material = field.material(p);
    const light = Math.max(dot(n, LIGHT_DIR), 0) + AMBIENT;
    const { rgb } = PALETTE[material];
    for (let c = 0; c < 3; c++) frame.color[i * 4 + c] = rgb[c] * light;
    frame.depth[i] = t * dot(dir, cam.forward);
    frame.normal[i * 3] = dot(n, cam.right);
    frame.normal[i * 3 + 1] = dot(n, cam.up);
    frame.normal[i * 3 + 2] = -dot(n, cam.forward);
    frame.material[i] = material;
  }
  return frame;
}
