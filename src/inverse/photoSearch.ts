/**
 * Photo search: finds a short GFL program whose render looks like a target image.
 *
 * The program is a scene of colored spheres and boxes in front of an optional
 * backdrop plane, seen from the default camera. Because the search only writes
 * those few node shapes, it can draw candidates with exact ray intersections
 * instead of raymarching, which is fast enough for thousands of tries a second
 * on a phone. The same lighting as the reference interpreter is used, so the
 * printed program renders like the search saw it (see photoSearch.test.ts).
 *
 * The search is greedy: add the shape that lowers the error most, nudge shapes
 * one at a time, drop shapes that no longer pay for themselves. A starting scene
 * can be passed in, for example a vision model's guess, and is refined the same way.
 */
import type { ASTNode } from '../gfl/types';
import { PALETTE, COLOR_NAMES, colorToPaletteIndex } from '../gfl/palette';
import { cameraBasis, pixelRay } from '../gfl/cpuRender';
import { getParam } from '../gfl/schema';
import { normalize, type Vec3 } from '../gfl/interpreter';
import { makeRng, type Rng } from '../gfl/generate';

export type ShapeKind = 'sphere' | 'box';

export interface Shape {
  kind: ShapeKind;
  /** Center. */
  center: Vec3;
  /** Sphere: radius in [0]. Box: half extents. */
  size: Vec3;
  /** Box only: turn about the view axis (z), radians, counter-clockwise. */
  angle: number;
  /** Palette index. */
  color: number;
}

export interface Backdrop {
  color: number;
  /** Index into BACKDROP_NORMALS. Tilting toward the light makes the backdrop brighter. */
  tilt: number;
}

export interface SearchScene {
  backdrop: Backdrop | null;
  shapes: Shape[];
}

/** Backdrop plane normals, from facing the camera to leaning toward the light. All cover the whole view. */
export const BACKDROP_NORMALS: readonly Vec3[] = [[0, 0, 1], [0, 1, 2], [1, 2, 3]];
/** The backdrop passes through this point on the view axis. */
const BACKDROP_DEPTH = 3;

const CAMERA = { position: [0, 0, 2.5] as Vec3, fov: 45 };
const LIGHT_DIR = normalize([1, 2, 1]);
const AMBIENT = 0.2;

const roundTo = (n: number, digits: number) => {
  const f = 10 ** digits;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
};
const round2 = (n: number) => roundTo(n, 2);
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

/** Number of shapes, counting the backdrop. This is what the length penalty counts. */
export const shapeCount = (scene: SearchScene) => scene.shapes.length + (scene.backdrop ? 1 : 0);

function backdropOffset(tilt: number): number {
  return round2(BACKDROP_DEPTH * normalize([...BACKDROP_NORMALS[tilt]] as Vec3)[2]);
}

/**
 * Keeps a shape inside the ranges the search uses and rounds it the way it is
 * printed: to 2 decimals by default, or to `digits` (1 gives shorter programs).
 */
export function tidyShape(s: Shape, digits = 2): Shape {
  const q = (n: number) => roundTo(n, digits);
  const least = digits >= 2 ? 0.03 : 0.1;
  const center: Vec3 = [q(clamp(s.center[0], -3, 3)), q(clamp(s.center[1], -3, 3)), q(clamp(s.center[2], -1.5, 1.5))];
  if (s.kind === 'sphere') {
    const r = q(clamp(s.size[0], least, 2));
    return { kind: 'sphere', center, size: [r, r, r], angle: 0, color: s.color };
  }
  let angle = s.angle;
  while (angle > Math.PI / 2) angle -= Math.PI;
  while (angle <= -Math.PI / 2) angle += Math.PI;
  return {
    kind: 'box',
    center,
    size: [q(clamp(s.size[0], least, 2)), q(clamp(s.size[1], least, 2)), q(clamp(s.size[2], least, 1))],
    angle: q(angle),
    color: s.color,
  };
}

// ---------------------------------------------------------------- printing

const vec = (v: readonly number[]) => `[${v.map(round2).join(' ')}]`;
const colorName = (index: number) => `"${COLOR_NAMES[index]}"`;

function shapeText(s: Shape): string {
  let geometry: string;
  if (s.kind === 'sphere') {
    geometry = `(sphere :radius ${round2(s.size[0])} :center ${vec(s.center)})`;
  } else {
    const box = `(box :size ${vec(s.size)})`;
    const turned = s.angle ? `(rotate :axis [0 0 1] :angle ${round2(s.angle)} ${box})` : box;
    geometry = s.center.some((c) => c !== 0) ? `(translate :offset ${vec(s.center)} ${turned})` : turned;
  }
  return `(material :color ${colorName(s.color)} ${geometry})`;
}

/** The scene as GFL source, one shape per line. */
export function programText(scene: SearchScene, comment?: string): string {
  const lines: string[] = [];
  if (comment) lines.push(...comment.split('\n').map((l) => `; ${l}`));
  lines.push('(scene');
  if (scene.backdrop) {
    const { color, tilt } = scene.backdrop;
    lines.push(`  ; backdrop`);
    lines.push(`  (material :color ${colorName(color)} (plane :normal ${vec(BACKDROP_NORMALS[tilt])} :offset ${backdropOffset(tilt)}))`);
  }
  for (const s of scene.shapes) lines.push(`  ${shapeText(s)}`);
  lines.push(')');
  return lines.join('\n');
}

// ---------------------------------------------------------------- reading a starting program

export class UnsupportedProgramError extends Error {}

const sameVec = (a: readonly number[], b: readonly number[]) => a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
const isNumbers = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => typeof x === 'number');

/**
 * Turns a parsed program back into a search scene, so the search can start from it.
 * It accepts what `programText` writes: materials around spheres, boxes moved by
 * `translate` and turned about z by `rotate`, and a backdrop plane. Anything else
 * throws UnsupportedProgramError.
 */
export function sceneFromProgram(ast: ASTNode): SearchScene {
  const scene: SearchScene = { backdrop: null, shapes: [] };
  const items = ast.type === 'scene' ? ast.children : [ast];
  const unsupported = (node: ASTNode, why = '') =>
    new UnsupportedProgramError(`The search can't adjust '${node.type}'${why} yet`);

  const visit = (node: ASTNode, color: number, offset: Vec3, angle: number): void => {
    const num = (name: string): number => {
      const v = getParam(node, name);
      if (typeof v !== 'number') throw unsupported(node, ` with a :${name} that changes over time`);
      return v;
    };
    const v3 = (name: string): Vec3 => {
      const v = getParam(node, name);
      if (!isNumbers(v)) throw unsupported(node, ` with a :${name} that changes over time`);
      return v as Vec3;
    };
    switch (node.type) {
      case 'camera':
        if (!sameVec(v3('position'), CAMERA.position) || num('fov') !== CAMERA.fov) throw unsupported(node, ' other than the default');
        return;
      case 'light':
        return;
      case 'union':
        for (const c of node.children) visit(c, color, offset, angle);
        return;
      case 'material':
        visit(node.children[0], colorToPaletteIndex(getParam(node, 'color')), offset, angle);
        return;
      case 'translate': {
        if (angle) throw unsupported(node, ' inside a rotate');
        const o = v3('offset');
        visit(node.children[0], color, [offset[0] + o[0], offset[1] + o[1], offset[2] + o[2]], angle);
        return;
      }
      case 'rotate': {
        const axis = normalize(v3('axis'));
        if (!sameVec(axis, [0, 0, 1])) throw unsupported(node, ' about an axis other than [0 0 1]');
        visit(node.children[0], color, offset, angle + num('angle'));
        return;
      }
      case 'sphere': {
        if (angle) throw unsupported(node, ' inside a rotate');
        const c = v3('center');
        scene.shapes.push(tidyShape({
          kind: 'sphere', center: [c[0] + offset[0], c[1] + offset[1], c[2] + offset[2]],
          size: [num('radius'), 0, 0], angle: 0, color,
        }));
        return;
      }
      case 'box':
        scene.shapes.push(tidyShape({ kind: 'box', center: offset, size: v3('size'), angle, color }));
        return;
      case 'plane': {
        const n = normalize(v3('normal'));
        const tilt = BACKDROP_NORMALS.findIndex((b) => sameVec(normalize([...b] as Vec3), n));
        if (tilt < 0 || scene.backdrop || angle || offset.some((x) => x)) throw unsupported(node, ' except as a backdrop');
        scene.backdrop = { color, tilt };
        return;
      }
      default:
        throw unsupported(node);
    }
  };
  for (const item of items) visit(item, colorToPaletteIndex('white'), [0, 0, 0], 0);
  return scene;
}

// ---------------------------------------------------------------- drawing

interface Rays {
  size: number;
  /** Unit directions, 3 per pixel, row 0 at the top. */
  dirs: Float32Array;
  focal: number;
}

const rayCache = new Map<number, Rays>();
function raysFor(size: number): Rays {
  let rays = rayCache.get(size);
  if (!rays) {
    const cam = cameraBasis(CAMERA);
    const dirs = new Float32Array(size * size * 3);
    for (let i = 0; i < size * size; i++) {
      const d = pixelRay(cam, i % size, Math.floor(i / size), size, size);
      dirs.set(d, i * 3);
    }
    rays = { size, dirs, focal: cam.focal };
    rayCache.set(size, rays);
  }
  return rays;
}

/** Scratch normal written by the hit functions. */
const N = new Float64Array(3);
const [OX, OY, OZ] = CAMERA.position;

function hitSphere(s: Shape, dx: number, dy: number, dz: number): number {
  const ox = OX - s.center[0], oy = OY - s.center[1], oz = OZ - s.center[2];
  const r = s.size[0];
  const b = ox * dx + oy * dy + oz * dz;
  const disc = b * b - (ox * ox + oy * oy + oz * oz - r * r);
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  if (t <= 0) return Infinity;
  N[0] = (ox + t * dx) / r;
  N[1] = (oy + t * dy) / r;
  N[2] = (oz + t * dz) / r;
  return t;
}

function hitBox(s: Shape, dx: number, dy: number, dz: number): number {
  const c = Math.cos(s.angle), sn = Math.sin(s.angle);
  const px = OX - s.center[0], py = OY - s.center[1], pz = OZ - s.center[2];
  // Into the box's frame: turn by -angle.
  const o = [px * c + py * sn, -px * sn + py * c, pz];
  const d = [dx * c + dy * sn, -dx * sn + dy * c, dz];
  let near = -Infinity, far = Infinity, axis = 0;
  for (let k = 0; k < 3; k++) {
    const h = s.size[k];
    if (Math.abs(d[k]) < 1e-12) {
      if (Math.abs(o[k]) > h) return Infinity;
      continue;
    }
    let t1 = (-h - o[k]) / d[k], t2 = (h - o[k]) / d[k];
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > near) { near = t1; axis = k; }
    if (t2 < far) far = t2;
    if (near > far) return Infinity;
  }
  if (near <= 0) return Infinity;
  const ln = [0, 0, 0];
  ln[axis] = d[axis] > 0 ? -1 : 1;
  N[0] = ln[0] * c - ln[1] * sn;
  N[1] = ln[0] * sn + ln[1] * c;
  N[2] = ln[2];
  return near;
}

const hitShape = (s: Shape, dx: number, dy: number, dz: number) =>
  s.kind === 'sphere' ? hitSphere(s, dx, dy, dz) : hitBox(s, dx, dy, dz);

interface Plane { n: Vec3; h: number }
const planeOf = (b: Backdrop): Plane => ({ n: normalize([...BACKDROP_NORMALS[b.tilt]] as Vec3), h: backdropOffset(b.tilt) });

function hitPlane(p: Plane, dx: number, dy: number, dz: number): number {
  const denom = p.n[0] * dx + p.n[1] * dy + p.n[2] * dz;
  if (denom >= 0) return Infinity;
  const t = -(p.n[0] * OX + p.n[1] * OY + p.n[2] * OZ + p.h) / denom;
  if (t <= 0) return Infinity;
  N[0] = p.n[0]; N[1] = p.n[1]; N[2] = p.n[2];
  return t;
}

const shade = new Uint8ClampedArray(3);
/** Shaded color of palette entry `color` under normal N, written to `shade`. */
function shadeInto(color: number): void {
  const light = Math.max(N[0] * LIGHT_DIR[0] + N[1] * LIGHT_DIR[1] + N[2] * LIGHT_DIR[2], 0) + AMBIENT;
  const rgb = PALETTE[color].rgb;
  shade[0] = rgb[0] * light;
  shade[1] = rgb[1] * light;
  shade[2] = rgb[2] * light;
}

/** A drawn scene: depth and color per pixel. */
export interface Layer {
  size: number;
  /** Ray distance to the first surface; Infinity for the background. */
  t: Float32Array;
  /** RGB, 3 per pixel. */
  rgb: Uint8ClampedArray;
}

/** Draws a scene, optionally leaving out one shape. */
export function drawScene(scene: SearchScene, size: number, skip = -1): Layer {
  const { dirs } = raysFor(size);
  const count = size * size;
  const layer: Layer = { size, t: new Float32Array(count).fill(Infinity), rgb: new Uint8ClampedArray(count * 3) };
  const plane = scene.backdrop && planeOf(scene.backdrop);
  const best = new Float64Array(3);
  for (let i = 0; i < count; i++) {
    const dx = dirs[i * 3], dy = dirs[i * 3 + 1], dz = dirs[i * 3 + 2];
    let tMin = Infinity, color = -1;
    if (plane) {
      const t = hitPlane(plane, dx, dy, dz);
      if (t < tMin) { tMin = t; color = scene.backdrop!.color; best.set(N); }
    }
    for (let k = 0; k < scene.shapes.length; k++) {
      if (k === skip) continue;
      const t = hitShape(scene.shapes[k], dx, dy, dz);
      if (t < tMin) { tMin = t; color = scene.shapes[k].color; best.set(N); }
    }
    if (color < 0) continue;
    N.set(best);
    shadeInto(color);
    layer.t[i] = tMin;
    layer.rgb.set(shade, i * 3);
  }
  return layer;
}

/** Draws a scene as RGBA, ready for ImageData. */
export function drawSceneRGBA(scene: SearchScene, size: number): Uint8ClampedArray {
  const { rgb } = drawScene(scene, size);
  const out = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = rgb[i * 3];
    out[i * 4 + 1] = rgb[i * 3 + 1];
    out[i * 4 + 2] = rgb[i * 3 + 2];
    out[i * 4 + 3] = 255;
  }
  return out;
}

// ---------------------------------------------------------------- the search

export interface SearchOptions {
  /** Most shapes, not counting the backdrop. */
  maxShapes?: number;
  /** Cost of each shape, in units of mean squared error (0..1). Higher gives shorter programs. */
  lambda?: number;
  seed?: number;
  /** Scene to start from instead of an empty one, for example a model's guess. */
  start?: SearchScene;
  /**
   * Hard cap on program length. Needs `measure`, which says how long a scene's
   * program is; scenes over the cap are never accepted. See budget.ts.
   */
  maxChars?: number;
  measure?: (scene: SearchScene) => number;
  /** Decimals the scene is rounded to, as it will be printed. Default 2. */
  digits?: number;
}

export const SEARCH_DEFAULTS = { maxShapes: 12, lambda: 0.0004, seed: 1 };

/** Mean squared error between a layer and the target, both 0..255, normalized to 0..1. */
function layerError(layer: Layer, target: Float32Array, perPixel?: Float32Array): number {
  let total = 0;
  const n = layer.size * layer.size;
  for (let i = 0; i < n; i++) {
    const a = target[i * 3] - layer.rgb[i * 3];
    const b = target[i * 3 + 1] - layer.rgb[i * 3 + 1];
    const c = target[i * 3 + 2] - layer.rgb[i * 3 + 2];
    const e = a * a + b * b + c * c;
    if (perPixel) perPixel[i] = e;
    total += e;
  }
  return total / (n * 3 * 255 * 255);
}

/** Mean squared error (0..1) of a scene against a target image. */
export function sceneError(scene: SearchScene, target: Float32Array, size: number): number {
  return layerError(drawScene(scene, size), target);
}

function gauss(rng: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

/** A layer plus its error, used as the fixed part while one shape is tried in it. */
interface Base {
  layer: Layer;
  perPixel: Float32Array;
  /** Sum of perPixel. */
  sum: number;
}

export class PhotoSearch {
  readonly size: number;
  readonly target: Float32Array;
  readonly maxShapes: number;
  readonly lambda: number;
  readonly maxChars: number;
  readonly digits: number;
  private measure: ((scene: SearchScene) => number) | null;
  private rng: Rng;
  private rays: Rays;

  scene: SearchScene;
  /** Mean squared error of `scene`, 0..1. */
  error = 1;
  cost = Infinity;
  /** Number of candidate renders so far. */
  evals = 0;
  done = false;

  private started = false;
  private round = 0;
  private addFailures = 0;
  private quietRounds = 0;
  /** Cost at the start of the current window of 120 rounds, to notice when gains get tiny. */
  private windowCost = Infinity;

  /** @param target RGB, 3 values (0..255) per pixel, `size` by `size`, row 0 at the top. */
  constructor(target: Float32Array, size: number, options: SearchOptions = {}) {
    if (target.length !== size * size * 3) throw new Error('Target must be size × size RGB');
    this.size = size;
    this.target = target;
    this.maxShapes = options.maxShapes ?? SEARCH_DEFAULTS.maxShapes;
    this.lambda = options.lambda ?? SEARCH_DEFAULTS.lambda;
    this.rng = makeRng(options.seed ?? SEARCH_DEFAULTS.seed);
    this.rays = raysFor(size);
    this.maxChars = options.maxChars ?? Infinity;
    this.digits = options.digits ?? 2;
    this.measure = options.measure ?? null;
    if (Number.isFinite(this.maxChars) && !this.measure) throw new Error('maxChars needs a measure');
    this.scene = options.start
      ? { backdrop: options.start.backdrop && { ...options.start.backdrop }, shapes: options.start.shapes.map((s) => tidyShape(s, this.digits)) }
      : { backdrop: null, shapes: [] };
    if (!this.fits(this.scene)) this.scene = { backdrop: null, shapes: [] };
  }

  /** Whether a scene's program is within the character cap. */
  fits(scene: SearchScene): boolean {
    return !this.measure || !Number.isFinite(this.maxChars) || this.measure(scene) <= this.maxChars;
  }

  /** The scene with shape `slot` replaced by `shape`, or `shape` added when slot is -1. */
  private withShape(slot: number, shape: Shape): SearchScene {
    const shapes = [...this.scene.shapes];
    if (slot < 0) shapes.push(shape);
    else shapes[slot] = shape;
    return { ...this.scene, shapes };
  }

  private costOf(error: number, scene: SearchScene) {
    if (!this.fits(scene)) return Infinity;
    return error + this.lambda * shapeCount(scene);
  }

  /** Draws and scores a whole scene. */
  private score(scene: SearchScene): number {
    this.evals++;
    return layerError(drawScene(scene, this.size), this.target);
  }

  private accept(scene: SearchScene, error: number): void {
    this.scene = scene;
    this.error = error;
    this.cost = this.costOf(error, scene);
  }

  private base(skip = -1): Base {
    const layer = drawScene(this.scene, this.size, skip);
    const perPixel = new Float32Array(this.size * this.size);
    const sum = layerError(layer, this.target, perPixel) * (this.size * this.size * 3 * 255 * 255);
    this.evals++;
    return { layer, perPixel, sum };
  }

  /** Pixel rectangle that holds a shape's image, or null when it is off screen. */
  private bounds(s: Shape): [number, number, number, number] | null {
    const size = this.size;
    const depth = OZ - s.center[2];
    const r = s.kind === 'sphere' ? s.size[0] : Math.hypot(s.size[0], s.size[1], s.size[2]);
    if (depth - r <= 0.05) return [0, 0, size - 1, size - 1];
    const f = this.rays.focal * size;
    const cx = (f * s.center[0]) / depth + size / 2;
    const cy = size / 2 - (f * s.center[1]) / depth;
    const rp = (f * r) / (depth - r) + 1.5;
    const x0 = Math.max(0, Math.floor(cx - rp)), x1 = Math.min(size - 1, Math.ceil(cx + rp));
    const y0 = Math.max(0, Math.floor(cy - rp)), y1 = Math.min(size - 1, Math.ceil(cy + rp));
    return x0 > x1 || y0 > y1 ? null : [x0, y0, x1, y1];
  }

  /** Error of `base` with one more shape in it. Only the pixels the shape can cover are visited. */
  private errorWith(base: Base, s: Shape): number {
    this.evals++;
    const size = this.size;
    const norm = size * size * 3 * 255 * 255;
    const box = this.bounds(s);
    if (!box) return base.sum / norm;
    const { dirs } = this.rays;
    const { t } = base.layer;
    const target = this.target;
    let sum = base.sum;
    for (let y = box[1]; y <= box[3]; y++) {
      for (let x = box[0]; x <= box[2]; x++) {
        const i = y * size + x;
        const hit = hitShape(s, dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]);
        if (!(hit < t[i])) continue;
        shadeInto(s.color);
        const a = target[i * 3] - shade[0], b = target[i * 3 + 1] - shade[1], c = target[i * 3 + 2] - shade[2];
        sum += a * a + b * b + c * c - base.perPixel[i];
      }
    }
    return sum / norm;
  }

  /** Tries every color for a shape and keeps the best one. */
  private bestColor(base: Base, s: Shape, slot = -1): { shape: Shape; error: number } {
    const capped = Number.isFinite(this.maxChars);
    let best = { shape: s, error: !capped || this.fits(this.withShape(slot, s)) ? this.errorWith(base, s) : Infinity };
    for (let c = 0; c < PALETTE.length; c++) {
      if (c === s.color) continue;
      const shape = { ...s, color: c };
      if (capped && !this.fits(this.withShape(slot, shape))) continue;
      const error = this.errorWith(base, shape);
      if (error < best.error) best = { shape, error };
    }
    return best;
  }

  private mutate(s: Shape, scale: number): Shape {
    const rng = this.rng;
    const m: Shape = { ...s, center: [...s.center] as Vec3, size: [...s.size] as Vec3 };
    const r = rng();
    if (r < 0.32) {
      m.center[0] += gauss(rng) * 0.25 * scale;
      m.center[1] += gauss(rng) * 0.25 * scale;
    } else if (r < 0.42) {
      m.center[2] += gauss(rng) * 0.3 * scale;
    } else if (r < 0.7) {
      const f = Math.exp(gauss(rng) * 0.3 * scale);
      if (m.kind === 'sphere') m.size[0] *= f;
      else {
        const which = rng();
        if (which < 0.4) m.size[0] *= f;
        else if (which < 0.8) m.size[1] *= f;
        else { m.size[0] *= f; m.size[1] *= f; }
      }
    } else if (r < 0.82) {
      if (m.kind === 'box') m.angle += gauss(rng) * 0.4 * scale;
      else m.center[0] += gauss(rng) * 0.2 * scale;
    } else if (r < 0.94) {
      m.color = Math.floor(rng() * PALETTE.length);
    } else if (m.kind === 'sphere') {
      const r0 = m.size[0];
      m.kind = 'box';
      m.size = [r0 * 0.85, r0 * 0.85, r0 * 0.5];
      m.angle = 0;
    } else {
      m.kind = 'sphere';
      const r0 = (m.size[0] + m.size[1]) / 2;
      m.size = [r0, r0, r0];
    }
    return tidyShape(m, this.digits);
  }

  /** Improves one shape inside a fixed base by random local moves. */
  private climb(base: Base, start: Shape, error: number, steps: number, slot = -1): { shape: Shape; error: number } {
    let shape = start;
    const capped = Number.isFinite(this.maxChars);
    for (let k = 0; k < steps; k++) {
      const scale = 1 - (0.85 * k) / steps;
      const next = this.mutate(shape, scale);
      if (capped && !this.fits(this.withShape(slot, next))) continue;
      const e = this.errorWith(base, next);
      if (e < error) {
        shape = next;
        error = e;
      }
    }
    return { shape, error };
  }

  /** A new shape placed where the current error is largest, picked at random in proportion to it. */
  private propose(base: Base): Shape {
    const size = this.size;
    const per = base.perPixel;
    // Blur the error a little, so one odd pixel does not draw every new shape.
    const weight = new Float32Array(per.length);
    let total = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const yy = Math.min(Math.max(y + dy, 0), size - 1), xx = Math.min(Math.max(x + dx, 0), size - 1);
            sum += per[yy * size + xx];
          }
        }
        const w = sum * sum;
        weight[y * size + x] = w;
        total += w;
      }
    }
    let pick = this.rng() * total;
    let index = 0;
    for (; index < weight.length - 1; index++) {
      pick -= weight[index];
      if (pick <= 0) break;
    }
    const z = round2((this.rng() * 2 - 1) * 0.8);
    const { dirs } = this.rays;
    const s = (OZ - z) / -dirs[index * 3 + 2];
    const x = OX + dirs[index * 3] * s, y = OY + dirs[index * 3 + 1] * s;
    const radius = Math.exp(Math.log(0.08) + this.rng() * (Math.log(0.9) - Math.log(0.08)));
    // Color nearest to the target there, allowing for the shading.
    const t = this.target;
    const mean = [0, 0, 0];
    let n = 0;
    const px = index % size, py = Math.floor(index / size);
    for (let y = Math.max(0, py - 2); y <= Math.min(size - 1, py + 2); y++) {
      for (let x = Math.max(0, px - 2); x <= Math.min(size - 1, px + 2); x++) {
        for (let c = 0; c < 3; c++) mean[c] += t[(y * size + x) * 3 + c];
        n++;
      }
    }
    let color = 0, bestDist = Infinity;
    for (let c = 0; c < PALETTE.length; c++) {
      const [r, g, b] = PALETTE[c].rgb;
      const d = (mean[0] / n - r * 0.75) ** 2 + (mean[1] / n - g * 0.75) ** 2 + (mean[2] / n - b * 0.75) ** 2;
      if (d < bestDist) { bestDist = d; color = c; }
    }
    const kind: ShapeKind = this.rng() < 0.5 ? 'sphere' : 'box';
    return tidyShape({
      kind, center: [x, y, z],
      size: kind === 'sphere' ? [radius, radius, radius] : [radius, radius * Math.exp(gauss(this.rng) * 0.5), radius * 0.5],
      angle: kind === 'box' ? gauss(this.rng) * 0.3 : 0,
      color,
    }, this.digits);
  }

  /** Picks the backdrop (or none) that fits the target best. */
  private fitBackdrop(): void {
    let best = { scene: this.scene, error: this.score(this.scene) };
    for (let tilt = 0; tilt < BACKDROP_NORMALS.length; tilt++) {
      for (let color = 0; color < PALETTE.length; color++) {
        const scene = { ...this.scene, backdrop: { color, tilt } };
        const error = this.score(scene);
        if (this.costOf(error, scene) < this.costOf(best.error, best.scene)) best = { scene, error };
      }
    }
    const none = { ...this.scene, backdrop: null };
    const noneError = this.score(none);
    if (this.costOf(noneError, none) < this.costOf(best.error, best.scene)) best = { scene: none, error: noneError };
    this.accept(best.scene, best.error);
  }

  /** Tries a few new shapes and keeps the best if it pays for itself. */
  private addRound(): boolean {
    const base = this.base();
    let best: { shape: Shape; error: number } | null = null;
    for (let k = 0; k < 10; k++) {
      const first = this.bestColor(base, this.propose(base));
      const climbed = this.climb(base, first.shape, first.error, 80);
      if (!best || climbed.error < best.error) best = climbed;
    }
    const polished = this.climb(base, best!.shape, best!.error, 200);
    const finished = this.bestColor(base, polished.shape);
    const scene = { ...this.scene, shapes: [...this.scene.shapes, finished.shape] };
    if (this.costOf(finished.error, scene) < this.cost) {
      this.accept(scene, finished.error);
      return true;
    }
    return false;
  }

  /** Nudges one shape, or drops it when the picture is as good without it. */
  private polishRound(): boolean {
    const shapes = this.scene.shapes;
    if (!shapes.length) return false;
    const index = Math.floor(this.rng() * shapes.length);
    const base = this.base(index);
    const current = this.errorWith(base, shapes[index]);
    const without = { ...this.scene, shapes: shapes.filter((_, k) => k !== index) };
    const withoutError = base.sum / (this.size * this.size * 3 * 255 * 255);
    if (this.costOf(withoutError, without) <= this.cost) {
      this.accept(without, withoutError);
      return true;
    }
    let { shape, error } = this.climb(base, shapes[index], current, 80, index);
    // Sometimes start over in the same slot: the shape may be stuck.
    if (this.rng() < 0.3) {
      const fresh = this.climb(base, this.propose(base), Infinity, 120, index);
      if (fresh.error < error && this.fits(this.withShape(index, fresh.shape))) ({ shape, error } = fresh);
    }
    if (error < this.error - 1e-12 && this.fits(this.withShape(index, shape))) {
      const next = [...shapes];
      next[index] = shape;
      this.accept({ ...this.scene, shapes: next }, error);
      return true;
    }
    return false;
  }

  /**
   * Runs for about `budgetMs` milliseconds. Returns false once the search has
   * nothing left to try. The best scene so far is always in `scene`.
   */
  step(budgetMs: number, now: () => number = () => performance.now()): boolean {
    if (this.done) return false;
    const end = now() + budgetMs;
    if (!this.started) {
      this.started = true;
      if (this.scene.backdrop || this.scene.shapes.length) {
        this.accept(this.scene, this.score(this.scene));
        if (!this.scene.backdrop) this.fitBackdrop();
      } else {
        this.fitBackdrop();
      }
    }
    do {
      this.round++;
      const canAdd = this.scene.shapes.length < this.maxShapes && this.addFailures < 25;
      let improved: boolean;
      if (canAdd && (this.round % 3 !== 0 || this.scene.shapes.length === 0)) {
        improved = this.addRound();
        this.addFailures = improved ? 0 : this.addFailures + 1;
      } else if (this.round % 25 === 0) {
        const before = this.cost;
        this.fitBackdrop();
        improved = this.cost < before;
      } else {
        improved = this.polishRound();
      }
      this.quietRounds = improved ? 0 : this.quietRounds + 1;
      let stalled = false;
      if (this.round % 120 === 0) {
        stalled = !canAdd && this.windowCost - this.cost < 0.002 * this.windowCost;
        this.windowCost = this.cost;
      }
      if (!canAdd && (stalled || this.quietRounds > 60 + 8 * this.scene.shapes.length)) {
        this.done = true;
        return false;
      }
    } while (now() < end);
    return true;
  }
}

/** Search progress, as the worker sends it. */
export interface SearchProgress {
  scene: SearchScene;
  error: number;
  evals: number;
  done: boolean;
}
