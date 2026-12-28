/**
 * The judge: scores an edited program against a spec, with no person in the
 * loop.
 *
 * Every clause comes back with a normalized error e: 0 is exactly right, 1 is
 * the edge of the tolerance, and the clause passes when e <= 1. Errors keep
 * their size past the tolerance, so a search can tell "a little off" from
 * "nowhere near" (`score`), while `pass` stays a plain yes or no.
 *
 * Geometric clauses read the compiled program (bounds, supports, the camera)
 * and cost no render. Picture clauses render lazily and share renders, and a
 * cascade can skip them while a geometric clause still fails.
 */
import type { ASTNode } from '../gfl/types';
import type { Vec3 } from '../gfl/surreal';
import { renderFrame } from '../gfl/cpuRender';
import { getParam } from '../gfl/schema';
import { makeNode } from '../gfl/format';
import { colorToPaletteIndex } from '../gfl/palette';
import { maskIoU, ownOffset, rowFraction, sceneGeometry, screenPoint, type ObjectGeometry, type SceneGeometry } from '../eval/geometry';
import { clauseItems, clauseText, needsRender, type Clause, type Spec } from './spec';

/** Picture size of the judge's renders (the same as the benchmark's image checks). */
export const JUDGE_SIZE = 96;
const SIZE_REL = 0.06;
const OVER_WITHIN = 0.75;
const VIEW_MARGIN = 0.05;
/** Screen distance (fraction of the picture) over which an ordering clause goes from just failing to clearly failing. */
const ORDER_SPAN = 0.1;
/** Degrees a heading may be off. */
export const TURN_TOL = 5;
const DEG = 180 / Math.PI;

/** Turns that look the same: a half turn for a box, a quarter turn for one with a square footprint, any turn for a ball. */
export function turnPeriod(o: ObjectGeometry): number {
  if (o.round) return 0;
  const [x, , z] = o.size;
  return Math.abs(x - z) <= 0.02 * Math.max(x, z) ? 90 : 180;
}

/** An upright object's footprint on the floor as a rectangle: center, two unit axes and half extents along them. */
function footprint(o: ObjectGeometry): { c: [number, number]; axes: [number, number][]; half: [number, number] } {
  if (o.round) return { c: [o.center[0], o.center[2]], axes: [[1, 0], [0, 1]], half: [o.size[0] / 2, o.size[2] / 2] };
  const ax = (v: Vec3): [number, number] => { const l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l, v[2] / l]; };
  return { c: [o.center[0], o.center[2]], axes: [ax(o.frame[0]), ax(o.frame[2])], half: [o.size[0] / 2, o.size[2] / 2] };
}

/** How deep two footprints overlap; 0 or less when they are apart. A ball's footprint is a disc, a box's a rectangle. */
export function footprintOverlap(a: ObjectGeometry, b: ObjectGeometry): number {
  if (a.round && b.round) return a.size[0] / 2 + b.size[0] / 2 - Math.hypot(a.center[0] - b.center[0], a.center[2] - b.center[2]);
  if (a.round || b.round) {
    const [disc, box] = a.round ? [a, b] : [b, a];
    const F = footprint(box);
    const d = [disc.center[0] - F.c[0], disc.center[2] - F.c[1]];
    // The disc's center in the rectangle's own axes, and how far it is from the rectangle.
    const local = F.axes.map((u) => u[0] * d[0] + u[1] * d[1]);
    const out = local.map((x, i) => Math.max(0, Math.abs(x) - F.half[i]));
    const r = disc.size[0] / 2;
    const outside = Math.hypot(out[0], out[1]);
    // Inside the rectangle: how far the disc would have to move to get out.
    const inside = Math.min(...local.map((x, i) => F.half[i] - Math.abs(x)));
    return outside > 0 ? r - outside : r + inside;
  }
  const A = footprint(a);
  const B = footprint(b);
  const d: [number, number] = [B.c[0] - A.c[0], B.c[1] - A.c[1]];
  const reach = (F: typeof A, n: [number, number]) => F.axes.reduce((s, u, i) => s + F.half[i] * Math.abs(u[0] * n[0] + u[1] * n[1]), 0);
  let depth = Infinity;
  for (const n of [...A.axes, ...B.axes]) {
    depth = Math.min(depth, reach(A, n) + reach(B, n) - Math.abs(d[0] * n[0] + d[1] * n[1]));
  }
  return depth;
}

/** How far heading a is from heading b, in degrees, where headings a period apart are the same. */
export function angleOff(a: number, b: number, period: number): number {
  if (!period) return 0;
  const d = (((a - b) % period) + period) % period;
  return Math.min(d, period - d);
}

export interface ClauseResult {
  clause: string;
  pass: boolean;
  /** Normalized error: passes at e <= 1. Infinity when the clause cannot be measured. */
  error: number;
  /** What was measured, in plain words. */
  detail: string;
  /** Not scored because the cascade stopped before it. */
  skipped?: boolean;
}

export interface Verdict {
  pass: boolean;
  /** Mean soft score of the clauses, in [0, 1]; 1 when every clause passes. */
  score: number;
  clauses: ClauseResult[];
  /** Scene renders this verdict cost. */
  renders: number;
}

export interface JudgeContext {
  /** The program before the edit: what keep and screen-move measure from. */
  initial: ASTNode;
  /** The hidden target, for looks-like. */
  target?: ASTNode;
  size?: number;
  /** Seconds that `time` reads in every render (default 0), for scenes that move. */
  time?: number;
  /** Skip picture clauses while any geometric clause fails (they then count as failed). */
  cascade?: boolean;
  /** Renders that stay the same between calls (the target's), kept here by whoever calls the judge many times. */
  cache?: Map<string, Int8Array>;
}

/** Soft score of one clause: 1 inside the tolerance, falling as 1 / e outside it. */
export const softScore = (e: number) => (e <= 1 ? 1 : Number.isFinite(e) ? 1 / e : 0);

const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((x, i) => x - b[i]));
const f = (x: number, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
const fv = (v: readonly number[]) => `[${v.map((x) => f(x)).join(' ')}]`;

/** Normalized distance of x from the middle of [lo, hi]: 1 at either end. */
export function intervalError(x: number, [lo, hi]: readonly [number, number]): number {
  const mid = (lo + hi) / 2;
  const half = (hi - lo) / 2;
  return half > 0 ? Math.abs(x - mid) / half : x === mid ? 0 : Infinity;
}

/** The program with every object except one moved far out of sight. Floors stay: they hide nothing above them. */
export function isolate(ast: ASTNode, color: string): ASTNode {
  const hasPlane = (n: ASTNode): boolean => n.type === 'plane' || n.children.some(hasPlane);
  const walk = (n: ASTNode): ASTNode => {
    if (n.type === 'material') {
      const c = getParam(n, 'color');
      const key = typeof c === 'string' ? c : JSON.stringify(c);
      if (key !== color && !hasPlane(n)) {
        return { ...n, children: [makeNode('translate', { offset: [1000, 1000, 1000] }, [n.children[0]])] };
      }
      if (key === color) return n;
    }
    return { ...n, children: n.children.map(walk) };
  };
  return walk(ast);
}

class Measure {
  readonly now: SceneGeometry;
  readonly before: SceneGeometry;
  renders = 0;
  private masks = new Map<string, Int8Array>();
  readonly spec: Spec;
  readonly edited: ASTNode;
  readonly ctx: JudgeContext;

  constructor(spec: Spec, edited: ASTNode, ctx: JudgeContext) {
    this.spec = spec;
    this.edited = edited;
    this.ctx = ctx;
    this.now = sceneGeometry(edited);
    this.before = sceneGeometry(ctx.initial);
  }

  get size() { return this.ctx.size ?? JUDGE_SIZE; }
  get posTol() { return 0.02 * this.spec.scale; }

  color(ref: string): string {
    const c = this.spec.objects[ref];
    if (!c) throw new Error(`The spec has no object '${ref}'`);
    return c;
  }

  object(ref: string, which: 'now' | 'before' = 'now'): ObjectGeometry | null {
    const g = (which === 'now' ? this.now : this.before).objects.get(this.color(ref));
    return g && g.known ? g : null;
  }

  /** Top of a support: the floor plane's height or an object's highest y. */
  top(ref: string): number {
    if (ref === 'floor') return this.now.floors.get(this.spec.floor) ?? NaN;
    return this.object(ref)?.bounds.max[1] ?? NaN;
  }

  mask(key: string, ast: ASTNode): Int8Array {
    const store = key === 'target' && this.ctx.cache ? this.ctx.cache : this.masks;
    const k = `${key}@${this.size}${this.ctx.time ? `@t${this.ctx.time}` : ''}`;
    let m = store.get(k);
    if (!m) {
      m = renderFrame(ast, { width: this.size, time: this.ctx.time }).material;
      this.renders++;
      store.set(k, m);
    }
    return m;
  }
}

type Scored = Omit<ClauseResult, 'clause' | 'pass'>;
const missing = (ref: string): Scored => ({ error: Infinity, detail: `${ref} is missing or its size can no longer be read` });

function keepError(m: Measure, ref: string, what: 'both' | 'place' | 'size'): Scored {
  const now = m.object(ref);
  const before = m.object(ref, 'before');
  if (!now || !before) return missing(ref);
  const moved = dist(now.center, before.center);
  const ePlace = what === 'size' ? 0 : moved / m.posTol;
  const eSize = what === 'place' ? 0 : Math.max(...now.size.map((s, a) => Math.abs(s - before.size[a]) / (SIZE_REL * before.size[a] + 1e-9)));
  // Where it faces belongs with its size: a box keeps its shape and its heading unless a clause says otherwise.
  const turned = angleOff(now.yaw * DEG, before.yaw * DEG, turnPeriod(before));
  const tilted = Math.abs(now.tilt - before.tilt) * DEG;
  const eTurn = what === 'place' ? 0 : Math.max(turned, tilted) / TURN_TOL;
  const parts: string[] = [];
  if (ePlace > 1) parts.push(`${ref} moved ${f(moved)} (tolerance ${f(m.posTol)})`);
  if (eSize > 1) parts.push(`${ref} changed size from ${fv(before.size)} to ${fv(now.size)}`);
  if (eTurn > 1) parts.push(turned >= tilted ? `${ref} turned ${f(turned, 1)} degrees` : `${ref} tilted ${f(tilted, 1)} degrees`);
  return { error: Math.max(ePlace, eSize, eTurn), detail: parts.join('; ') || `${ref} kept its ${what === 'both' ? 'place and size' : what}` };
}

function scoreClause(m: Measure, c: Clause): Scored {
  switch (c.kind) {
    case 'rests-on': {
      const o = m.object(c.item);
      if (!o) return missing(c.item);
      const gap = o.bounds.min[1] - m.top(c.support);
      if (Number.isNaN(gap)) return missing(c.support);
      const word = gap >= 0 ? 'above' : 'below';
      return { error: Math.abs(gap) / m.posTol, detail: `${c.item}'s bottom is ${f(Math.abs(gap))} ${word} the top of ${c.support} (tolerance ${f(m.posTol)})` };
    }
    case 'over': {
      const o = m.object(c.item);
      const s = m.object(c.support);
      if (!o) return missing(c.item);
      if (!s) return missing(c.support);
      const within = c.within ?? OVER_WITHIN;
      // Measured along the support's own sides, so a turned box has the footprint it looks like.
      const d = ownOffset(s, o.center);
      const e = Math.max(...[0, 2].map((a) => Math.abs(d[a]) / (within * s.size[a] / 2)));
      return { error: e, detail: `${c.item}'s center is ${fv([d[0], d[2]])} (along ${c.support}'s sides) from the middle of ${c.support}` };
    }
    case 'place': {
      const o = m.object(c.item);
      if (!o) return missing(c.item);
      const d = dist(o.center, c.at);
      return { error: d / m.posTol, detail: `${c.item}'s center is ${f(d)} from ${fv(c.at)} (tolerance ${f(m.posTol)})` };
    }
    case 'size': {
      const o = m.object(c.item);
      if (!o) return missing(c.item);
      const rel = c.rel ?? SIZE_REL;
      const e = Math.max(...o.size.map((s, a) => Math.abs(s - c.size[a]) / (rel * c.size[a] + 1e-9)));
      return { error: e, detail: `${c.item} is ${fv(o.size)}, want ${fv(c.size)}` };
    }
    case 'keep':
      return keepError(m, c.item, c.what ?? 'both');
    case 'apart': {
      const a = m.object(c.item);
      const b = m.object(c.other);
      if (!a) return missing(c.item);
      if (!b) return missing(c.other);
      const stacked = a.bounds.min[1] >= b.bounds.max[1] - m.posTol || b.bounds.min[1] >= a.bounds.max[1] - m.posTol;
      const depth = stacked ? 0 : footprintOverlap(a, b);
      return depth <= 0
        ? { error: 0, detail: `${c.item} and ${c.other} are apart` }
        : { error: 1 + depth / m.posTol, detail: `${c.item} and ${c.other} pass through each other by ${f(depth)}` };
    }
    case 'turn': {
      const now = m.object(c.item);
      const before = m.object(c.item, 'before');
      if (!now || !before) return missing(c.item);
      const period = turnPeriod(now);
      const tol = c.tol ?? TURN_TOL;
      const heading = now.yaw * DEG;
      const turnedBy = heading - before.yaw * DEG;
      const offBy = c.by !== undefined ? angleOff(turnedBy, c.by, period) : 0;
      const offTo = c.to !== undefined ? angleOff(heading, c.to, period) : 0;
      const tilt = now.tilt * DEG;
      const error = Math.max(offBy, offTo, tilt) / tol;
      const norm = (x: number) => (((x + 180) % 360) + 360) % 360 - 180;
      const said = c.by !== undefined
        ? `${c.item} turned ${f(norm(turnedBy), 1)} degrees counter-clockwise seen from above`
        : `${c.item} faces ${f(norm(heading), 1)} degrees`;
      return { error, detail: tilt > tol ? `${said}, and leans ${f(tilt, 1)} degrees off upright` : said };
    }
    case 'keep-rest': {
      const named = new Set(m.spec.clauses.filter((x) => x.kind !== 'keep-rest').flatMap(clauseItems));
      let error = 0;
      const parts: string[] = [];
      for (const ref of Object.keys(m.spec.objects)) {
        if (named.has(ref)) continue;
        const k = keepError(m, ref, 'both');
        if (k.error > 1) parts.push(k.detail);
        error = Math.max(error, k.error);
      }
      const floorNow = m.now.floors.get(m.spec.floor);
      const floorBefore = m.before.floors.get(m.spec.floor);
      const eFloor = floorNow === undefined || floorBefore === undefined ? Infinity : Math.abs(floorNow - floorBefore) / m.posTol;
      if (eFloor > 1) parts.push('the floor moved');
      const camMoved = dist(m.now.camera.position, m.before.camera.position) + Math.abs(m.now.camera.fov - m.before.camera.fov);
      const eCam = camMoved < 1e-6 ? 0 : Infinity;
      if (eCam > 1) parts.push('the camera changed');
      error = Math.max(error, eFloor, eCam);
      return { error, detail: parts.join('; ') || 'everything else stayed' };
    }
    case 'screen-move': {
      const now = m.object(c.item);
      const before = m.object(c.item, 'before');
      if (!now || !before) return missing(c.item);
      const [x1, y1] = screenPoint(m.now.camera, now.center);
      const [x0, y0] = screenPoint(m.before.camera, before.center);
      const ex = c.dx ? intervalError(x1 - x0, c.dx) : 0;
      const ey = c.dy ? intervalError(y1 - y0, c.dy) : 0;
      return { error: Math.max(ex, ey), detail: `${c.item} moved ${f(x1 - x0)} across and ${f(y1 - y0)} down the picture` };
    }
    case 'in-view': {
      const o = m.object(c.item);
      if (!o) return missing(c.item);
      const margin = c.margin ?? VIEW_MARGIN;
      const p = screenPoint(m.now.camera, o.center);
      const e = Math.max(...p.map((x) => intervalError(x, [margin, 1 - margin])));
      return { error: Number.isFinite(e) ? e : Infinity, detail: `${c.item}'s center is at ${fv(p)} in the picture` };
    }
    case 'left-of':
    case 'right-of': {
      const a = m.object(c.item);
      const b = m.object(c.other);
      if (!a) return missing(c.item);
      if (!b) return missing(c.other);
      const xa = screenPoint(m.now.camera, a.center)[0];
      const xb = screenPoint(m.now.camera, b.center)[0];
      const margin = c.kind === 'left-of' ? xb - xa : xa - xb;
      return { error: Math.max(0, 1 - margin / ORDER_SPAN), detail: `${c.item} is ${f(Math.abs(xa - xb))} of the picture ${xa < xb ? 'left' : 'right'} of ${c.other}` };
    }
    case 'nearer': {
      const a = m.object(c.item);
      const b = m.object(c.other);
      if (!a) return missing(c.item);
      if (!b) return missing(c.other);
      const da = dist(a.center, m.now.camera.position);
      const db = dist(b.center, m.now.camera.position);
      return { error: Math.max(0, 1 - (db - da) / (0.1 * m.spec.scale)), detail: `${c.item} is ${f(da)} from the camera, ${c.other} ${f(db)}` };
    }
    case 'fill': {
      const rows = rowFraction(m.mask('edited', m.edited), m.size, colorToPaletteIndex(m.color(c.item)));
      return { error: intervalError(rows, c.range), detail: `${c.item} fills ${f(rows)} of the picture height` };
    }
    case 'visible': {
      const color = m.color(c.item);
      const index = colorToPaletteIndex(color);
      const count = (mask: Int8Array) => mask.reduce((s, x) => s + (x === index ? 1 : 0), 0);
      const shown = count(m.mask('edited', m.edited));
      const alone = count(m.mask(`alone:${color}`, isolate(m.edited, color)));
      const frac = alone === 0 ? 0 : shown / alone;
      return { error: (1 - frac) / (1 - c.min), detail: `${f(frac, 2)} of ${c.item} can be seen` };
    }
    case 'hidden': {
      const color = m.color(c.item);
      const index = colorToPaletteIndex(color);
      const count = (mask: Int8Array) => mask.reduce((s, x) => s + (x === index ? 1 : 0), 0);
      const shown = count(m.mask('edited', m.edited));
      const alone = count(m.mask(`alone:${color}`, isolate(m.edited, color)));
      // Nothing to see even alone (out of the picture) does not count as hidden behind something.
      if (alone === 0) return { error: Infinity, detail: `${c.item} is outside the picture` };
      const frac = shown / alone;
      return { error: frac / c.max, detail: `${f(frac, 2)} of ${c.item} can be seen` };
    }
    case 'looks-like': {
      if (!m.ctx.target) throw new Error('looks-like needs the target program');
      const a = m.mask('edited', m.edited);
      const b = m.mask('target', m.ctx.target);
      let error = 0;
      const low: string[] = [];
      for (const color of [m.spec.floor, ...Object.values(m.spec.objects)]) {
        const iou = maskIoU(a, b, colorToPaletteIndex(color));
        error = Math.max(error, (1 - iou) / (1 - c.iou));
        if (iou < c.iou) low.push(`${color} ${f(iou, 2)}`);
      }
      return { error, detail: low.length ? `overlap with the target below ${c.iou}: ${low.join(', ')}` : 'matches the target picture' };
    }
  }
}

/** Scores an edited program against a spec. */
export function judge(spec: Spec, edited: ASTNode, ctx: JudgeContext): Verdict {
  const m = new Measure(spec, edited, ctx);
  const order = [...spec.clauses.filter((c) => !needsRender(c)), ...spec.clauses.filter(needsRender)];
  const results = new Map<Clause, ClauseResult>();
  let geometricFail = false;
  for (const c of order) {
    if (ctx.cascade && geometricFail && needsRender(c)) {
      results.set(c, { clause: clauseText(c), pass: false, error: Infinity, detail: 'not checked until the other clauses pass', skipped: true });
      continue;
    }
    const s = scoreClause(m, c);
    const pass = s.error <= 1;
    if (!pass && !needsRender(c)) geometricFail = true;
    results.set(c, { clause: clauseText(c), pass, ...s });
  }
  const clauses = spec.clauses.map((c) => results.get(c)!);
  const score = clauses.length ? clauses.reduce((s, c) => s + softScore(c.error), 0) / clauses.length : 1;
  return { pass: clauses.every((c) => c.pass), score, clauses, renders: m.renders };
}

/** The failing clauses as lines an agent can read. */
export function verdictText(v: Verdict): string {
  if (v.pass) return 'PASS';
  return ['FAIL', ...v.clauses.filter((c) => !c.pass && !c.skipped).map((c) => `- ${c.clause}: ${c.detail}`)].join('\n');
}

export type { Vec3 };
