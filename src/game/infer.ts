/**
 * Recovering a cart from play: frames and buttons in, the shortest cart out.
 *
 * 1. See: every frame is turned into objects (perceive.ts), followed across
 *    frames into tracks.
 * 2. Explain each track's x and y over time with a small library of motion
 *    rules, each written as cart code: stays put, moved by two buttons,
 *    bounces between two walls, scrolls and wraps around (optionally faster
 *    after every wrap), falls and flaps on a button press, or jumps to a new
 *    place, taken from the frame number, whenever another track wraps. Each
 *    rule's numbers are fitted by simulating the rule as a cart and matching
 *    the track.
 * 3. Assemble: starting from the backdrop alone, keep adding the object or
 *    rule upgrade that removes the most frame error per added character,
 *    measured by playing the candidate cart on the training runs. Every cart
 *    on the way is a candidate answer for the budgets it fits.
 *
 * Every number a rule uses is fitted from frames; the hidden cart's source is
 * never read.
 */
import { LIGHT } from './light';
import { PALETTE } from '../gfl/palette';
import { gflChars, minifyGFL } from '../inverse/charCount';
import { shortNumber, SHORT_COLORS } from '../inverse/shortScene';
import { BACKDROP_NORMALS, drawScene, sceneFromProgram } from '../inverse/photoSearch';
import { normalize, type Vec3 } from '../gfl/interpreter';
import { parseCart, runCart, type Cart, type Input } from './cart';
import { cartFrames, frameError } from './play';
import { parseGFL } from '../gfl/parser';
import { trackBlobs, viewFrame, type Track } from './perceive';

// ---------------------------------------------------------------- rules

export type Rule =
  | { kind: 'const'; c: number }
  | { kind: 'drive'; s0: number; a: number; plus: 'R' | 'U'; minus: 'L' | 'D'; lo: number; hi: number }
  | { kind: 'bounce'; s0: number; u0: number; lo: number; hi: number }
  | { kind: 'scroll'; s0: number; v: number; lo: number; hi: number }
  | { kind: 'speedup'; s0: number; v0: number; dv: number; vmax: number; lo: number; hi: number }
  | { kind: 'flap'; s0: number; jump: number; g: number; vmin: number; lo: number; hi: number }
  | { kind: 'respawn'; s0: number; src: number; a: number; b: number; c: number }
  | { kind: 'linear'; s0: number; v: number }
  | { kind: 'wave'; c: number; amp: number; w: number; phase: number }
  /**
   * Bounces off the top, and off a line at the bottom only while another object (a paddle) is under it;
   * when it misses, it falls on and comes back at `to` once below `reset`. `ax` and `px` are the coordinate
   * indexes of its own x and of the paddle's x.
   */
  | { kind: 'catch'; s0: number; u0: number; hi: number; lo: number; w: number; reset: number; to: number; ax: number; px: number };

export const RULE_KINDS = ['const', 'linear', 'wave', 'drive', 'bounce', 'scroll', 'speedup', 'flap', 'respawn', 'catch'] as const;

/** Rules that need no state: the picture computes them from the frame number. */
function closedForm(rule: Rule, k: number): number | null {
  if (rule.kind === 'linear') return rule.s0 + rule.v * k;
  if (rule.kind === 'wave') return rule.c + rule.amp * Math.sin(rule.w * k + rule.phase);
  return null;
}

const num = (x: number, d = 3) => shortNumber(x, d);

/** Cart code for one rule: state pairs, step pairs, and how the picture reads the value. */
interface Code { state: [string, string][]; step: [string, string][]; ref: string }

/** The wrap test of a scrolling rule, written against its variable: when it holds, the value jumps. */
function wrapTest(rule: Rule, v: string, speed?: string): string | null {
  if (rule.kind === 'scroll') return rule.v < 0 ? `(< ${v} ${num(rule.lo)})` : `(> ${v} ${num(rule.hi)})`;
  if (rule.kind === 'speedup') return rule.v0 < 0 ? `(< ${v} ${num(rule.lo)})` : `(> ${v} ${num(rule.hi)})`;
  void speed;
  return null;
}

function ruleCode(rule: Rule, names: string[], srcName?: string, srcRule?: Rule, xRef?: string, pRef?: string): Code {
  const [n, m, k] = names;
  switch (rule.kind) {
    case 'const': return { state: [], step: [], ref: num(rule.c) };
    case 'drive':
      return { state: [[n, num(rule.s0)]], step: [[n, `(max ${num(rule.lo)}(min ${num(rule.hi)}(+ ${n}(* ${num(rule.a)}(- ${rule.plus} ${rule.minus})))))`]], ref: n };
    case 'bounce': {
      const symmetric = Math.abs(rule.lo + rule.hi) < 1e-9;
      const test = symmetric ? `(> (abs (+ ${n} ${m}))${num(rule.hi)})` : `(or (> (+ ${n} ${m})${num(rule.hi)})(< (+ ${n} ${m})${num(rule.lo)}))`;
      return { state: [[n, num(rule.s0)], [m, num(rule.u0)]], step: [[n, `(+ ${n} ${m})`], [m, `(if ${test}(- ${m})${m})`]], ref: n };
    }
    case 'scroll': {
      const reset = rule.v < 0 ? rule.hi : rule.lo;
      return { state: [[n, num(rule.s0)]], step: [[n, `(if ${wrapTest(rule, n)} ${num(reset)}(+ ${n} ${num(rule.v)}))`]], ref: n };
    }
    case 'speedup': {
      const reset = rule.v0 < 0 ? rule.hi : rule.lo;
      const test = wrapTest(rule, n)!;
      const faster = rule.v0 < 0 ? `(max ${num(-rule.vmax)}(- ${m} ${num(rule.dv)}))` : `(min ${num(rule.vmax)}(+ ${m} ${num(rule.dv)}))`;
      return {
        state: [[n, num(rule.s0)], [m, num(rule.v0)]],
        step: [[n, `(if ${test} ${num(reset)}(+ ${n} ${m}))`], [m, `(if ${test} ${faster} ${m})`]],
        ref: n,
      };
    }
    case 'flap':
      return {
        state: [[n, num(rule.s0)], [m, '0'], [k, '0']],
        step: [[m, `(if (and A (not ${k}))${num(rule.jump)}(max ${num(rule.vmin)}(- ${m} ${num(rule.g)})))`], [k, 'A'], [n, `(max ${num(rule.lo)}(min ${num(rule.hi)}(+ ${n} ${m})))`]],
        ref: n,
      };
    case 'catch': {
      const hit = `(and (< (+ ${n} ${m})${num(rule.lo)})(> ${n} ${num(rule.lo)})(< (abs (- ${xRef ?? 0} ${pRef ?? 0}))${num(rule.w)}))`;
      return {
        state: [[n, num(rule.s0)], [m, num(rule.u0)]],
        step: [[n, `(if (< ${n} ${num(rule.reset)})${num(rule.to)}(+ ${n} ${m}))`], [m, `(if (or (> (+ ${n} ${m})${num(rule.hi)})${hit})(- ${m})${m})`]],
        ref: n,
      };
    }
    case 'linear': return { state: [], step: [], ref: `(+ ${num(rule.s0)}(* ${num(rule.v, 5)} f))` };
    case 'wave': return { state: [], step: [], ref: `(+ ${num(rule.c)}(* ${num(rule.amp)}(sin (+ (* ${num(rule.w, 5)} f)${num(rule.phase)}))))` };
    case 'respawn': {
      const test = srcRule && srcName ? wrapTest(srcRule, srcName) : null;
      if (!test) return { state: [], step: [], ref: num(rule.s0) };
      return { state: [[n, num(rule.s0)]], step: [[n, `(if ${test}(+ (mod (* f ${num(rule.a, 4)})${num(rule.b)})${num(rule.c)})${n})`]], ref: n };
    }
  }
}

const variablesOf = (rule: Rule) => ({ const: 0, linear: 0, wave: 0, drive: 1, bounce: 2, scroll: 1, speedup: 2, flap: 3, respawn: 1, catch: 2 })[rule.kind];

// ---------------------------------------------------------------- objects and carts

/**
 * A counter that widens a box: it adds one whenever coordinate `y` crosses `at` (downward for dir -1, upward
 * for 1) while coordinate `x` is within `w` of coordinate `p` (or always, when `p` is -1), and the box's
 * half width is `base + step * count`. A score bar.
 */
export interface Count {
  kind: 'count';
  base: number;
  step: number;
  y: number;
  x: number;
  p: number;
  at: number;
  w: number;
  dir: 1 | -1;
}

export interface ObjectModel {
  color: number;
  kind: 'sphere' | 'box';
  /** Half extents on screen (sphere: hw is the radius). */
  hw: number;
  hh: number;
  x: Rule;
  y: Rule;
  /** A box whose width counts events. */
  grow?: Count;
}

export interface Model {
  backdrop: { color: number; tilt: number };
  objects: ObjectModel[];
}

const NAME_POOL = 'abcdeghijkmnopqrstuvwxyz'.split('');

/** A coordinate's value at frame 0, as a number. */
function startValue(rule: Rule): number {
  const c = closedForm(rule, 0);
  if (c !== null) return c;
  return (rule as { s0?: number }).s0 ?? 0;
}

/** The model as cart source, minified. */
export function modelSource(model: Model): string {
  const state: [string, string][] = [], step: [string, string][] = [];
  const pictures: string[] = [];
  let next = 0;
  const fresh = (count: number) => {
    const out: string[] = [];
    for (let i = 0; i < count; i++, next++) out.push(next < NAME_POOL.length ? NAME_POOL[next] : `${NAME_POOL[next % NAME_POOL.length]}${Math.floor(next / NAME_POOL.length)}`);
    return out;
  };
  // Names first, so respawn rules can point at the variable of the rule they follow.
  const coordRules: Rule[] = model.objects.flatMap((o) => [o.x, o.y]);
  const coordNames = coordRules.map((r) => fresh(variablesOf(r)));
  // Rules that read other coordinates (catch) are written second, once every other coordinate's reference is known.
  const refs: string[] = [];
  const write = (rule: Rule, i: number) => {
    const src = rule.kind === 'respawn' ? rule.src : -1;
    const code = rule.kind === 'catch'
      ? ruleCode(rule, coordNames[i], undefined, undefined, refs[rule.ax], refs[rule.px])
      : ruleCode(rule, coordNames[i], src >= 0 ? coordNames[src]?.[0] : undefined, src >= 0 ? coordRules[src] : undefined);
    state.push(...code.state);
    step.push(...code.step);
    refs[i] = code.ref;
  };
  coordRules.forEach((rule, i) => { if (rule.kind !== 'catch') write(rule, i); });
  coordRules.forEach((rule, i) => { if (rule.kind === 'catch') write(rule, i); });
  // Counters last: they read the coordinates. `o` keeps last frame's value, so a crossing is last above, now below.
  const widths = model.objects.map((o) => {
    const c = o.grow;
    if (!c) return null;
    const [prev, count] = fresh(2);
    const yRef = refs[c.y], start = startValue(coordRules[c.y]);
    const cross = c.dir < 0 ? `(> ${prev} ${num(c.at)})(< ${yRef} ${num(c.at)})` : `(< ${prev} ${num(c.at)})(> ${yRef} ${num(c.at)})`;
    const near = c.p >= 0 ? `(< (abs (- ${refs[c.x]} ${refs[c.p]}))${num(c.w)})` : '';
    state.push([prev, num(start)], [count, '0']);
    step.push([prev, yRef], [count, `(+ ${count}(and ${cross}${near}))`]);
    return `(+ ${num(c.base)}(* ${num(c.step)} ${count}))`;
  });
  const b = model.backdrop;
  const paint = (color: number, g: string) => (color === 7 ? g : `(material :color${SHORT_COLORS[color]}${g})`);
  pictures.push(paint(b.color, `(plane :normal[${BACKDROP_NORMALS[b.tilt].join(' ')}]:offset ${num(3 * normalize([...BACKDROP_NORMALS[b.tilt]] as Vec3)[2], 1)})`));
  model.objects.forEach((o, i) => {
    const x = refs[i * 2], y = refs[i * 2 + 1];
    const g = o.kind === 'sphere'
      ? `(sphere :radius ${num(o.hw, 2)} :center[${x} ${y} 0])`
      : `(translate :offset[${x} ${y} 0](box :size[${widths[i] ?? num(o.hw, 2)} ${num(o.hh, 2)} ${num(o.grow ? o.hh : Math.min(o.hw, o.hh), 2)}]))`;
    pictures.push(paint(o.color, g));
  });
  const stateForm = `(state ${state.map(([a, v]) => `${a} ${v}`).join(' ')})`;
  const stepForm = step.length ? `(step ${step.map(([a, e]) => `${a} ${e}`).join(' ')})` : '';
  const picture = pictures.length === 1 ? pictures[0] : `(union${pictures.join('')})`;
  return minifyGFL(stateForm + stepForm + picture);
}

// ---------------------------------------------------------------- fitting one coordinate

export interface Observed {
  inputs: Input[][];
  /** Per run, per frame: the value seen, or NaN. */
  values: Float64Array[];
}

/** Values of one coordinate under a rule, by running it as a small cart. `src` is the rule it follows, for respawn. */
function simulate(rule: Rule, inputs: readonly Input[][], dep?: Rule | Rule[]): number[][] {
  if (closedForm(rule, 0) !== null) return inputs.map((run) => Array.from({ length: run.length + 1 }, (_, k) => closedForm(rule, k)!));
  const deps = dep === undefined ? [] : Array.isArray(dep) ? dep : [dep];
  const objects: ObjectModel[] = [];
  const dot = (x: Rule): ObjectModel => ({ color: 7, kind: 'sphere', hw: 0.05, hh: 0.05, x, y: { kind: 'const', c: 0 } });
  let target = 0;
  if (rule.kind === 'respawn' && deps[0]) {
    objects.push(dot(deps[0]), dot({ ...rule, src: 0 }));
    target = 1;
  } else if (rule.kind === 'catch' && deps.length === 2) {
    objects.push(dot(deps[0]), dot(deps[1]), dot({ ...rule, ax: 0, px: 2 }));
    target = 2;
  } else {
    objects.push(dot(rule));
  }
  const cart = parseCart(modelSource({ backdrop: { color: 0, tilt: 0 }, objects }));
  // The variable the picture reads for the target coordinate is the first of its names.
  const before = objects.slice(0, target).reduce((s, o) => s + variablesOf(o.x) + variablesOf(o.y), 0);
  return inputs.map((run) => runCart(cart, run).map((s) => (variablesOf(rule) ? s[before] : (rule as { c?: number; s0?: number }).c ?? (rule as { s0: number }).s0)));
}

export function ruleError(rule: Rule, obs: Observed, src?: Rule | Rule[]): number {
  let sum = 0, n = 0;
  let sims: number[][];
  try {
    sims = simulate(rule, obs.inputs, src);
  } catch {
    return Infinity;
  }
  sims.forEach((sim, r) => {
    const values = obs.values[r];
    for (let k = 0; k < values.length; k++) {
      if (Number.isNaN(values[k])) continue;
      sum += (sim[k] - values[k]) ** 2;
      n++;
    }
  });
  return n ? Math.sqrt(sum / n) : Infinity;
}

/** Coordinate search with shrinking steps. */
function refine(start: number[], steps: number[], loss: (p: number[]) => number, rounds = 7): { params: number[]; loss: number } {
  let params = start.slice(), best = loss(params);
  const s = steps.slice();
  for (let round = 0; round < rounds; round++) {
    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < params.length; i++) {
        for (const dir of [1, -1]) {
          const trial = params.slice();
          trial[i] += dir * s[i];
          const l = loss(trial);
          if (l < best - 1e-12) { best = l; params = trial; improved = true; }
        }
      }
    }
    for (let i = 0; i < s.length; i++) s[i] /= 2;
  }
  return { params, loss: best };
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

function stats(obs: Observed) {
  const all: number[] = [], diffs: number[] = [], firsts: number[] = [];
  const pairs: { d: number; input: Input; prev: number }[] = [];
  obs.values.forEach((v, r) => {
    let first = NaN;
    for (let k = 0; k < v.length; k++) {
      if (Number.isNaN(v[k])) continue;
      all.push(v[k]);
      if (Number.isNaN(first)) first = k === 0 ? v[k] : NaN;
      if (k + 1 < v.length && !Number.isNaN(v[k + 1])) {
        diffs.push(v[k + 1] - v[k]);
        pairs.push({ d: v[k + 1] - v[k], input: obs.inputs[r][k] ?? {}, prev: k > 0 && !Number.isNaN(v[k - 1]) ? v[k] - v[k - 1] : NaN });
      }
    }
    firsts.push(first);
  });
  // Change between valid samples up to 60 frames apart, so a wrap hidden off screen still shows as a jump.
  const spans: number[] = [];
  obs.values.forEach((v) => {
    let last = -1;
    for (let k = 0; k < v.length; k++) {
      if (Number.isNaN(v[k])) continue;
      if (last >= 0 && k - last <= 60) spans.push(v[k] - v[last]);
      last = k;
    }
  });
  const s0 = median(firsts.filter((x) => !Number.isNaN(x)));
  // Where the value most likely started if it moved at a steady `v` before it was first seen.
  const startAt = (v: number) => median(obs.values.map((vals) => {
    const k = vals.findIndex((x) => !Number.isNaN(x));
    return k < 0 ? NaN : vals[k] - v * k;
  }).filter((x) => !Number.isNaN(x)));
  const lo = Math.min(...all), hi = Math.max(...all);
  // Mean, not median: positions are rounded to pixels, so a slow object's steps are mostly 0 with an occasional pixel.
  const steady = diffs.map(Math.abs).filter((d) => d < 0.3);
  const typical = steady.length ? steady.reduce((a, b) => a + b, 0) / steady.length : 0;
  return { all, diffs, pairs, spans, s0, startAt, lo, hi, typical, firstDiff: obs.values[0] && !Number.isNaN(obs.values[0][0]) && !Number.isNaN(obs.values[0][1]) ? obs.values[0][1] - obs.values[0][0] : median(diffs) };
}

export interface Fit { rule: Rule; error: number }

/** Fits every rule kind that applies to one coordinate. `wrappers` are fitted coordinates that wrap, for respawn rules. */
/**
 * Speed, start and turning levels of something that goes back and forth at a steady speed, read from its
 * straight stretches. Between turns the value moves by exactly the speed each frame, so a line with that slope
 * fits each stretch, and two neighbouring lines meet at the peak the object reached. A cart reverses the
 * frame after the next value would pass the level, so the level lies within one step below each top peak
 * (above each bottom one); the middle of what every peak allows is the estimate.
 */
export function bounceLevels(obs: Observed): { s0: number; u0: number; hi: number; lo: number } | null {
  type Seg = { run: number; ks: number[]; vs: number[] };
  const segs: Seg[] = [];
  obs.values.forEach((v, run) => {
    let cur: Seg | null = null;
    const close = () => { if (cur && cur.ks.length >= 4) segs.push(cur); cur = null; };
    for (let k = 0; k < v.length; k++) {
      if (Number.isNaN(v[k])) { close(); continue; }
      // A turn: the value two frames on and two frames back are on the same side.
      const a = v[k - 2], b = v[k + 2];
      const turn = !Number.isNaN(a) && !Number.isNaN(b) && a !== undefined && b !== undefined && (v[k] - a) * (b - v[k]) < 0 && Math.abs(v[k] - a) > 0.02 && Math.abs(b - v[k]) > 0.02;
      if (turn && cur && cur.ks.length) {
        const turnAt = (v[k] - a) > 0 ? (v[k + 1] > v[k] ? k + 1 : (v[k - 1] > v[k] ? k - 1 : k)) : (v[k + 1] < v[k] ? k + 1 : (v[k - 1] < v[k] ? k - 1 : k));
        if (turnAt !== cur.ks[cur.ks.length - 1]) { close(); }
      }
      if (!cur) cur = { run, ks: [], vs: [] };
      cur.ks.push(k); cur.vs.push(v[k]);
    }
    close();
  });
  // Trim the ends of each stretch, where the turn may sit, and fit slopes.
  const lines = segs.map((sg) => {
    const ks = sg.ks.slice(1, -1), vs = sg.vs.slice(1, -1);
    const n = ks.length, mk = ks.reduce((p, q) => p + q, 0) / n, mv = vs.reduce((p, q) => p + q, 0) / n;
    const sxx = ks.reduce((p, k) => p + (k - mk) ** 2, 0);
    const slope = sxx > 0 ? ks.reduce((p, k, i) => p + (k - mk) * (vs[i] - mv), 0) / sxx : 0;
    return { run: sg.run, first: sg.ks[0], last: sg.ks[sg.ks.length - 1], n, mk, mv, slope };
  }).filter((l) => l.n >= 3 && Math.abs(l.slope) > 0.002);
  if (lines.length < 3) return null;
  const total = lines.reduce((p, l) => p + l.n, 0);
  const speed = lines.reduce((p, l) => p + Math.abs(l.slope) * l.n, 0) / total;
  const at = (l: (typeof lines)[number], k: number) => l.mv + Math.sign(l.slope) * speed * (k - l.mk);
  const tops: number[] = [], bottoms: number[] = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    const a = lines[i], b = lines[i + 1];
    // Lines may meet across a short gap, as when the top of the swing is cut off by the edge of the screen.
    if (a.run !== b.run || b.first - a.last > 20 || Math.sign(a.slope) === Math.sign(b.slope)) continue;
    // Where the two lines meet.
    const k = (b.mv - a.mv + Math.sign(a.slope) * speed * a.mk - Math.sign(b.slope) * speed * b.mk) / ((Math.sign(a.slope) - Math.sign(b.slope)) * speed);
    (a.slope > 0 ? tops : bottoms).push(at(a, k));
  }
  if (!tops.length || !bottoms.length) return null;
  const hi = tops.length > 1 ? (Math.max(...tops) - speed + Math.min(...tops)) / 2 : tops[0] - speed / 2;
  const lo = bottoms.length > 1 ? (Math.min(...bottoms) + speed + Math.max(...bottoms)) / 2 : bottoms[0] + speed / 2;
  const firsts = lines.filter((l) => l.first <= 1);
  const s0 = firsts.length ? median(firsts.map((l) => at(l, 0))) : median(obs.values.map((v) => v[0]).filter((x) => !Number.isNaN(x)));
  const dir = firsts.length ? Math.sign(median(firsts.map((l) => l.slope))) : -1;
  return { s0, u0: dir * speed, hi, lo };
}

export interface Partner { ax: number; axRule: Rule; px: number; pxRule: Rule }

/**
 * Fits every rule kind that applies to one coordinate. A long run is fitted in growing windows: rules whose
 * timing adds up (a wall hit, a wrap, a speed-up) drift out of step over a long run from tiny errors in
 * their numbers, and a search over the whole run then sees nothing but noise away from the answer. So the
 * rules are found on the first 480 frames, and their numbers are carried forward to twice that, then to all.
 */
export function fitCoordinate(obs: Observed, wrappers: { index: number; rule: Rule }[] = [], partners: Partner[] = []): Fit[] {
  const len = Math.max(...obs.values.map((v) => v.length));
  if (len <= 600) return fitWindow(obs, wrappers, partners);
  const cut = (n: number): Observed => ({ inputs: obs.inputs.map((r) => r.slice(0, n)), values: obs.values.map((v) => v.slice(0, n)) });
  const depsOf = (r: Rule): Rule | Rule[] | undefined => {
    if (r.kind === 'respawn') return wrappers.find((w) => w.index === r.src)?.rule;
    if (r.kind === 'catch') {
      const pt = partners.find((q) => q.ax === r.ax && q.px === r.px);
      return pt ? [pt.axRule, pt.pxRule] : undefined;
    }
    return undefined;
  };
  let fits = fitWindow(cut(481), wrappers, partners);
  for (const n of [961, len]) {
    const part = n >= len ? obs : cut(n);
    fits = fits.map((f) => {
      const keys = Object.keys(f.rule).filter((k) => typeof (f.rule as unknown as Record<string, unknown>)[k] === 'number' && !['src', 'ax', 'px'].includes(k));
      if (!keys.length || f.rule.kind === 'const' || f.rule.kind === 'linear' || f.rule.kind === 'wave') return { rule: f.rule, error: ruleError(f.rule, part, depsOf(f.rule)) };
      const make = (p: number[]): Rule => {
        const r = { ...f.rule } as unknown as Record<string, number>;
        keys.forEach((k, i) => { r[k] = p[i]; });
        return r as unknown as Rule;
      };
      const start = keys.map((k) => (f.rule as unknown as Record<string, number>)[k]);
      const r = refine(start, start.map((v) => Math.max(Math.abs(v) * 0.02, 0.001)), (p) => ruleError(make(p), part, depsOf(f.rule)), 3);
      return { rule: make(r.params), error: r.loss };
    });
  }
  // Some numbers only show late (a top speed reached after twenty passes), so a fit on the whole run is
  // made too, and for each kind of rule the better of the two is kept.
  const direct = fitWindow(obs, wrappers, partners);
  const byKind = new Map<string, Fit>();
  for (const f of [...fits.filter((q) => q.rule.kind !== 'const' && q.rule.kind !== 'linear' && q.rule.kind !== 'wave'), ...direct]) {
    const key = f.rule.kind === 'respawn' ? `respawn${f.rule.src}` : f.rule.kind === 'catch' ? `catch${f.rule.px}` : f.rule.kind;
    const had = byKind.get(key);
    if (!had || f.error < had.error) byKind.set(key, f);
  }
  fits = [...byKind.values()];
  // Short numbers: a speed of .02026 and one of .02 explain the first passes equally, but only the true one
  // keeps every wrap on its frame for the whole run. So speeds are tried rounded to one or two significant
  // digits, with the wrap lines searched again around where they were.
  const sig = (x: number, d: number) => (x === 0 ? 0 : Number(x.toPrecision(d)));
  fits = fits.map((f) => {
    if (f.rule.kind !== 'speedup' && f.rule.kind !== 'scroll') return f;
    const r0 = f.rule;
    const tries: Rule[] = r0.kind === 'speedup'
      ? [2, 1].map((d) => ({ ...r0, v0: sig(r0.v0, 2), dv: sig(r0.dv, 1), vmax: sig(r0.vmax, d) }))
      : [{ ...r0, v: sig(r0.v, 2) }];
    let best = f;
    for (const t of tries) {
      const tt = t as Rule & { lo: number; hi: number };
      let bl = tt.lo, bh = tt.hi, be = Infinity;
      for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) {
        const lo = tt.lo + i * 0.02, hi = tt.hi + j * 0.02;
        const e = ruleError({ ...t, lo, hi } as Rule, obs);
        if (e < be) { be = e; bl = lo; bh = hi; }
      }
      const r = refine([bl, bh], [0.005, 0.005], ([lo, hi]) => ruleError({ ...t, lo, hi } as Rule, obs), 3);
      if (r.loss < best.error - 1e-6) best = { rule: { ...t, lo: r.params[0], hi: r.params[1] } as Rule, error: r.loss };
    }
    return best;
  });
  const rank = (r: Rule) => RULE_KINDS.indexOf(r.kind);
  return fits.filter((f) => Number.isFinite(f.error)).sort((a, b) => (Math.abs(a.error - b.error) < 1e-4 ? rank(a.rule) - rank(b.rule) : a.error - b.error));
}

function fitWindow(obs: Observed, wrappers: { index: number; rule: Rule }[] = [], partners: Partner[] = []): Fit[] {
  const st = stats(obs);
  if (st.all.length < 3) return [];
  const fits: Fit[] = [];
  const add = (rule: Rule) => fits.push({ rule, error: ruleError(rule, obs, rule.kind === 'respawn' ? wrappers.find((w) => w.index === rule.src)?.rule : undefined) });
  const span = Math.max(st.hi - st.lo, 0.05);

  add({ kind: 'const', c: median(st.all) });

  // Closed forms in the frame number: a steady drift, and a sine wave (for swings and orbits).
  {
    const ks: number[] = [], vs: number[] = [];
    obs.values.forEach((v) => v.forEach((x, k) => { if (!Number.isNaN(x)) { ks.push(k); vs.push(x); } }));
    const n = ks.length, mk = ks.reduce((a, b) => a + b, 0) / n, mv = vs.reduce((a, b) => a + b, 0) / n;
    const sxy = ks.reduce((a, k, i) => a + (k - mk) * (vs[i] - mv), 0), sxx = ks.reduce((a, k) => a + (k - mk) ** 2, 0);
    if (sxx > 0 && Math.abs(sxy / sxx) > 1e-4) add({ kind: 'linear', s0: mv - (sxy / sxx) * mk, v: sxy / sxx });
    // For each trial frequency, the best c + a sin + b cos is a 3 by 3 least squares problem.
    let best: { e: number; c: number; amp: number; w: number; phase: number } | null = null;
    for (let w = 0.004; w <= 0.6; w *= 1.01) {
      let s1 = 0, ss = 0, cc = 0, sc = 0, sn = 0, cs = 0, y = 0, ys = 0, yc = 0;
      for (let i = 0; i < n; i++) {
        const sw = Math.sin(w * ks[i]), cw = Math.cos(w * ks[i]);
        s1 += 1; sn += sw; cs += cw; ss += sw * sw; cc += cw * cw; sc += sw * cw; y += vs[i]; ys += vs[i] * sw; yc += vs[i] * cw;
      }
      const m = [[s1, sn, cs], [sn, ss, sc], [cs, sc, cc]], r = [y, ys, yc];
      const det = (a: number[][]) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
      const d = det(m);
      if (Math.abs(d) < 1e-9) continue;
      const solve = (col: number) => det(m.map((row, i) => row.map((x, j) => (j === col ? r[i] : x)))) / d;
      const c = solve(0), a = solve(1), b = solve(2);
      let e = 0;
      for (let i = 0; i < n; i++) e += (c + a * Math.sin(w * ks[i]) + b * Math.cos(w * ks[i]) - vs[i]) ** 2;
      if (!best || e < best.e) best = { e, c, amp: Math.hypot(a, b), w, phase: Math.atan2(b, a) };
    }
    // A wave has to beat a straight line clearly: over a short look, part of a slow wave fits a line's data
    // a hair better and then turns back in frames it never saw.
    const line = fits.find((f) => f.rule.kind === 'linear');
    const lineE = line ? line.error : Infinity;
    if (best && best.amp > 0.02 && Math.sqrt(best.e / n) < 0.7 * lineE) {
      const r = refine([best.c, best.amp, best.w, best.phase], [0.01, 0.01, best.w * 0.01, 0.05], ([c, amp, w, phase]) => ruleError({ kind: 'wave', c, amp, w, phase }, obs));
      const [c, amp, w, phase] = r.params;
      fits.push({ rule: { kind: 'wave', c, amp, w, phase }, error: r.loss });
    }
  }

  for (const [plus, minus] of [['R', 'L'], ['U', 'D']] as const) {
    let num_ = 0, den = 0;
    for (const p of st.pairs) {
      const b = (p.input[plus] ? 1 : 0) - (p.input[minus] ? 1 : 0);
      if (!b) continue;
      num_ += p.d * b; den += 1;
    }
    if (den < 3 || Math.abs(num_ / den) < 0.002) continue;
    const r = refine([st.s0, num_ / den, st.lo, st.hi], [0.02, 0.005, 0.02, 0.02], ([s0, a, lo, hi]) =>
      ruleError({ kind: 'drive', s0, a, plus, minus, lo, hi }, obs));
    const [s0, a, lo, hi] = r.params;
    fits.push({ rule: { kind: 'drive', s0, a, plus, minus, lo, hi }, error: r.loss });
  }

  if (st.typical > 0.002) {
    const u0 = Math.sign(st.firstDiff || 1) * st.typical;
    const symmetric = Math.abs(st.lo + st.hi) < 0.1 * span;
    if (symmetric) {
      const r = refine([st.s0, u0, Math.max(-st.lo, st.hi)], [0.01, 0.002, 0.02], ([s0, u, h]) => ruleError({ kind: 'bounce', s0, u0: u, lo: -h, hi: h }, obs));
      const [s0, u, h] = r.params;
      fits.push({ rule: { kind: 'bounce', s0, u0: u, lo: -h, hi: h }, error: r.loss });
    } else {
      const r = refine([st.s0, u0, st.lo, st.hi], [0.01, 0.002, 0.02, 0.02], ([s0, u, lo, hi]) => ruleError({ kind: 'bounce', s0, u0: u, lo, hi }, obs));
      const [s0, u, lo, hi] = r.params;
      fits.push({ rule: { kind: 'bounce', s0, u0: u, lo, hi }, error: r.loss });
    }

    // Scrolling: most steps the same small move, and a few big jumps back.
    const small = st.diffs.filter((d) => Math.abs(d) < 0.3);
    const v = small.reduce((a, b) => a + b, 0) / Math.max(1, small.length);
    const jumps = st.spans.filter((d) => Math.abs(d) > 0.5 && Math.sign(d) !== Math.sign(v));
    if (Math.abs(v) > 0.002 && jumps.length) {
      // The wrap points are often off screen, so try a coarse grid of them first.
      const start = st.startAt(v);
      let lo = st.lo - Math.abs(v), hi = st.hi + Math.abs(v), bestGrid = Infinity;
      for (let i = 0; i <= 12; i++) {
        for (let j = 0; j <= 12; j++) {
          const l = st.lo - Math.abs(v) - i * 0.05, h = st.hi + Math.abs(v) + j * 0.05;
          const e = ruleError({ kind: 'scroll', s0: start, v, lo: l, hi: h }, obs);
          if (e < bestGrid) { bestGrid = e; lo = l; hi = h; }
        }
      }
      const r = refine([start, v, lo, hi], [0.02, 0.001, 0.02, 0.02], ([s0, vv, l, h]) => ruleError({ kind: 'scroll', s0, v: vv, lo: l, hi: h }, obs));
      let [s0, vv, l, h] = r.params;
      // The wrap period is a whole number of frames, and one frame off per wrap adds up over a long run.
      // Moving the far end by half a step at a time tries the periods next to the fitted one.
      let bestE = r.loss;
      for (let k = -4; k <= 4; k++) {
        if (!k) continue;
        const hk = h + (k * Math.abs(vv)) / 2, lk = l - (k * Math.abs(vv)) / 2;
        for (const [a, b] of [[l, hk], [lk, h]]) {
          const e = ruleError({ kind: 'scroll', s0, v: vv, lo: a, hi: b }, obs);
          if (e < bestE - 1e-6) { bestE = e; l = a; h = b; }
        }
      }
      fits.push({ rule: { kind: 'scroll', s0, v: vv, lo: l, hi: h }, error: bestE });
      // Speed per pass between wraps, from a line fitted to each pass, in the first run.
      const slopes: number[] = [];
      {
        const vals = obs.values[0];
        let seg: [number, number][] = [];
        const close = () => {
          if (seg.length >= 4) {
            const n = seg.length, mx = seg.reduce((a, p) => a + p[0], 0) / n, my = seg.reduce((a, p) => a + p[1], 0) / n;
            const sxy = seg.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), sxx = seg.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
            if (sxx > 0) slopes.push(sxy / sxx);
          }
          seg = [];
        };
        for (let k = 0; k < vals.length; k++) {
          if (Number.isNaN(vals[k])) continue;
          const last = seg[seg.length - 1];
          if (last && Math.sign(vals[k] - last[1]) !== Math.sign(v) && Math.abs(vals[k] - last[1]) > 0.5) close();
          seg.push([k, vals[k]]);
        }
        close();
      }
      // Top speed: the fastest pass, measured as a line (single steps are pixel-rounded and run high).
      const fast = slopes.length >= 2 ? Math.max(...slopes.map(Math.abs)) : Math.max(...small.map(Math.abs), ...slopes.map(Math.abs));
      const steps = slopes.slice(1).map((x, i) => Math.abs(x) - Math.abs(slopes[i])).filter((d) => d > 0);
      const dvGuess = steps.length ? median(steps) : 0.001;
      const v00 = slopes.length ? slopes[0] : vv;
      let gl = l, gh = h, bestG = Infinity;
      for (let i = 0; i <= 12; i++) {
        for (let j = 0; j <= 12; j++) {
          const ll = st.lo - Math.abs(v00) - i * 0.05, hh = st.hi + Math.abs(v00) + j * 0.05;
          const e = ruleError({ kind: 'speedup', s0: st.startAt(v00), v0: v00, dv: dvGuess, vmax: fast, lo: ll, hi: hh }, obs);
          if (e < bestG) { bestG = e; gl = ll; gh = hh; }
        }
      }
      const dv0 = dvGuess;
      const r2 = refine([st.startAt(v00), v00, dv0, fast, gl, gh], [0.02, 0.002, 0.001, 0.005, 0.03, 0.03], ([q0, v0, dv, vmax, ll, hh]) =>
        ruleError({ kind: 'speedup', s0: q0, v0, dv: Math.max(0, dv), vmax: Math.abs(vmax), lo: ll, hi: hh }, obs));
      const [q0, v0, dv, vmax, ll, hh] = r2.params;
      fits.push({ rule: { kind: 'speedup', s0: q0, v0, dv: Math.max(0, dv), vmax: Math.abs(vmax), lo: ll, hi: hh }, error: r2.loss });
    }

    // Flapping: falls a little faster each frame, until a press throws it up.
    const pressed = st.pairs.filter((p) => p.input.A && !Number.isNaN(p.prev) && p.d > p.prev + 3 * st.typical * 0.1);
    if (pressed.length >= 2) {
      const jump = median(pressed.map((p) => p.d));
      const decel = median(st.pairs.filter((p) => !p.input.A && !Number.isNaN(p.prev) && p.d < p.prev).map((p) => p.prev - p.d));
      const vmin = Math.min(...st.diffs);
      // The press sets the speed and the position follows a frame later, and the floor and ceiling are hidden
      // where the picture cuts the object off. So search coarse grids, physics and edges in turn.
      let gj = 0.05, gg = decel > 0 && decel < 0.02 ? decel : 0.004, gv = vmin, fl = st.lo, ce = st.hi;
      void jump;
      for (let pass = 0; pass < 2; pass++) {
        let best = Infinity;
        for (let j = 0.03; j <= 0.081; j += 0.005) {
          for (let g = 0.002; g <= 0.0081; g += 0.001) {
            for (let vm = -0.03; vm >= -0.081; vm -= 0.01) {
              const e = ruleError({ kind: 'flap', s0: st.s0, jump: j, g, vmin: vm, lo: fl, hi: ce }, obs);
              if (e < best) { best = e; gj = j; gg = g; gv = vm; }
            }
          }
        }
        best = Infinity;
        let bl = fl, bh = ce;
        for (let i = 0; i <= 6; i++) {
          for (let k = 0; k <= 6; k++) {
            const lo = st.lo - i * 0.02, hi = st.hi + k * 0.03;
            const e = ruleError({ kind: 'flap', s0: st.s0, jump: gj, g: gg, vmin: gv, lo, hi }, obs);
            if (e < best) { best = e; bl = lo; bh = hi; }
          }
        }
        fl = bl; ce = bh;
      }
      const r = refine([st.s0, gj, gg, gv, fl, ce], [0.02, 0.005, 0.001, 0.005, 0.02, 0.02], ([s0, j, g, vm, lo, hi]) =>
        ruleError({ kind: 'flap', s0, jump: j, g, vmin: vm, lo, hi }, obs));
      const [s0, j, g, vm, lo, hi] = r.params;
      fits.push({ rule: { kind: 'flap', s0, jump: j, g, vmin: vm, lo, hi }, error: r.loss });
    }
  }

  // Respawning: holds still, then jumps to a new place whenever another coordinate wraps. Only for coordinates that move.
  const still = fits.find((f) => f.rule.kind === 'const');
  for (const w of still && still.error < 0.02 ? [] : wrappers) {
    const sims = simulate(w.rule, obs.inputs);
    const events: { f: number; value: number }[] = [];
    sims.forEach((sim, r) => {
      const values = obs.values[r];
      const jumpsAt: number[] = [];
      for (let k = 0; k + 1 < sim.length; k++) if (Math.abs(sim[k + 1] - sim[k]) > 0.5) jumpsAt.push(k);
      jumpsAt.forEach((k, j) => {
        // The new place holds until the next jump, so any sighting before then shows it.
        const end = j + 1 < jumpsAt.length ? jumpsAt[j + 1] : sim.length - 1;
        for (let q = k + 1; q <= end; q++) {
          if (!Number.isNaN(values[q])) { events.push({ f: k, value: values[q] }); break; }
        }
      });
    });
    if (events.length < 3) continue;
    const vals = events.map((e) => e.value);
    const spread = Math.max(...vals) - Math.min(...vals);
    // value = b * frac(f * a / b) + c: the phases depend only on the ratio a / b. So the ratio is searched
    // finely on its own (later events need finer steps to land in phase), and for each ratio the modulus
    // and the offset that fit best are a straight-line fit of the values against the phases.
    const lastF = Math.max(...events.map((e) => e.f), 1);
    const dr = 1 / (lastF * 60);
    const n = events.length;
    // A few events fit many ratios about as well, so the best few distinct ratios go on to the next steps.
    const top: { ratio: number; e: number }[] = [];
    for (let ratio = dr; ratio < 2 / Math.max(spread, 0.05); ratio += dr) {
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const ev of events) {
        const ph = ev.f * ratio - Math.floor(ev.f * ratio);
        sx += ph; sy += ev.value; sxx += ph * ph; sxy += ph * ev.value;
      }
      const d = n * sxx - sx * sx;
      if (d <= 1e-9) continue;
      const b = (n * sxy - sx * sy) / d;
      if (b < spread * 0.9) continue;
      const c = (sy - b * sx) / n;
      let e = 0;
      for (const ev of events) {
        const ph = ev.f * ratio - Math.floor(ev.f * ratio);
        e += (b * ph + c - ev.value) ** 2;
      }
      const near = top.findIndex((t) => Math.abs(t.ratio - ratio) < 20 * dr);
      if (near >= 0) { if (e < top[near].e) top[near] = { ratio, e }; }
      else if (top.length < 5 || e < top[top.length - 1].e) top.push({ ratio, e });
      top.sort((p, q) => p.e - q.e);
      if (top.length > 5) top.pop();
    }
    // The cart prints the modulus to three decimals and the multiplier to four, and over a long run the
    // rounding alone would put late events out of phase. So each pair is searched again on the printed grid
    // around its ratio: every printable modulus nearby, every printable multiplier near its ratio.
    const onGrid = (ratio: number) => {
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const ev of events) { const ph = ev.f * ratio - Math.floor(ev.f * ratio); sx += ph; sy += ev.value; sxx += ph * ph; sxy += ph * ev.value; }
      const bFit = (n * sxy - sx * sy) / (n * sxx - sx * sx);
      let pick = { a: ratio * bFit, b: bFit, c: Math.min(...vals), e: Infinity };
      for (let bi = Math.round(bFit * 1000) - 30; bi <= Math.round(bFit * 1000) + 30; bi++) {
        const b = bi / 1000;
        if (b <= 0) continue;
        const ac = Math.round(ratio * b * 10000);
        for (let ai = ac - 40; ai <= ac + 40; ai++) {
          const a = ai / 10000;
          let mean = 0;
          for (const ev of events) mean += ev.value - (ev.f * a - b * Math.floor((ev.f * a) / b));
          mean /= n;
          let e = 0;
          for (const ev of events) e += (ev.f * a - b * Math.floor((ev.f * a) / b) + mean - ev.value) ** 2;
          if (e < pick.e) pick = { a, b, c: mean, e };
        }
      }
      return pick;
    };
    let bestA = 0, b0 = spread + 0.02, c0 = Math.min(...vals), bestPlay = Infinity;
    for (const t of top) {
      const p = onGrid(t.ratio);
      const e = ruleError({ kind: 'respawn', s0: st.s0, src: w.index, a: p.a, b: Math.max(p.b, 0.05), c: p.c }, obs, w.rule);
      if (e < bestPlay) { bestPlay = e; bestA = p.a; b0 = p.b; c0 = p.c; }
    }
    const da = 0.0001;
    const r = refine([st.s0, bestA, b0, c0], [0.02, da / 2, 0.01, 0.01], ([s0, a, b, c]) =>
      ruleError({ kind: 'respawn', s0, src: w.index, a, b: Math.max(b, 0.05), c }, obs, w.rule));
    const [s0, a, b, c] = r.params;
    fits.push({ rule: { kind: 'respawn', s0, src: w.index, a, b: Math.max(b, 0.05), c }, error: r.loss });
  }
  // Bounces that only happen when another object is underneath: a ball kept up by a paddle.
  // The top and the floor line come from where the value turns round; the rest is searched by playing.
  if (partners.length) {
    const est = bounceLevels(obs);
    for (const pt of partners) {
      if (!est) break;
      const comebacks: number[] = [];
      // After the ball is lost below the screen it comes back somewhere higher up.
      for (const v of obs.values) {
        for (let k = 1; k < v.length; k++) {
          if (Number.isNaN(v[k]) || !Number.isNaN(v[k - 1])) continue;
          let j = k - 1;
          while (j >= 0 && Number.isNaN(v[j])) j--;
          if (j >= 0 && v[j] < est.lo && v[k] - v[j] > 0.5) comebacks.push(v[k]);
        }
      }
      const to = comebacks.length ? median(comebacks) : est.s0;
      const make = (p: number[]): Rule => ({ kind: 'catch', s0: p[0], u0: p[1], hi: p[2], lo: p[3], w: Math.max(p[4], 0.01), reset: p[5], to: p[6], ax: pt.ax, px: pt.px });
      const loss = (p: number[]) => ruleError(make(p), obs, [pt.axRule, pt.pxRule]);
      // The catch width and the reset line are searched on grids. Plays rarely pin them down exactly,
      // so of the values that fit equally well, take the middle of the range.
      const tried: { w: number; reset: number; e: number }[] = [];
      for (let w = 0.1; w <= 0.5; w += 0.02) {
        for (let reset = -1.05; reset >= -1.5; reset -= 0.05) tried.push({ w, reset, e: loss([est.s0, est.u0, est.hi, est.lo, w, reset, to]) });
      }
      const bestE = Math.min(...tried.map((t) => t.e));
      const good = tried.filter((t) => t.e <= bestE + 1e-4);
      const mid = (xs: number[]) => (Math.min(...xs) + Math.max(...xs)) / 2;
      const w = mid(good.map((t) => t.w));
      const reset = mid(good.filter((t) => Math.abs(t.w - good[0].w) < 1e-9).map((t) => t.reset));
      const best = [est.s0, est.u0, est.hi, est.lo, w, reset, to];
      const r = refine(best, [0.004, 0.0002, 0.004, 0.004, 0.01, 0.02, 0.01], loss, 5);
      fits.push({ rule: make(r.params), error: r.loss });
    }
  }
  // On a tie (within a hundredth of a pixel's worth), the simpler rule comes first.
  const rank = (r: Rule) => RULE_KINDS.indexOf(r.kind);
  return fits.filter((f) => Number.isFinite(f.error)).sort((a, b) => (Math.abs(a.error - b.error) < 1e-4 ? rank(a.rule) - rank(b.rule) : a.error - b.error));
}

/** One coordinate's values under the model, per run and frame, with what it depends on. */
export interface Series { index: number; values: number[][] }

/**
 * Fits a counter to a box's width over time. For each candidate (which coordinate crosses, and which two
 * coordinates must be near each other then) the crossing line and the nearness are searched on grids; for
 * each, the counts give the width by a straight-line fit, base + step * count, and the leftover is the error.
 * Of the lines and nearnesses that fit equally well, the middle is taken.
 */
export function fitCount(widths: Observed, look: (h: number) => number, ys: Series[], xs: Series[], ps: Series[]): { rule: Count; error: number }[] {
  const obs: { r: number; k: number; v: number }[] = [];
  widths.values.forEach((v, r) => v.forEach((x, k) => { if (!Number.isNaN(x)) obs.push({ r, k, v: x }); }));
  if (obs.length < 20) return [];
  const vals = obs.map((o) => o.v);
  if (Math.max(...vals) - Math.min(...vals) < 0.015) return [];
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const flat = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
  // What would be measured for each half width, on a fine table: measuring rounds to whole pixels.
  const TABLE = 0.002;
  const seenAs = Array.from({ length: 301 }, (_, i) => look(i * TABLE));
  const measured = (h: number) => seenAs[Math.max(0, Math.min(300, Math.round(h / TABLE)))];
  const runs = widths.values.length;
  // The same set of counted frames always gives the same answer, whatever line or nearness produced it.
  const cache = new Map<string, { e: number; base: number; step: number } | null>();
  const explain = (counted: number[][]) => {
    const key = counted.map((c) => c.join(',')).join('|');
    if (cache.has(key)) return cache.get(key)!;
    // Measured widths seen at each count, as value -> frames.
    const levels = new Map<number, Map<number, number>>();
    for (const o of obs) {
      let c = 0;
      for (const k of counted[o.r]) if (k <= o.k) c++;
      const m = levels.get(c) ?? new Map<number, number>();
      m.set(o.v, (m.get(o.v) ?? 0) + 1);
      levels.set(c, m);
    }
    let best: { e: number; base: number; step: number } | null = null;
    if (levels.size >= 2) {
      for (let base = 0.005; base <= 0.15; base += 0.005) {
        for (let step = 0.005; step <= 0.08; step += 0.0025) {
          let e = 0;
          for (const [c, m] of levels) {
            const pred = measured(base + step * c);
            for (const [v, n] of m) e += n * (pred - v) ** 2;
          }
          if (!best || e < best.e - 1e-12) best = { e, base, step };
        }
      }
      best = best && { ...best, e: Math.sqrt(best.e / obs.length) };
    }
    cache.set(key, best);
    return best;
  };
  const out: { rule: Count; error: number }[] = [];
  for (const Y of ys) {
    const X = xs.find((s) => s.index === Y.index - 1);
    if (!X) continue;
    let lo = Infinity, hi = -Infinity;
    Y.values.forEach((v) => v.forEach((x) => { if (x < lo) lo = x; if (x > hi) hi = x; }));
    for (const P of [null, ...ps.filter((s) => s.index !== X.index)]) {
      for (const dir of [-1, 1] as const) {
        const tried: { at: number; w: number; e: number; base: number; step: number }[] = [];
        for (let at = Math.ceil(lo * 100) / 100; at <= hi; at += 0.01) {
          // Frames where the crossing happens, per run, with how far apart the two coordinates are then.
          const hits: { k: number; gap: number }[][] = [];
          for (let r = 0; r < runs; r++) {
            const yv = Y.values[r], list: { k: number; gap: number }[] = [];
            for (let k = 1; k < yv.length; k++) {
              if (dir < 0 ? yv[k - 1] > at && yv[k] < at : yv[k - 1] < at && yv[k] > at) list.push({ k, gap: P ? Math.abs(X.values[r][k] - P.values[r][k]) : 0 });
            }
            hits.push(list);
          }
          if (!hits.some((h) => h.length)) continue;
          for (const w of P ? Array.from({ length: 24 }, (_, i) => 0.05 + i * 0.025) : [Infinity]) {
            // The count shown at frame k + 1 includes a crossing between frames k - 1 and k.
            const got = explain(hits.map((h) => h.filter((x) => x.gap < w).map((x) => x.k + 1)));
            if (got) tried.push({ at, w, ...got });
          }
        }
        if (!tried.length) continue;
        const best = Math.min(...tried.map((t) => t.e));
        if (best > 0.8 * flat) continue;
        const good = tried.filter((t) => t.e <= best + 1e-6);
        const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
        const pickW = P ? mid(good.map((t) => t.w)) : Infinity;
        const nearW = good.reduce((a, t) => (Math.abs(t.w - pickW) < Math.abs(a.w - pickW) ? t : a), good[0]).w;
        const sameW = good.filter((t) => t.w === nearW);
        const pickAt = mid(sameW.map((t) => t.at));
        const pick = sameW.reduce((a, t) => (Math.abs(t.at - pickAt) < Math.abs(a.at - pickAt) ? t : a), sameW[0]);
        out.push({ rule: { kind: 'count', base: pick.base, step: pick.step, y: Y.index, x: X.index, p: P ? P.index : -1, at: pick.at, w: P ? nearW : 0, dir }, error: pick.e });
      }
    }
  }
  return out.sort((a, b) => a.error - b.error).slice(0, 3);
}

// ---------------------------------------------------------------- seeing and assembling

export interface Play {
  inputs: Input[][];
  /** Frames per run, RGB, as the agent saw them. */
  frames: Uint8ClampedArray[][];
  size: number;
}

/** Plays a hidden cart: the frames the agent gets to see. */
export function watch(hidden: Cart, inputs: Input[][], size: number): Play {
  return { inputs, size, frames: inputs.map((run) => cartFrames(hidden, run, size, 'fast')) };
}

/** Half length given to objects that run off an edge. */
const ANCHOR = 1;

export interface Seen {
  backdrop: { color: number; tilt: number };
  tracks: { track: Track; kind: 'sphere' | 'box'; hw: number; hh: number; x: Observed; y: Observed; w: Observed; look: (h: number) => number }[];
}

/** Backdrop color and tilt that best explain the backdrop's flat color. */
function backdropFit(rgb: [number, number, number]): { color: number; tilt: number } {
  let best = { color: 0, tilt: 0 }, bestD = Infinity;
  for (let tilt = 0; tilt < BACKDROP_NORMALS.length; tilt++) {
    const n = normalize([...BACKDROP_NORMALS[tilt]] as Vec3);
    const light = Math.max(n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2], 0) + 0.2;
    for (let c = 0; c < PALETTE.length; c++) {
      const p = PALETTE[c].rgb;
      const d = (Math.min(255, p[0] * light) - rgb[0]) ** 2 + (Math.min(255, p[1] * light) - rgb[1]) ** 2 + (Math.min(255, p[2] * light) - rgb[2]) ** 2;
      if (d < bestD) { bestD = d; best = { color: c, tilt }; }
    }
  }
  return best;
}

/** Most common exact color of a frame. */
function commonColor(rgb: Uint8ClampedArray): [number, number, number] {
  const counts = new Map<number, number>();
  for (let i = 0; i < rgb.length; i += 3) {
    const key = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let key = 0, most = -1;
  for (const [k, n] of counts) if (n > most) { most = n; key = k; }
  return [(key >> 16) & 255, (key >> 8) & 255, key & 255];
}

/** Turns frames into tracks with their x and y series, run by run. Tracks are matched across runs by color and order. */
export function see(play: Play): Seen {
  const backdrop = backdropFit(commonColor(play.frames[0][0]));
  const perRun = play.frames.map((frames) => trackBlobs(frames.map((f) => viewFrame(f, play.size))));
  const base = perRun[0];
  const tracks = base.map((track, t) => {
    const runs = perRun.map((ts) => ts.filter((x) => x.color === track.color)[base.filter((x) => x.color === track.color).indexOf(track)] ?? null);
    type B = NonNullable<Track['seen'][number]>;
    const all = runs.flatMap((tr) => (tr ? tr.seen.filter((b) => b) : [])) as B[];
    const share = (edge: 'l' | 'r' | 't' | 'b') => all.filter((b) => b.edges[edge]).length / Math.max(1, all.length);
    // An object that nearly always runs off one edge (a pipe, a wall) is drawn long, reaching ANCHOR past its inner edge.
    const anchor = { t: share('t') > 0.8, b: share('b') > 0.8, l: share('l') > 0.8, r: share('r') > 0.8 };
    const value = (b: B, pick: 'x' | 'y'): number => {
      if (pick === 'y') {
        if (anchor.t && b.edges.t && !b.edges.b) return b.by - b.hh + ANCHOR;
        if (anchor.b && b.edges.b && !b.edges.t) return b.by + b.hh - ANCHOR;
        return b.edges.t || b.edges.b ? NaN : b.y;
      }
      if (anchor.l && b.edges.l && !b.edges.r) return b.bx + b.hw - ANCHOR;
      if (anchor.r && b.edges.r && !b.edges.l) return b.bx - b.hw + ANCHOR;
      return b.edges.l || b.edges.r ? NaN : b.x;
    };
    // A sighting much bigger or smaller than usual is two objects run together, or half of one: skip it.
    const unclipped = all.filter((b) => !b.clipped);
    const usualW = median(unclipped.map((b) => b.hw)), usualH = median(unclipped.map((b) => b.hh));
    const odd = (b: B) => !b.clipped && unclipped.length > 5 && (Math.abs(b.hw - usualW) > 0.4 * usualW + 0.03 || Math.abs(b.hh - usualH) > 0.4 * usualH + 0.03);
    const series = (pick: 'x' | 'y') => ({
      inputs: play.inputs,
      values: runs.map((tr, r) => Float64Array.from({ length: play.frames[r].length }, (_, k) => {
        const b = tr?.seen[k];
        return b && !odd(b) ? value(b, pick) : NaN;
      })),
    });
    const whole = all.filter((b) => !b.clipped);
    const blobs = whole.length ? whole : all;
    const fill = median(blobs.map((b) => b.fill));
    const kind: 'sphere' | 'box' = fill < 0.9 && !anchor.t && !anchor.b && !anchor.l && !anchor.r ? 'sphere' : 'box';
    let hw = median(blobs.filter((b) => !b.edges.l && !b.edges.r).map((b) => b.hw)) || ANCHOR;
    let hh = median(blobs.filter((b) => !b.edges.t && !b.edges.b).map((b) => b.hh)) || ANCHOR;
    if (anchor.t || anchor.b) hh = ANCHOR;
    if (anchor.l || anchor.r) hw = ANCHOR;
    if (kind === 'sphere') hw = hh = (hw + hh) / 2;
    else {
      // The front face sits nearer the camera than z = 0, so it looks bigger by about 2.5 / (2.5 - depth).
      const seenW = hw, seenH = hh;
      for (let i = 0; i < 3; i++) {
        const z = Math.min(hw, hh);
        if (seenW !== ANCHOR) hw = seenW * (2.5 - z) / 2.5;
        if (seenH !== ANCHOR) hh = seenH * (2.5 - z) / 2.5;
      }
    }
    void t;
    // Half width frame by frame, for things that grow (a score bar): only whole sightings off the edges, scaled for depth like hw.
    const seenHw = median(blobs.filter((b) => !b.edges.l && !b.edges.r).map((b) => b.hw)) || 1;
    const widths: Observed = {
      inputs: play.inputs,
      values: runs.map((tr, r) => Float64Array.from({ length: play.frames[r].length }, (_, k) => {
        const b = tr?.seen[k];
        return b && !b.clipped && !b.edges.l && !b.edges.r && kind === 'box' && !anchor.l && !anchor.r ? b.hw * (hw / seenHw) : NaN;
      })),
    };
    // What half width the agent would measure for a box of half width h here: it draws one with its own
    // renderer and measures it, since thin boxes come out a pixel or two wide whatever their true width.
    const xs = series('x').values.flatMap((v) => [...v].filter((q) => !Number.isNaN(q)));
    const ysAll = series('y').values.flatMap((v) => [...v].filter((q) => !Number.isNaN(q)));
    const cx = median(xs), cy = median(ysAll);
    const memo = new Map<number, number>();
    const look = (h: number) => {
      const key = Math.round(h * 500);
      const hit = memo.get(key);
      if (hit !== undefined) return hit;
      const src = modelSource({ backdrop, objects: [{ color: track.color, kind: 'box', hw: hh, hh, x: { kind: 'const', c: cx }, y: { kind: 'const', c: cy } }] })
        .replace(/:size\[[^ ]+ /, `:size[${Math.max(key / 500, 0.001)} `);
      const view = viewFrame(drawScene(sceneFromProgram(parseGFL(src.replace(/^\(state[^)]*\)/, ''))), play.size).rgb, play.size);
      const b = view.blobs.filter((q) => q.color === track.color).sort((p, q) => Math.abs(p.x - cx) - Math.abs(q.x - cx))[0];
      const v = b ? b.hw * (hw / seenHw) : 0;
      memo.set(key, v);
      return v;
    };
    return { track, kind, hw, hh, x: series('x'), y: series('y'), w: widths, look };
  }).filter((t) => t.track.seen.filter(Boolean).length >= 5);
  return { backdrop, tracks };
}

export interface Candidate {
  source: string;
  chars: number;
  /** Mean frame error on the training runs, at the training size. */
  trainError: number;
  model: Model;
}

/** Mean frame error of a cart against the frames the agent saw, every `stride`th frame. */
export function playError(source: string, play: Play, stride = 2): number {
  let cart: Cart;
  try { cart = parseCart(source); } catch { return Infinity; }
  let sum = 0, n = 0;
  play.inputs.forEach((run, r) => {
    let frames: Uint8ClampedArray[];
    try { frames = cartFrames(cart, run, play.size, 'fast'); } catch { sum += Infinity; return; }
    for (let k = 0; k < frames.length; k += stride) { sum += frameError(frames[k], play.frames[r][k]); n++; }
  });
  return n ? sum / n : Infinity;
}

export interface Inferred {
  seen: Seen;
  fits: Fit[][];
  /** Every cart on the greedy path, cheapest first. */
  path: Candidate[];
}

/** Fits rules to every track, then grows a cart one upgrade at a time, best error drop per character first. */
export function infer(play: Play, maxChars = 2000, stride = 3): Inferred {
  const seen = see(play);
  // Coordinates are numbered object by object: x then y.
  const coords = seen.tracks.flatMap((t) => [t.x, t.y]);
  const fits: Fit[][] = coords.map((obs) => fitCoordinate(obs));
  const wrappers = fits.flatMap((fs, index) => {
    const f = fs[0];
    return f && (f.rule.kind === 'scroll' || f.rule.kind === 'speedup') && fs[0].error < 0.1 ? [{ index, rule: f.rule }] : [];
  });
  if (wrappers.length) {
    coords.forEach((obs, i) => {
      const others = wrappers.filter((w) => w.index !== i);
      const extra = fitCoordinate(obs, others).filter((f) => f.rule.kind === 'respawn');
      const rank = (r: Rule) => RULE_KINDS.indexOf(r.kind);
      fits[i] = [...fits[i], ...extra].sort((a, b) => (Math.abs(a.error - b.error) < 1e-4 ? rank(a.rule) - rank(b.rule) : a.error - b.error));
    });
  }

  // A coordinate that turns round only sometimes may be bounced by another object that the buttons move:
  // try its own track's x against every other track's x that follows the buttons.
  coords.forEach((obs, i) => {
    if (i % 2 === 0) return;
    const ax = i - 1, axRule = fits[ax][0]?.rule;
    if (!axRule || fits[i][0]?.error < 0.02) return;
    const partners = coords.flatMap((_, px) => {
      const f = fits[px][0];
      return px % 2 === 0 && px !== ax && f && f.rule.kind === 'drive' && f.error < 0.05 ? [{ ax, axRule, px, pxRule: f.rule }] : [];
    });
    if (!partners.length) return;
    const extra = fitCoordinate(obs, [], partners).filter((f) => f.rule.kind === 'catch');
    const rank = (r: Rule) => RULE_KINDS.indexOf(r.kind);
    fits[i] = [...fits[i], ...extra].sort((a, b) => (Math.abs(a.error - b.error) < 1e-4 ? rank(a.rule) - rank(b.rule) : a.error - b.error));
  });

  // Score bars: a box whose width changes is tried as a counter of crossings by the other objects.
  const seriesOf = (i: number): Series | null => {
    const f = fits[i][0];
    if (!f) return null;
    const r = f.rule;
    const dep = r.kind === 'respawn' ? fits[r.src][0]?.rule : r.kind === 'catch' ? [fits[r.ax][0]?.rule, fits[r.px][0]?.rule].filter(Boolean) as Rule[] : undefined;
    try {
      return { index: i, values: simulate(r, play.inputs, dep) };
    } catch {
      return null;
    }
  };
  const counts: { rule: Count; error: number }[][] = seen.tracks.map((tr, t) => {
    if (tr.kind !== 'box') return [];
    const others = coords.map((_, i) => i).filter((i) => Math.floor(i / 2) !== t);
    const ys = others.filter((i) => i % 2 === 1).map(seriesOf).filter((x): x is Series => !!x);
    const xs = others.filter((i) => i % 2 === 0).map(seriesOf).filter((x): x is Series => !!x);
    const ps = xs.filter((x) => fits[x.index][0]?.rule.kind === 'drive');
    return fitCount(tr.w, tr.look, ys, xs, ps);
  });

  const constOf = (i: number): Rule => fits[i].find((f) => f.rule.kind === 'const')?.rule ?? { kind: 'const', c: 0 };
  const objectWith = (t: number, x: Rule, y: Rule, kind?: 'sphere' | 'box', grow?: Count, hh?: number): ObjectModel => {
    const tr = seen.tracks[t];
    const k = kind ?? tr.kind;
    if (k === tr.kind) return { color: tr.track.color, kind: k, hw: tr.hw, hh: hh ?? tr.hh, x, y, ...(grow && k === 'box' ? { grow } : {}) };
    // The other shape: a square of the ball's size (GFL lights a face toward the camera evenly, a ball never), or a ball in the box.
    return k === 'box'
      ? { color: tr.track.color, kind: k, hw: tr.hw * 0.9, hh: tr.hh * 0.9, x, y }
      : { color: tr.track.color, kind: k, hw: Math.max(tr.hw, tr.hh), hh: Math.max(tr.hw, tr.hh), x, y };
  };
  /** Current choice: for each track, null (left out) or its x and y rules. */
  let choice: ({ x: Rule; y: Rule; kind?: 'sphere' | 'box'; grow?: Count; hh?: number } | null)[] = seen.tracks.map(() => null);
  const build = (ch: typeof choice): Model => ({
    backdrop: seen.backdrop,
    objects: ch.flatMap((c, t) => (c ? [objectWith(t, c.x, c.y, c.kind, c.grow, c.hh)] : [])),
  });
  // Respawn rules point at a coordinate index; once objects are left out, indexes shift, so rewrite them for the model.
  const modelOf = (ch: typeof choice): Model | null => {
    const kept = ch.map((c, t) => (c ? t : -1)).filter((t) => t >= 0);
    const remap = (r: Rule): Rule | null => {
      if (r.kind === 'catch') {
        const at = (c: number) => { const k = kept.indexOf(Math.floor(c / 2)); return k < 0 ? -1 : k * 2 + (c % 2); };
        const ax = at(r.ax), px = at(r.px);
        return ax < 0 || px < 0 ? null : { ...r, ax, px };
      }
      if (r.kind !== 'respawn') return r;
      const srcTrack = Math.floor(r.src / 2);
      const at = kept.indexOf(srcTrack);
      const srcRule = at >= 0 ? (r.src % 2 ? ch[srcTrack]!.y : ch[srcTrack]!.x) : null;
      if (!srcRule || (srcRule.kind !== 'scroll' && srcRule.kind !== 'speedup')) return null;
      return { ...r, src: at * 2 + (r.src % 2) };
    };
    const m = build(ch);
    const at = (c: number) => { const k = kept.indexOf(Math.floor(c / 2)); return k < 0 ? -1 : k * 2 + (c % 2); };
    for (const o of m.objects) {
      const x = remap(o.x), y = remap(o.y);
      if (!x || !y) return null;
      o.x = x; o.y = y;
      if (o.grow) {
        const g = o.grow, y2 = at(g.y), x2 = at(g.x), p2 = g.p >= 0 ? at(g.p) : -1;
        if (y2 < 0 || x2 < 0 || (g.p >= 0 && p2 < 0)) return null;
        o.grow = { ...g, y: y2, x: x2, p: p2 };
      }
    }
    return m;
  };
  const score = (ch: typeof choice): Candidate | null => {
    const model = modelOf(ch);
    if (!model) return null;
    const source = modelSource(model);
    return { source, chars: gflChars(source), trainError: playError(source, play, stride), model };
  };

  let current = score(choice)!;
  const path: Candidate[] = [current];
  const grown = new Map<number, NonNullable<(typeof choice)[number]>>();
  for (let guard = 0; guard < 60; guard++) {
    const options: (typeof choice)[] = [];
    seen.tracks.forEach((_, t) => {
      const c = choice[t];
      if (!c) {
        const xs = [constOf(t * 2), ...fits[t * 2].slice(0, 3).map((f) => f.rule)];
        const ys = [constOf(t * 2 + 1), ...fits[t * 2 + 1].slice(0, 3).map((f) => f.rule)];
        for (const x of new Set(xs)) for (const y of new Set(ys)) {
          const add = choice.slice();
          add[t] = { x, y };
          options.push(add);
          const other = choice.slice();
          other[t] = { x, y, kind: seen.tracks[t].kind === 'sphere' ? 'box' : 'sphere' };
          options.push(other);
        }
        return;
      }
      const g0 = counts[t][0]?.rule;
      const partnersIn = g0 && [g0.y, g0.x, ...(g0.p >= 0 ? [g0.p] : [])].every((i) => choice[Math.floor(i / 2)]);
      if (!c.grow && (c.kind ?? seen.tracks[t].kind) === 'box' && g0 && partnersIn) {
        // A bar a pixel or two across: which pixels it covers depends on its exact place and height as much
        // as on its width, so the counter is tried once with those nudged to fit the frames, then kept as is.
        if (!grown.has(t)) {
          const shift = (r: Rule, d: number): Rule => (r.kind === 'const' ? { kind: 'const', c: r.c + d } : r);
          const variant = (p: number[]): typeof choice => {
            const up = choice.slice();
            up[t] = { ...c, x: shift(c.x, p[1]), y: shift(c.y, p[2]), hh: seen.tracks[t].hh * Math.max(p[3], 0.25), grow: { ...g0, base: Math.max(p[0], 0.002), step: Math.max(p[4] ?? g0.step, 0.002) } };
            return up;
          };
          const lossOf = (p: number[]) => score(variant(p))?.trainError ?? Infinity;
          // Place and height together first (one alone can make things worse before the other makes them better).
          let start = [g0.base, 0, 0, 1, g0.step], startE = Infinity;
          for (const dx of [0, -0.006, 0.006]) for (const dy of [0, -0.01, -0.02, 0.01]) for (const sh of [1, 0.5]) {
            const e = lossOf([g0.base, dx, dy, sh, g0.step]);
            if (e < startE) { startE = e; start = [g0.base, dx, dy, sh, g0.step]; }
          }
          const r = refine(start, [0.005, 0.003, 0.005, 0.25, 0.0025], lossOf, 2);
          grown.set(t, variant(r.params)[t]!);
        }
        const up = choice.slice();
        up[t] = { ...grown.get(t)!, kind: c.kind };
        options.push(up);
      }
      for (const axis of ['x', 'y'] as const) {
        const i = t * 2 + (axis === 'x' ? 0 : 1);
        for (const f of fits[i].slice(0, 6)) {
          if (f.rule === c[axis]) continue;
          const up = choice.slice();
          up[t] = { ...c, [axis]: f.rule };
          options.push(up);
        }
      }
    });
    let best: { cand: Candidate; ch: typeof choice; gain: number } | null = null;
    for (const ch of options) {
      const cand = score(ch);
      if (!cand || cand.chars > maxChars || !(cand.trainError < current.trainError - 1e-5)) continue;
      const gain = (current.trainError - cand.trainError) / Math.max(4, cand.chars - current.chars);
      if (!best || gain > best.gain) best = { cand, ch, gain };
    }
    if (!best) break;
    choice = best.ch;
    current = best.cand;
    path.push(current);
  }
  return { seen, fits, path };
}

/** The best cart on the path that fits a budget, by training error. */
export function bestUnder(path: readonly Candidate[], budget: number): Candidate | null {
  let best: Candidate | null = null;
  for (const c of path) if (c.chars <= budget && (!best || c.trainError < best.trainError)) best = c;
  return best;
}
