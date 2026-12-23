/** Raymarches an interpreted program. Mirrors main() of the generated shader step by step. */
import type { ASTNode } from './types';
import {
  addScaled, cross, dot, interpret, normalize, type CompiledScene, type Field, type Vec3,
} from './interpreter';
import { PALETTE } from './palette';
import { focalLength } from './camera';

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
  /**
   * Per pixel [dx, dy]: add it to the pixel's position to find the same surface
   * point in the previous frame. +x right, +y down. NaN where there is no answer.
   * Present only when `previousTime` was given.
   */
  motion?: Float32Array;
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
  return { position, right, up: cross(right, forward), forward, focal: focalLength(fov) };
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

/**
 * Shades a surface point: writes its RGB at `color[offset..offset+2]` and
 * returns the normal and palette index. Shared by whole frames and the tiles
 * of the anytime VM (src/vm), so both draw the same pixels.
 */
export function shadeHit(field: Field, p: Vec3, color: Uint8ClampedArray, offset: number): { n: Vec3; material: number } {
  const n = surfaceNormal(field, p);
  const material = field.material(p);
  const light = Math.max(dot(n, LIGHT_DIR), 0) + AMBIENT;
  const { rgb } = PALETTE[material];
  for (let c = 0; c < 3; c++) color[offset + c] = rgb[c] * light;
  return { n, material };
}

export interface RenderOptions {
  width: number;
  height?: number;
  budget?: number;
  /** Value of `time`, in seconds. */
  time?: number;
  /** Time of the previous frame. Asks for motion vectors. */
  previousTime?: number;
}

/** Pixel [column, row] where a view-space direction or offset from the eye lands. */
function project(cam: CameraBasis, v: Vec3, width: number, height: number): [number, number] {
  const z = dot(v, cam.forward);
  if (z <= 0) return [NaN, NaN];
  return [
    (cam.focal * dot(v, cam.right) / z) * height + 0.5 * width - 0.5,
    0.5 * height - (cam.focal * dot(v, cam.up) / z) * height - 0.5,
  ];
}

export function renderFrame(ast: ASTNode, options: RenderOptions): Frame {
  const { width, height = width, budget, time, previousTime } = options;
  const { field, camera } = interpret(ast, { budget, time });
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

  const previous = previousTime === undefined ? null : interpret(ast, { budget, time: previousTime });
  const previousCam = previous && cameraBasis(previous.camera);
  if (previous) frame.motion = new Float32Array(count * 2);
  /** `v` is where the pixel's content was, relative to the previous eye position. */
  const setMotion = (i: number, v: Vec3) => {
    const [col, row] = project(previousCam!, v, width, height);
    frame.motion![i * 2] = col - (i % width);
    frame.motion![i * 2 + 1] = row - Math.floor(i / width);
  };

  for (let i = 0; i < count; i++) {
    frame.color[i * 4 + 3] = 255;
    const dir = pixelRay(cam, i % width, Math.floor(i / width), width, height);
    const t = field ? march(field, cam.position, dir) : Infinity;
    if (!field || t === Infinity) {
      // The background is infinitely far away, so only its direction matters.
      if (previous) setMotion(i, dir);
      continue;
    }

    const p = addScaled(cam.position, dir, t);
    const { n, material } = shadeHit(field, p, frame.color, i * 4);
    frame.depth[i] = t * dot(dir, cam.forward);
    frame.normal[i * 3] = dot(n, cam.right);
    frame.normal[i * 3 + 1] = dot(n, cam.up);
    frame.normal[i * 3 + 2] = -dot(n, cam.forward);
    frame.material[i] = material;
    if (previous) setMotion(i, addScaled(field.moveTo(p, previous.field!), previousCam!.position, -1));
  }
  return frame;
}
