/**
 * Rewrites a program's places and lengths as frame-relative literals, each
 * with exactly as much precision as a picture of a given size can show.
 *
 * A decimal like 0.6273 says nothing about how precise it needs to be. Here
 * every place becomes an octree address `@digits` and every length a surreal
 * `~signs`, chosen by Conway's simplicity rule: the shortest literal whose
 * value is within half a pixel of the original. Smaller pictures need fewer
 * digits, so the same scene has a short coarse form and a long exact one,
 * and the coarse form is a prefix of the exact one.
 */
import type { ASTNode } from './types';
import { formatExpr, isExpr, type Expr } from './expr';
import { paramSpec, getParam } from './schema';
import { addressNear, addressPoint, packSigns, simplestBetween, surrealValue, unpackSigns, type Frame, type Vec3 } from './surreal';
import { tokenize } from './reader';
import { focalLength } from './camera';

export interface CompactOptions {
  /** Picture height in pixels that the literals must hold up at. */
  size: number;
  /** Allowed error in pixels. Default 0.5. */
  pixels?: number;
  /** Write lengths as plain signs instead of packing them into octal digits. */
  plainSigns?: boolean;
}

export interface CompactResult {
  source: string;
  frame: Frame;
  /** World-space tolerance every literal was rounded to. */
  tolerance: number;
}

function cameraOf(ast: ASTNode): { position: Vec3; fov: number } {
  const camera = ast.type === 'scene' ? ast.children.find((c) => c.type === 'camera') : undefined;
  const defaults = { position: paramSpec('camera', 'position')!.default as Vec3, fov: paramSpec('camera', 'fov')!.default as number };
  const position = (camera ? getParam(camera, 'position') : defaults.position) as Expr[];
  const fov = (camera ? getParam(camera, 'fov') : defaults.fov) as Expr;
  return {
    position: position.map((c, a) => (typeof c === 'number' ? c : defaults.position[a])) as Vec3,
    fov: typeof fov === 'number' ? fov : defaults.fov,
  };
}

/** Largest |coordinate| of every constant place in the program. */
function placeExtent(node: ASTNode): number {
  let extent = 0;
  for (const [name, value] of Object.entries(node.params)) {
    const spec = paramSpec(node.type, name);
    if (spec?.type === 'node') extent = Math.max(extent, placeExtent(value));
    else if (spec?.unit === 'point' && Array.isArray(value)) {
      for (const c of value) if (typeof c === 'number') extent = Math.max(extent, Math.abs(c));
    }
  }
  for (const child of node.children) extent = Math.max(extent, placeExtent(child));
  return extent;
}

/** Smallest power-of-two cube around the origin that holds every place. */
export function enclosingFrame(ast: ASTNode): Frame {
  const extent = placeExtent(ast);
  return { center: [0, 0, 0], half: 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(extent, 1e-9) * 1.0001))) };
}

/**
 * World distance that moves a point by `pixels` at the nearest corner of the
 * frame, which is where the picture is most sensitive.
 */
export function pixelTolerance(ast: ASTNode, frame: Frame, size: number, pixels = 0.5): number {
  const { position, fov } = cameraOf(ast);
  const focal = focalLength(fov);
  const distance = Math.hypot(...position.map((c, a) => c - frame.center[a]));
  const nearest = Math.max(distance - frame.half * Math.sqrt(3), distance * 0.1);
  // One pixel is 1/size of the picture height, and v spans 1 unit at focal distance.
  return (pixels * nearest) / (focal * size);
}

interface Ctx { frame: Frame; tolerance: number; plain: boolean }

function lengthLiteral(value: number, ctx: Ctx, positive: boolean): string {
  const v = value / ctx.frame.half;
  const t = ctx.tolerance / ctx.frame.half;
  const signs = simplestBetween(positive ? Math.max(v - t, 0) : v - t, v + t);
  return `~${ctx.plain ? signs : packSigns(signs)}`;
}

function formatNumber(n: number): string {
  return String(Math.round(n * 1e6) / 1e6);
}

function formatValue(node: ASTNode, name: string, value: any, ctx: Ctx): string {
  const spec = paramSpec(node.type, name);
  if (spec?.type === 'node') return formatNode(value, ctx);
  if (typeof value === 'string') return `"${value}"`;
  const constant = (v: unknown): v is number => typeof v === 'number';
  if (spec?.unit === 'point' && Array.isArray(value) && value.every(constant)) {
    // An octree address refines all three axes at once, but its cells never center on the
    // frame's middle planes; per-axis surreals hit 0 exactly. Keep a point on such a plane
    // exact, and otherwise use whichever form is shorter.
    const digits = addressNear(value as Vec3, ctx.tolerance, ctx.frame);
    const axes = `[${value.map((c, a) => lengthLiteral(c - ctx.frame.center[a], ctx, false)).join(' ')}]`;
    const onMiddlePlane = value.some((c, a) => c === ctx.frame.center[a]);
    if (digits !== null && !onMiddlePlane && digits.length + 1 <= axes.length) return `@${digits}`;
    return axes;
  }
  if (spec?.unit === 'length') {
    const positive = !!spec.positive;
    if (constant(value)) return lengthLiteral(value, ctx, positive);
    if (Array.isArray(value) && value.every(constant)) {
      return `[${value.map((c) => lengthLiteral(c, ctx, positive)).join(' ')}]`;
    }
  }
  if (Array.isArray(value)) return `[${value.map((c) => (constant(c) ? formatNumber(c) : formatExpr(c))).join(' ')}]`;
  if (constant(value)) return formatNumber(value);
  return isExpr(value) ? formatExpr(value) : String(value);
}

function formatNode(node: ASTNode, ctx: Ctx, indent = ''): string {
  const parts = [node.type];
  for (const [name, value] of Object.entries(node.params)) {
    if (value !== undefined) parts.push(`:${name} ${formatValue(node, name, value, ctx)}`);
  }
  const head = `(${parts.join(' ')}`;
  if (node.children.length === 0) return `${head})`;
  const inner = `${indent}  `;
  return `${head}\n${node.children.map((c) => inner + formatNode(c, ctx, inner)).join('\n')})`;
}

/** Writes `ast` in frame-relative form. `parseGFL(result.source)` draws the same picture at `options.size`. */
export function compactProgram(ast: ASTNode, options: CompactOptions): CompactResult {
  const frame = enclosingFrame(ast);
  const tolerance = pixelTolerance(ast, frame, options.size, options.pixels);
  const ctx: Ctx = { frame, tolerance, plain: !!options.plainSigns };
  const sizeSigns = simplestBetween(frame.half - 1e-9, frame.half + 1e-9);
  const body = formatNode(ast, ctx, '  ');
  const source = frame.half === 1 ? formatNode(ast, ctx) : `(frame :size ~${sizeSigns}\n  ${body})`;
  return { source, frame, tolerance };
}

export interface CodeStats {
  /** Characters, not counting comments or indentation. */
  chars: number;
  /** Reader tokens: parentheses, names, keywords, numbers and literals. */
  atoms: number;
  /** Characters spent on numbers and literals. */
  numberChars: number;
}

export function codeStats(source: string): CodeStats {
  const tokens = tokenize(source);
  const isLiteral = (t: { type: string; value: string }) =>
    t.type === 'NUMBER' || (t.type === 'SYMBOL' && /^[~@]/.test(t.value));
  const compact = source.replace(/;[^\n]*/g, '').replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
  return {
    chars: compact.length,
    atoms: tokens.length,
    numberChars: tokens.filter(isLiteral).reduce((n, t) => n + t.value.length, 0),
  };
}

/** Value of a `~signs` literal in a frame, for callers that build literals by hand. */
export const lengthValue = (signs: string, frame: Frame) => frame.half * surrealValue(unpackSigns(signs));
export const placeValue = addressPoint;

/** Longest frame-relative literal in a program: the number of refinement levels it has. */
export function literalDepth(source: string): number {
  let depth = 0;
  for (const t of tokenize(source)) {
    if (t.type !== 'SYMBOL') continue;
    if (t.value.startsWith('@')) depth = Math.max(depth, t.value.length - 1);
    if (t.value.startsWith('~')) depth = Math.max(depth, unpackSigns(t.value.slice(1)).length);
  }
  return depth;
}
