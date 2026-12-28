/**
 * Prints a search scene as the shortest GFL the photo search knows how to
 * write, already minified (see charCount.ts), so its length is its count.
 *
 * Tricks, all of them plain GFL that the reference parser reads:
 *  - defaults are left out: no material for white, no :center at the origin,
 *    no :radius 1, no :size [1 1 1], no rotate for angle 0;
 *  - numbers drop the leading zero (.5, -.25) and trailing zeros;
 *  - a color is the shorter of its palette name and an [r g b] triple whose
 *    nearest palette entry is the same color, for example [.5 .1 .3];
 *  - several shapes go in a bare (union ...), one shape stands alone.
 *
 * The search draws the scene with the same rounded numbers it prints, so
 * the picture it scores is the picture the program makes.
 */
import { PALETTE, COLOR_NAMES, DEFAULT_MATERIAL, colorToPaletteIndex } from '../gfl/palette';
import { normalize, type Vec3 } from '../gfl/interpreter';
import { BACKDROP_NORMALS, type SearchScene, type Shape } from './photoSearch';

/** Shortest decimal spelling: no leading zero, no trailing zeros, no -0. */
export function shortNumber(n: number, digits = 2): string {
  const f = 10 ** digits;
  let r = Math.round(n * f) / f;
  if (Object.is(r, -0)) r = 0;
  let s = String(r);
  if (s.startsWith('0.')) s = s.slice(1);
  else if (s.startsWith('-0.')) s = `-${s.slice(2)}`;
  return s;
}

const vec = (v: readonly number[], digits = 2) => `[${v.map((x) => shortNumber(x, digits)).join(' ')}]`;

/** Shortest literal for each palette entry: its quoted name, or an [r g b] triple that maps to it. */
export const SHORT_COLORS: readonly string[] = (() => {
  const best = COLOR_NAMES.map((name) => `"${name}"`);
  const steps = Array.from({ length: 11 }, (_, i) => i / 10);
  for (const r of steps) for (const g of steps) for (const b of steps) {
    const text = vec([r, g, b], 1);
    const index = colorToPaletteIndex([r, g, b]);
    if (text.length < best[index].length) best[index] = text;
  }
  return best;
})();

const isZero = (v: readonly number[]) => v.every((x) => x === 0);
const isOne = (v: readonly number[]) => v.every((x) => x === 1);

function geometry(s: Shape, digits: number): string {
  if (s.kind === 'sphere') {
    const r = s.size[0] === 1 ? '' : ` :radius ${shortNumber(s.size[0], digits)}`;
    const c = isZero(s.center) ? '' : ` :center${vec(s.center, digits)}`;
    return `(sphere${r}${c})`;
  }
  let g = isOne(s.size) ? '(box)' : `(box :size${vec(s.size, digits)})`;
  if (s.angle) g = `(rotate :axis[0 0 1]:angle ${shortNumber(s.angle, digits)}${g})`;
  if (!isZero(s.center)) g = `(translate :offset${vec(s.center, digits)}${g})`;
  return g;
}

const painted = (color: number, g: string) => (color === DEFAULT_MATERIAL ? g : `(material :color${SHORT_COLORS[color]}${g})`);

/** One shape, minified. */
export function shortShape(s: Shape, digits = 2): string {
  return painted(s.color, geometry(s, digits));
}

/** Backdrop offset as printed: one decimal is enough, the plane is behind every shape the search places. */
export function shortBackdropOffset(tilt: number): number {
  return Math.round(30 * normalize([...BACKDROP_NORMALS[tilt]] as Vec3)[2]) / 10;
}

export function shortBackdrop(b: NonNullable<SearchScene['backdrop']>): string {
  return painted(b.color, `(plane :normal${vec(BACKDROP_NORMALS[b.tilt])}:offset ${shortNumber(shortBackdropOffset(b.tilt))})`);
}

/** The whole scene, minified. An empty scene prints as an empty string. */
export function shortProgram(scene: SearchScene, digits = 2): string {
  const items = [...(scene.backdrop ? [shortBackdrop(scene.backdrop)] : []), ...scene.shapes.map((s) => shortShape(s, digits))];
  if (items.length === 0) return '';
  return items.length === 1 ? items[0] : `(union${items.join('')})`;
}

/** Character count of a scene's short program, without building the whole string. */
export function shortLength(scene: SearchScene, digits = 2): number {
  const backdrop = scene.backdrop ? shortBackdrop(scene.backdrop).length : 0;
  let total = backdrop;
  for (const s of scene.shapes) total += shortShape(s, digits).length;
  const items = scene.shapes.length + (scene.backdrop ? 1 : 0);
  return items > 1 ? total + '(union)'.length : total;
}

/** Re-exported for pages that show which palette entry a literal stands for. */
export { PALETTE };
