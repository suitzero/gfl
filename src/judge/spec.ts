/**
 * What a scene should be, written as data: a list of clauses a judge can
 * score without a person looking at the picture.
 *
 * A spec names objects by id and maps each id to its palette color, because
 * color is how the judge finds an object both in the compiled program and in
 * a render, whatever spelling the program was written in.
 */
import type { Vec3 } from '../gfl/surreal';

/** An object id from `Spec.objects`, or 'floor'. */
export type Ref = string;

export type Clause =
  /** The item's lowest point touches the support's highest point (a floor plane or an object's top). */
  | { kind: 'rests-on'; item: Ref; support: Ref }
  /** The item's center is above the support's footprint, inside `within` of its half extents (default 0.75). */
  | { kind: 'over'; item: Ref; support: Ref; within?: number }
  /** The item's center is at a world point. */
  | { kind: 'place'; item: Ref; at: Vec3 }
  /** The item's bounding box has this size (full extents), within `rel` of each axis (default 0.06). */
  | { kind: 'size'; item: Ref; size: Vec3; rel?: number }
  /** Where and how big the item was at the start: 'both' (default), only 'place' or only 'size'. */
  | { kind: 'keep'; item: Ref; what?: 'both' | 'place' | 'size' }
  /** Every object no other clause names keeps its place and size; the floor and the camera stay. */
  | { kind: 'keep-rest' }
  /** The item's center moved across the picture by this fraction of its width (dx, + right) or height (dy, + down). */
  | { kind: 'screen-move'; item: Ref; dx?: [number, number]; dy?: [number, number] }
  /** The item's center is inside the picture, at least `margin` from each edge (default 0.05). */
  | { kind: 'in-view'; item: Ref; margin?: number }
  /** The item spans this fraction of the picture's rows. Needs a render. */
  | { kind: 'fill'; item: Ref; range: [number, number] }
  /** At least `min` of the item's silhouette is not hidden by other objects. Needs two renders. */
  | { kind: 'visible'; item: Ref; min: number }
  /** At most `max` of the item's silhouette can be seen: other objects hide the rest. Needs two renders. */
  | { kind: 'hidden'; item: Ref; max: number }
  /**
   * The item is turned about the vertical, counter-clockwise seen from above, in degrees: `by` this much from
   * where it started, or `to` this heading (its own x axis measured from the world's +x). Turns that look the
   * same count as the same (a half turn for a box, a quarter turn for a square one), and the item must stay
   * upright. Within `tol` degrees (default 5).
   */
  | { kind: 'turn'; item: Ref; by?: number; to?: number; tol?: number }
  /** The two objects do not pass through each other: their footprints on the floor are apart, or one is wholly above the other. */
  | { kind: 'apart'; item: Ref; other: Ref }
  /** In the picture, the item's center is left (or right) of the other's. */
  | { kind: 'left-of' | 'right-of'; item: Ref; other: Ref }
  /** The item is nearer the camera than the other. */
  | { kind: 'nearer'; item: Ref; other: Ref }
  /** Every color's pixels overlap the target picture's by at least `iou`. Needs the target and two renders. */
  | { kind: 'looks-like'; iou: number };

export type ClauseKind = Clause['kind'];

export interface Spec {
  /** Object id to palette color. */
  objects: Record<string, string>;
  /** Color of the floor plane. */
  floor: string;
  /** Length that tolerances are measured in: about half the size of the scene. */
  scale: number;
  clauses: Clause[];
}

/** Clauses the judge can score from the program alone, without rendering. */
export const GEOMETRIC: ReadonlySet<ClauseKind> = new Set<ClauseKind>([
  'turn', 'apart', 'rests-on', 'over', 'place', 'size', 'keep', 'keep-rest', 'screen-move', 'in-view', 'left-of', 'right-of', 'nearer',
]);

export const needsRender = (c: Clause) => !GEOMETRIC.has(c.kind);

const n = (x: number) => String(Math.round(x * 1000) / 1000);
const v = (x: readonly number[]) => `[${x.map(n).join(' ')}]`;
const r = (x: readonly [number, number]) => `${n(x[0])}..${n(x[1])}`;

/** One clause as a short line, for logs, reports and an agent's feedback. */
export function clauseText(c: Clause): string {
  switch (c.kind) {
    case 'rests-on': return `(rests-on ${c.item} ${c.support})`;
    case 'over': return `(over ${c.item} ${c.support}${c.within !== undefined ? ` :within ${n(c.within)}` : ''})`;
    case 'place': return `(place ${c.item} ${v(c.at)})`;
    case 'size': return `(size ${c.item} ${v(c.size)})`;
    case 'keep': return `(keep ${c.item}${c.what && c.what !== 'both' ? ` :${c.what}` : ''})`;
    case 'keep-rest': return '(keep-rest)';
    case 'screen-move': return `(screen-move ${c.item}${c.dx ? ` :dx ${r(c.dx)}` : ''}${c.dy ? ` :dy ${r(c.dy)}` : ''})`;
    case 'in-view': return `(in-view ${c.item})`;
    case 'fill': return `(fill ${c.item} ${r(c.range)})`;
    case 'visible': return `(visible ${c.item} ${n(c.min)})`;
    case 'hidden': return `(hidden ${c.item} ${n(c.max)})`;
    case 'turn': return `(turn ${c.item}${c.by !== undefined ? ` :by ${n(c.by)}` : ''}${c.to !== undefined ? ` :to ${n(c.to)}` : ''})`;
    case 'left-of': case 'right-of': case 'nearer': case 'apart': return `(${c.kind} ${c.item} ${c.other})`;
    case 'looks-like': return `(looks-like :iou ${n(c.iou)})`;
  }
}

export function specText(spec: Spec): string {
  return spec.clauses.map(clauseText).join('\n');
}

/** Ids a clause is about. keep-rest leaves out every object some other clause names. */
export function clauseItems(c: Clause): Ref[] {
  switch (c.kind) {
    case 'keep-rest': case 'looks-like': return [];
    case 'left-of': case 'right-of': case 'nearer': case 'apart': return [c.item];
    default: return [c.item];
  }
}
