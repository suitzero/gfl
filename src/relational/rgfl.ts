/**
 * Relational GFL: scenes written as relations ("the green ball is on the
 * orange box", "the pink box stands at this point in the picture", "the red
 * ball is behind the blue box"), with a solver that turns them into world
 * coordinates. A language model writes the relations; the solver does the
 * arithmetic models get wrong (camera projection, heights, extents of turned
 * boxes).
 *
 * The solver's output is an ordinary scene (`SceneSpec`), so a relational
 * program is graded by exactly the same judge as a coordinate one.
 *
 *   (scene
 *     (camera :position [1.9 0.5 1.5] :fov 54)
 *     (floor dark-gray :y -0.6)
 *     (box orange :size [0.26 0.2 0.35] :turn 44 :on floor :at [2.31 5.02])
 *     (ball green :radius 0.145 :on orange)
 *     (ball red :radius 0.13 :on floor :behind orange)
 *     (ball yellow :radius 0.32 :height 1.36 :at [4.1 1.2] :fill 0.25))
 *
 * Every error and warning names the line and says which way to change it.
 */
import { readForms, ParseError, type SExpr, type List } from '../gfl/reader';
import { cameraBasis } from '../gfl/cpuRender';
import { COLOR_NAMES } from '../gfl/palette';
import type { Vec3 } from '../gfl/surreal';
import type { Part, SceneObject, SceneSpec } from '../eval/scenes';

/** The picture is an 8 x 8 grid: x runs 0 (left edge) to 8 (right edge), y 0 (top) to 8 (bottom). */
export const GRID = 8;

export type Where =
  | { kind: 'at'; at: [number, number] }
  | { kind: 'left-of' | 'right-of' | 'in-front-of' | 'behind'; of: string; gap: number }
  | { kind: 'centered' };

export type Heading = { kind: 'deg'; deg: number } | { kind: 'across' } | { kind: 'along' };

export interface RelObject {
  shape: 'ball' | 'box';
  color: string;
  line: number;
  radius?: number;
  size?: Vec3;
  heading?: Heading;
  /** 'floor', another object's color, or a world height for the center of an object in the air. */
  support: { kind: 'on'; on: string } | { kind: 'height'; y: number };
  where: Where;
  fill?: number;
}

export interface RelScene {
  camera: { position: Vec3; fov: number };
  floor: { y: number; color: string };
  objects: RelObject[];
}

export interface Note {
  line: number;
  message: string;
}

export class RelationError extends Error {
  notes: Note[];
  constructor(notes: Note[]) {
    super(notes.map((n) => `line ${n.line}: ${n.message}`).join('\n'));
    this.name = 'RelationError';
    this.notes = notes;
  }
}

// ---------------------------------------------------------------------------
// Reading

const fail = (line: number, message: string): never => {
  throw new RelationError([{ line, message }]);
};

const atomText = (f: SExpr | undefined): string | undefined =>
  f && (f.kind === 'symbol' || f.kind === 'string' || f.kind === 'keyword') ? f.value : undefined;

function num(f: SExpr | undefined, line: number, what: string): number {
  if (!f || f.kind !== 'number') fail(line, `${what} needs a number here`);
  return (f as { value: number }).value;
}

function vecN(f: SExpr | undefined, n: number, line: number, what: string): number[] {
  if (!f || f.kind !== 'list' || f.open !== '[' || f.items.length !== n || f.items.some((x) => x.kind !== 'number')) {
    fail(line, `${what} is written as [${n === 2 ? 'x y' : 'x y z'}] with ${n} numbers`);
  }
  return (f as List).items.map((x) => (x as { value: number }).value);
}

function colorName(f: SExpr | undefined, line: number): string {
  const c = atomText(f);
  if (!c || !COLOR_NAMES.includes(c)) fail(line, `expected a color name (one of the palette's names, like orange or dark-blue), got ${c ?? 'nothing'}`);
  return c as string;
}

const KEYS: Record<'ball' | 'box', string[]> = {
  ball: ['radius', 'on', 'height', 'at', 'left-of', 'right-of', 'in-front-of', 'behind', 'gap', 'fill'],
  box: ['size', 'turn', 'on', 'height', 'at', 'left-of', 'right-of', 'in-front-of', 'behind', 'gap', 'fill'],
};
const WHERE_KEYS = ['at', 'left-of', 'right-of', 'in-front-of', 'behind'] as const;

/** Parses relational source. Throws RelationError (with a line) or ParseError. */
export function readRelational(source: string): RelScene {
  const forms = readForms(source);
  const top = forms[0];
  if (forms.length !== 1 || top.kind !== 'list' || atomText(top.items[0]) !== 'scene') fail(top?.line ?? 1, 'a program is one (scene ...)');
  let camera: RelScene['camera'] | undefined;
  let floor: RelScene['floor'] | undefined;
  const objects: RelObject[] = [];
  for (const f of (top as List).items.slice(1)) {
    if (f.kind !== 'list' || f.open !== '(') fail(f.line, 'each line in a scene is a (camera ...), (floor ...), (ball ...) or (box ...)');
    const form = f as List;
    const head = atomText(form.items[0]);
    const line = form.line;
    if (head === 'camera') {
      const opts = keywords(form.items.slice(1), line, ['position', 'fov']);
      camera = { position: vecN(opts.position, 3, line, ':position') as Vec3, fov: opts.fov ? num(opts.fov, line, ':fov') : 45 };
      continue;
    }
    if (head === 'floor') {
      const color = colorName(form.items[1], line);
      const opts = keywords(form.items.slice(2), line, ['y']);
      floor = { color, y: num(opts.y, line, ':y') };
      continue;
    }
    if (head !== 'ball' && head !== 'box') fail(line, `unknown line (${head ?? '?'} ...): a scene holds camera, floor, ball and box`);
    const shape = head as 'ball' | 'box';
    const color = colorName(form.items[1], line);
    if (objects.some((o) => o.color === color)) fail(line, `there is already an object colored ${color}; objects are told apart by color`);
    const opts = keywords(form.items.slice(2), line, KEYS[shape]);
    const obj: RelObject = { shape, color, line, support: { kind: 'on', on: 'floor' }, where: { kind: 'centered' } };
    // With :fill the size comes from the picture, so a ball needs no radius of its own.
    if (shape === 'ball') obj.radius = opts.fill && !opts.radius ? 1 : num(opts.radius, line, `${color} ball: :radius`);
    else {
      obj.size = vecN(opts.size, 3, line, `${color} box: :size`) as Vec3;
      if (opts.turn) {
        const t = atomText(opts.turn);
        if (t === 'across' || t === 'along') obj.heading = { kind: t };
        else obj.heading = { kind: 'deg', deg: num(opts.turn, line, ':turn (degrees, or across / along)') };
      }
    }
    if (opts.on && opts.height) fail(line, `${color} ${shape} has both :on and :height; keep :on for something it rests on, :height for an object in the air`);
    if (opts.on) {
      const on = atomText(opts.on);
      if (!on) fail(line, `:on takes floor or another object's color, got ${on ?? 'nothing'}`);
      obj.support = { kind: 'on', on: on as string };
    } else if (opts.height) obj.support = { kind: 'height', y: num(opts.height, line, ':height') };
    else fail(line, `${color} ${shape} needs :on (floor or an object it rests on) or :height (world height of its center, for an object in the air)`);
    const wheres = WHERE_KEYS.filter((k) => opts[k]);
    if (wheres.length > 1) fail(line, `${color} ${shape} has ${wheres.map((w) => `:${w}`).join(' and ')}; give one place relation`);
    const gap = opts.gap ? num(opts.gap, line, ':gap') : 0;
    if (opts.gap && (!wheres.length || wheres[0] === 'at')) fail(line, ':gap goes with :left-of, :right-of, :in-front-of or :behind');
    if (wheres[0] === 'at') {
      const at = vecN(opts.at, 2, line, ':at') as [number, number];
      if (at.some((v) => v < -GRID / 2 || v > GRID * 1.5)) fail(line, `:at [${at.join(' ')}] is far outside the picture; both numbers go from 0 to ${GRID} (x from the left edge, y from the top), a little past an edge for an object cut off by the frame`);
      obj.where = { kind: 'at', at };
    } else if (wheres[0]) {
      const of = atomText(opts[wheres[0]]);
      if (!of) fail(line, `:${wheres[0]} takes another object's color`);
      obj.where = { kind: wheres[0], of: of as string, gap };
    } else if (obj.support.kind === 'on' && obj.support.on === 'floor') {
      fail(line, `${color} ${shape} on the floor needs a place: :at [x y] in the picture, or :left-of / :right-of / :in-front-of / :behind another object`);
    } else if (obj.support.kind === 'height') fail(line, `${color} ${shape} in the air needs :at [x y]`);
    if (opts.fill) {
      const v = num(opts.fill, line, ':fill');
      if (!(v > 0 && v <= 1)) fail(line, ':fill is a share of the picture height, above 0 and at most 1');
      obj.fill = v;
    }
    objects.push(obj);
  }
  if (!camera) fail(top.line, 'the scene needs a (camera :position [x y z] :fov degrees)');
  if (!floor) fail(top.line, 'the scene needs a (floor color :y height)');
  return { camera: camera!, floor: floor!, objects };
}

function keywords(items: SExpr[], line: number, allowed: string[]): Record<string, SExpr> {
  const out: Record<string, SExpr> = {};
  for (let i = 0; i < items.length; i += 2) {
    const k = items[i];
    if (k.kind !== 'keyword') fail(k.line ?? line, `expected a :keyword, got ${atomText(k) ?? 'a list'}`);
    const name = (k as { value: string }).value.replace(/^:/, '');
    if (!allowed.includes(name)) fail(k.line, `:${name} is not used here; this line takes ${allowed.map((a) => `:${a}`).join(' ')}`);
    if (out[name]) fail(k.line, `:${name} is given twice`);
    if (i + 1 >= items.length) fail(k.line, `:${name} needs a value`);
    out[name] = items[i + 1];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Solving

const DEG = 180 / Math.PI;

interface Placed {
  obj: RelObject;
  center: Vec3;
  yaw: number;
  /** Radius, or half extents. */
  size: number | Vec3;
}

const halfHeight = (p: { size: number | Vec3 }) => (typeof p.size === 'number' ? p.size : p.size[1]);
/** How far the object reaches from its center along a unit direction d in the floor plane [dx, dz]. */
function reach(p: { size: number | Vec3; yaw: number }, d: [number, number]): number {
  if (typeof p.size === 'number') return p.size;
  const a: [number, number] = [Math.cos(p.yaw), -Math.sin(p.yaw)];
  const b: [number, number] = [Math.sin(p.yaw), Math.cos(p.yaw)];
  return p.size[0] * Math.abs(d[0] * a[0] + d[1] * a[1]) + p.size[2] * Math.abs(d[0] * b[0] + d[1] * b[1]);
}

const norm2 = (v: [number, number]): [number, number] => {
  const l = Math.hypot(v[0], v[1]);
  return [v[0] / l, v[1] / l];
};

/** Where a world point appears in the picture, in grid units. */
export function toPicture(cam: RelScene['camera'], p: Vec3): [number, number] {
  const b = cameraBasis(cam);
  const d = [p[0] - cam.position[0], p[1] - cam.position[1], p[2] - cam.position[2]];
  const z = d[0] * b.forward[0] + d[1] * b.forward[1] + d[2] * b.forward[2];
  const u = (d[0] * b.right[0] + d[1] * b.right[1] + d[2] * b.right[2]) * b.focal / z;
  const v = (d[0] * b.up[0] + d[1] * b.up[1] + d[2] * b.up[2]) * b.focal / z;
  return [(u + 0.5) * GRID, (0.5 - v) * GRID];
}

/** The world point at height y that appears at picture point [x, y] (grid units), or null above the horizon. */
function fromPicture(cam: RelScene['camera'], at: [number, number], height: number): Vec3 | null {
  const b = cameraBasis(cam);
  const u = at[0] / GRID - 0.5;
  const v = 0.5 - at[1] / GRID;
  const dir = [0, 1, 2].map((a) => u * b.right[a] + v * b.up[a] + b.focal * b.forward[a]);
  if (Math.abs(dir[1]) < 1e-9) return null;
  const t = (height - cam.position[1]) / dir[1];
  if (!(t > 0)) return null;
  return [cam.position[0] + t * dir[0], height, cam.position[2] + t * dir[2]];
}

/** Picture row of the horizon for objects whose center is at this height. */
function horizonRow(cam: RelScene['camera'], height: number): number {
  for (let r = GRID; r >= 0; r -= 0.05) if (!fromPicture(cam, [GRID / 2, r], height)) return r;
  return 0;
}

export interface Solved {
  scene: SceneSpec;
  /** Things that solve but look wrong: overlaps, objects off their support. Each names a line and a direction. */
  warnings: Note[];
}

/** Solves the relations into a scene. Throws RelationError with every problem it finds, each with its line. */
export function solveRelational(rel: RelScene, id = 'relational', frameHalf = 1): Solved {
  const byColor = new Map(rel.objects.map((o) => [o.color, o]));
  const placed = new Map<string, Placed>();
  const errors: Note[] = [];
  const warnings: Note[] = [];
  const visiting = new Set<string>();
  const cam = rel.camera;
  const fwd = norm2([-cam.position[0], -cam.position[2]]);
  /** Picture-right along the floor. */
  const right: [number, number] = [-fwd[1], fwd[0]];
  const name = (o: RelObject) => `${o.color} ${o.shape}`;

  const place = (o: RelObject): Placed | null => {
    const done = placed.get(o.color);
    if (done) return done;
    if (visiting.has(o.color)) {
      errors.push({ line: o.line, message: `${name(o)} depends on itself through its relations; one object in the loop needs :at` });
      return null;
    }
    visiting.add(o.color);
    const dep = (color: string, what: string): Placed | null => {
      const other = byColor.get(color);
      if (!other) {
        errors.push({ line: o.line, message: `${what} ${color}: no object is ${color}. The objects are ${[...byColor.keys()].join(', ')}` });
        return null;
      }
      if (other === o) {
        errors.push({ line: o.line, message: `${what} names the ${name(o)} itself` });
        return null;
      }
      return place(other);
    };
    let size: number | Vec3 = o.shape === 'ball' ? o.radius! : [...o.size!] as Vec3;
    if (typeof size === 'number' ? !(size > 0) : size.some((s) => !(s > 0))) {
      errors.push({ line: o.line, message: `${name(o)} needs a size above 0` });
      visiting.delete(o.color);
      return null;
    }
    let yaw = 0;
    if (o.heading?.kind === 'deg') yaw = o.heading.deg / DEG;
    else if (o.heading) {
      const s = size as Vec3;
      // Heading of the box's own x axis: picture-right for its long side (across), or into the picture (along).
      const longIsX = s[0] >= s[2];
      const acrossX = Math.atan2(-right[1], right[0]);
      const alongX = Math.atan2(-fwd[1], fwd[0]);
      yaw = o.heading.kind === 'across' ? (longIsX ? acrossX : alongX) : (longIsX ? alongX : acrossX);
    }
    let supportTop: number;
    let supporter: Placed | null = null;
    if (o.support.kind === 'on') {
      if (o.support.on === 'floor') supportTop = rel.floor.y;
      else {
        supporter = dep(o.support.on, ':on');
        if (!supporter) { visiting.delete(o.color); return null; }
        if (supporter.obj.shape === 'ball') {
          errors.push({ line: o.line, message: `:on ${supporter.obj.color}: the ${name(supporter.obj)} is round, so nothing can rest on it. Put the ${name(o)} on a box or the floor` });
          visiting.delete(o.color);
          return null;
        }
        supportTop = supporter.center[1] + halfHeight(supporter);
      }
    } else supportTop = NaN;
    const sizeForHeight = () => halfHeight({ size });
    let centerY = o.support.kind === 'on' ? supportTop + sizeForHeight() : o.support.y;

    let xz: [number, number] | null = null;
    const w = o.where;
    if (w.kind === 'centered') {
      if (supporter) xz = [supporter.center[0], supporter.center[2]];
    } else if (w.kind === 'at') {
      // :at is where the object stands: the middle of its base on its support, or its center if it is in the air.
      const anchorY = o.support.kind === 'on' ? supportTop : centerY;
      const p = fromPicture(cam, w.at, anchorY);
      if (!p) {
        errors.push({ line: o.line, message: `:at [${w.at.join(' ')}] is above the horizon for the ${name(o)}: ${o.support.kind === 'on' ? 'where it stands' : 'at its height'} it can only be below row ${horizonRow(cam, anchorY).toFixed(1)}. Move it down the picture (raise the second number)` });
      } else xz = [p[0], p[2]];
    } else {
      const other = dep(w.of, `:${w.kind}`);
      if (other) {
        let d: [number, number];
        if (w.kind === 'left-of') d = [-right[0], -right[1]];
        else if (w.kind === 'right-of') d = right;
        else if (w.kind === 'in-front-of') d = [-fwd[0], -fwd[1]];
        else d = norm2([other.center[0] - cam.position[0], other.center[2] - cam.position[2]]);
        const dist = reach(other, d) + reach({ size, yaw }, d) + w.gap;
        xz = [other.center[0] + d[0] * dist, other.center[2] + d[1] * dist];
      }
    }
    if (!xz) { visiting.delete(o.color); return null; }

    if (o.fill !== undefined) {
      // Scale about the center so the height takes that share of the picture, as GFL's (fill ...) does.
      const c: Vec3 = [xz[0], centerY, xz[1]];
      const b = cameraBasis(cam);
      const along = [0, 1, 2].reduce((n, a) => n + (c[a] - cam.position[a]) * b.forward[a], 0);
      if (o.shape === 'ball') {
        const dist = Math.hypot(c[0] - cam.position[0], c[1] - cam.position[1], c[2] - cam.position[2]);
        size = (o.fill * dist) / (2 * b.focal);
      } else {
        const k = (o.fill * along) / (b.focal * 2 * (size as Vec3)[1]);
        size = (size as Vec3).map((s) => s * k) as Vec3;
      }
      if (o.support.kind === 'on') {
        warnings.push({ line: o.line, message: `:fill on a ${name(o)} that rests on something grows it upward from where it stands; its center moves` });
        centerY = supportTop + halfHeight({ size });
      }
    }

    if (supporter) {
      // Is the object's center over the support's top?
      const local = [xz[0] - supporter.center[0], xz[1] - supporter.center[2]];
      const cy = Math.cos(supporter.yaw);
      const sy = Math.sin(supporter.yaw);
      // Into the support's own frame (undo its yaw).
      const lx = local[0] * cy - local[1] * sy;
      const lz = local[0] * sy + local[1] * cy;
      const s = supporter.size as Vec3;
      if (Math.abs(lx) > s[0] || Math.abs(lz) > s[2]) {
        const top: Vec3 = [supporter.center[0], supportTop, supporter.center[2]];
        const want = toPicture(cam, [top[0], centerY, top[2]]);
        const have = toPicture(cam, [xz[0], centerY, xz[1]]);
        errors.push({ line: o.line, message: `the ${name(o)} is :on ${supporter.obj.color} but not over its top: ${direction(have, want)} (the middle of the top is at [${want.map((v) => v.toFixed(2)).join(' ')}])` });
      }
    }

    const result: Placed = { obj: o, center: [xz[0], centerY, xz[1]], yaw, size };
    placed.set(o.color, result);
    visiting.delete(o.color);
    return result;
  };

  for (const o of rel.objects) place(o);
  if (errors.length) throw new RelationError(dedupe(errors));

  // Overlaps between objects on the same level: legal, but almost never meant.
  const list = [...placed.values()];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const ya: [number, number] = [a.center[1] - halfHeight(a), a.center[1] + halfHeight(a)];
      const yb: [number, number] = [b.center[1] - halfHeight(b), b.center[1] + halfHeight(b)];
      if (ya[1] <= yb[0] + 1e-6 || yb[1] <= ya[0] + 1e-6) continue;
      const dx = b.center[0] - a.center[0];
      const dz = b.center[2] - a.center[2];
      const len = Math.hypot(dx, dz);
      if (len < 1e-9) {
        warnings.push({ line: b.obj.line, message: `the ${name(b.obj)} is in the same spot as the ${name(a.obj)} (line ${a.obj.line})` });
        continue;
      }
      const d: [number, number] = [dx / len, dz / len];
      const overlap = reach(a, d) + reach(b, d) - len;
      if (overlap > 0.01 * frameHalf) {
        const later = b;
        const from = toPicture(cam, later.center);
        const to = toPicture(cam, [later.center[0] + d[0] * overlap, later.center[1], later.center[2] + d[1] * overlap]);
        warnings.push({ line: later.obj.line, message: `the ${name(later.obj)} runs into the ${name(a.obj)} (line ${a.obj.line}) by about ${overlap.toFixed(2)}: ${direction(from, to)} to clear it` });
      }
    }
  }

  const objects: SceneObject[] = rel.objects.map((o) => {
    const p = placed.get(o.color)!;
    const part: Part = o.shape === 'ball'
      ? { shape: 'sphere', center: round3(p.center), size: round(p.size as number) }
      : { shape: 'box', center: round3(p.center), size: round3(p.size as Vec3), ...(Math.abs(p.yaw) > 1e-9 ? { yaw: round(p.yaw) } : {}) };
    return {
      id: `${o.color}-${o.shape === 'ball' ? 'ball' : 'box'}`, color: o.color, parts: [part],
      ...(o.support.kind === 'on' ? { restsOn: o.support.on === 'floor' ? 'floor' : `${o.support.on}-${byColor.get(o.support.on)!.shape}` } : {}),
    };
  });
  return { scene: { id, camera: rel.camera, floor: rel.floor, objects, frameHalf }, warnings };
}

const round = (x: number) => {
  const r = Math.round(x * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
};
const round3 = (v: Vec3) => v.map(round) as Vec3;

/** "move it about 0.4 right and 0.2 down" in picture grid units. */
export function direction(have: [number, number], want: [number, number]): string {
  const dx = want[0] - have[0];
  const dy = want[1] - have[1];
  const parts: string[] = [];
  if (Math.abs(dx) >= 0.05) parts.push(`${Math.abs(dx).toFixed(1)} ${dx > 0 ? 'right' : 'left'}`);
  if (Math.abs(dy) >= 0.05) parts.push(`${Math.abs(dy).toFixed(1)} ${dy > 0 ? 'down' : 'up'}`);
  return parts.length ? `move it about ${parts.join(' and ')} in the picture` : 'move it a hair';
}

function dedupe(notes: Note[]): Note[] {
  const seen = new Set<string>();
  return notes.filter((n) => {
    const k = `${n.line}:${n.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).sort((a, b) => a.line - b.line);
}

/** Reads and solves in one go. */
export function compileRelational(source: string, id?: string, frameHalf?: number): Solved {
  try {
    return solveRelational(readRelational(source), id, frameHalf);
  } catch (e) {
    if (e instanceof ParseError) throw new RelationError([{ line: e.line, message: e.message.replace(/ at line \d+, column \d+$/, '') }]);
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Writing a scene relationally

const fmt = (x: number, digits = 3) => {
  const r = Math.round(x * 10 ** digits) / 10 ** digits;
  return String(Object.is(r, -0) ? 0 : r);
};

/**
 * Writes a scene in relational form: objects on the floor or on a box get :on,
 * objects in the air :height, and every object's place is where it stands in
 * the picture (:at, grid units, two decimals where that is precise enough): the
 * middle of its base, or its center for an object in the air. An object on a box is
 * written :at too, so moving the box does not silently move what sits on it.
 */
export function encodeRelational(scene: SceneSpec): string {
  const colorOf = new Map(scene.objects.map((o) => [o.id, o.color]));
  const lines = [
    '(scene',
    `  (camera :position [${scene.camera.position.map((v) => fmt(v)).join(' ')}] :fov ${fmt(scene.camera.fov)})`,
    `  (floor ${scene.floor.color} :y ${fmt(scene.floor.y)})`,
  ];
  for (const o of scene.objects) {
    if (o.parts.length !== 1) throw new Error(`relational form writes one-part objects only (${o.id})`);
    const p = o.parts[0];
    // Where it stands: the middle of its base, for an object on something; its center, for one in the air.
    const h = typeof p.size === 'number' ? p.size : p.size[1];
    const anchor: Vec3 = o.restsOn ? [p.center[0], p.center[1] - h, p.center[2]] : p.center;
    const at = toPicture(scene.camera, anchor);
    // Two decimals, or more where the ray meets the object's height at a grazing angle and a
    // hundredth of a cell would move the object noticeably (far away, or near the horizon).
    let digits = 2;
    for (; digits < 5; digits++) {
      const back = fromPicture(scene.camera, at.map((v) => Number(fmt(v, digits))) as [number, number], anchor[1]);
      if (back && Math.hypot(back[0] - p.center[0], back[2] - p.center[2]) < 0.005 * scene.frameHalf) break;
    }
    const support = o.restsOn ? `:on ${o.restsOn === 'floor' ? 'floor' : colorOf.get(o.restsOn)}` : `:height ${fmt(p.center[1])}`;
    const place = `:at [${at.map((v) => fmt(v, digits)).join(' ')}]`;
    if (p.shape === 'sphere') lines.push(`  (ball ${o.color} :radius ${fmt(p.size as number)} ${support} ${place})`);
    else {
      const turn = p.yaw ? ` :turn ${fmt(p.yaw * DEG, 1)}` : '';
      lines.push(`  (box ${o.color} :size [${(p.size as Vec3).map((v) => fmt(v)).join(' ')}]${turn} ${support} ${place})`);
    }
  }
  return `${lines.join('\n')})`;
}
