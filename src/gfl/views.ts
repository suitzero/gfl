/**
 * Pictures made for a model that edits GFL by looking:
 *
 * - Orthographic top, front and side views of a frame, with an 8 x 8 grid.
 *   Column c of the grid, written in binary, is the x signs of the first three
 *   octree digits (1 = +), so a model can read an address off the picture.
 * - A grid over any picture, numbered 0 to 7, the size of a vision patch.
 * - Contact sheets: eight renders of one literal, one per next octal digit.
 *   Picking one appends that digit, which is three more surreal signs (or one
 *   more octree level). This is a slider for a model: a step down the tree.
 * - The anytime schedule: refinement levels where both the literals and the
 *   picture get one level finer, coarse to fine.
 *
 * Everything here is plain arrays, so the browser and the CLI share it.
 */
import type { ASTNode } from './types';
import { parseGFL } from './parser';
import { interpret, addScaled, dot, normalize, type Vec3 } from './interpreter';
import { march, surfaceNormal, renderFrame } from './cpuRender';
import { PALETTE } from './palette';
import { tokenize } from './reader';
import { addressAxes, type Frame } from './surreal';

/** RGBA, 8 bits per channel, row 0 at the top. */
export interface Image {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function blankImage(width: number, height: number, gray = 24): Image {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([gray, gray, gray, 255], i * 4);
  return { width, height, data };
}

// ---------------------------------------------------------------------------
// Anytime refinement

export interface RefinementStep {
  /** Literal precision: signs per `~`, digits per `@` (bits per coordinate). */
  depth: number;
  /** Picture size in pixels. Each step splits every pixel into four. */
  size: number;
}

/**
 * Coarse-to-fine levels for a program whose longest literal has `depth`
 * levels. Every step refines the literals by one level, the picture by one
 * quadtree level, or both, and the last step is exact. The work units of a
 * step (four child pixels per pixel, one more sign per literal) do not depend
 * on each other, so they can all run in parallel; the pixel work of all steps
 * together is only 4/3 of the final picture's.
 */
export function refinementSteps(depth: number, finalSize: number, startSize = 8): RefinementStep[] {
  const pixelLevels = Math.max(0, Math.ceil(Math.log2(finalSize / Math.min(startSize, finalSize))));
  const count = Math.max(depth, pixelLevels);
  const steps: RefinementStep[] = [];
  for (let i = 0; i <= count; i++) {
    steps.push({ depth: Math.min(i, depth), size: Math.min(startSize * 2 ** i, finalSize) });
  }
  return steps;
}

/** One anytime level: the program read at `step.depth`, drawn at `step.size`. */
export function renderStep(source: string, step: RefinementStep, options: { time?: number; budget?: number } = {}): Image {
  const ast = parseGFL(source, { depth: step.depth });
  const frame = renderFrame(ast, { width: step.size, ...options });
  return { width: frame.width, height: frame.height, data: frame.color };
}

// ---------------------------------------------------------------------------
// Orthographic views

export type ViewName = 'top' | 'front' | 'side';

/** For each view: where the eye sits (unit axis), and the picture's right and up directions. */
const VIEWS: Record<ViewName, { eye: Vec3; right: Vec3; up: Vec3 }> = {
  top: { eye: [0, 1, 0], right: [1, 0, 0], up: [0, 0, -1] },
  front: { eye: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0] },
  side: { eye: [-1, 0, 0], right: [0, 0, 1], up: [0, 1, 0] },
};

const LIGHT_DIR = normalize([1, 2, 1]);

/** Draws the frame's cube straight along an axis, without perspective, so positions read off as numbers. */
export function renderOrthographic(ast: ASTNode, view: ViewName, frame: Frame, size: number, time = 0): Image {
  const { field } = interpret(ast, { time });
  const { eye, right, up } = VIEWS[view];
  const image = blankImage(size, size, 0);
  if (!field) return image;
  const dir: Vec3 = [-eye[0], -eye[1], -eye[2]];
  const back = frame.half * 8;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const u = ((col + 0.5) / size) * 2 - 1;
      const v = 1 - ((row + 0.5) / size) * 2;
      let origin = addScaled(frame.center, eye, back);
      origin = addScaled(origin, right, u * frame.half);
      origin = addScaled(origin, up, v * frame.half);
      const t = march(field, origin, dir);
      if (t === Infinity) continue;
      const p = addScaled(origin, dir, t);
      const light = Math.max(dot(surfaceNormal(field, p), LIGHT_DIR), 0) + 0.2;
      const { rgb } = PALETTE[field.material(p)];
      const i = (row * size + col) * 4;
      for (let c = 0; c < 3; c++) image.data[i + c] = rgb[c] * light;
    }
  }
  return image;
}

// ---------------------------------------------------------------------------
// Grids and labels

/** 3 x 5 pixel digits, one string of 15 bits per glyph, row by row. */
const GLYPHS: Record<string, string> = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001',
  8: '111101111101111', 9: '111101111001111', '+': '000010111010000', '-': '000000111000000',
};

function setPixel(image: Image, x: number, y: number, rgb: readonly number[], alpha = 1): void {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const i = (y * image.width + x) * 4;
  for (let c = 0; c < 3; c++) image.data[i + c] = image.data[i + c] * (1 - alpha) + rgb[c] * alpha;
}

/** Writes text in the 3 x 5 font, `scale` pixels per font pixel. */
export function drawText(image: Image, text: string, x: number, y: number, scale = 1, rgb: readonly number[] = [255, 255, 255]): void {
  [...text].forEach((ch, k) => {
    const glyph = GLYPHS[ch];
    if (!glyph) return;
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (glyph[gy * 3 + gx] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) setPixel(image, x + (k * 4 + gx) * scale + sx, y + gy * scale + sy, rgb);
        }
      }
    }
  });
}

/**
 * Adds a margin with column and row numbers 0 to cells-1 and draws the grid
 * over the picture. With 8 cells over a frame view, a number's three bits are
 * the signs of one axis for the first three octree digits.
 */
export function withGrid(image: Image, cells = 8): Image {
  const scale = Math.max(1, Math.floor(image.width / 128));
  const margin = 8 * scale;
  const out = blankImage(image.width + margin, image.height + margin, 16);
  for (let y = 0; y < image.height; y++) {
    out.data.set(image.data.subarray(y * image.width * 4, (y + 1) * image.width * 4), ((y + margin) * out.width + margin) * 4);
  }
  for (let k = 0; k <= cells; k++) {
    const at = Math.min(Math.round((k * image.width) / cells), image.width - 1);
    for (let t = 0; t < image.height; t++) {
      setPixel(out, margin + at, margin + t, [255, 255, 255], 0.45);
      setPixel(out, margin + t, margin + Math.min(Math.round((k * image.height) / cells), image.height - 1), [255, 255, 255], 0.45);
    }
  }
  const cell = image.width / cells;
  for (let k = 0; k < cells; k++) {
    const label = String(k);
    drawText(out, label, Math.round(margin + (k + 0.5) * cell - 1.5 * scale), scale, scale, [200, 200, 200]);
    drawText(out, label, 2 * scale, Math.round(margin + (k + 0.5) * cell - 2.5 * scale), scale, [200, 200, 200]);
  }
  return out;
}

/** Lays pictures out in a grid, `labels` written above each one. */
export function tile(images: Image[], columns: number, labels: string[] = [], gap = 4): Image {
  const w = Math.max(...images.map((i) => i.width));
  const h = Math.max(...images.map((i) => i.height));
  const labelHeight = labels.length ? 9 : 0;
  const rows = Math.ceil(images.length / columns);
  const out = blankImage(columns * (w + gap) + gap, rows * (h + gap + labelHeight) + gap, 40);
  images.forEach((img, n) => {
    const x0 = gap + (n % columns) * (w + gap);
    const y0 = gap + Math.floor(n / columns) * (h + gap + labelHeight);
    if (labels[n]) drawText(out, labels[n], x0, y0 + 1);
    for (let y = 0; y < img.height; y++) {
      out.data.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), ((y0 + labelHeight + y) * out.width + x0) * 4);
    }
  });
  return out;
}

/** Top, front and side views of the frame with grids, plus the camera's picture. */
export function frameViews(ast: ASTNode, frame: Frame, size = 128, time = 0): Image {
  const views = (['top', 'front', 'side'] as const).map((v) => withGrid(renderOrthographic(ast, v, frame, size, time)));
  const frameImage = renderFrame(ast, { width: size, time });
  views.push(withGrid({ width: size, height: size, data: frameImage.color }));
  return tile(views, 2);
}

/** Per-axis sign paths an address leaves in each view's grid: which column and row it lands in. */
export function gridCell(digits: string, view: ViewName): { column: number; row: number } {
  const [x, y, z] = addressAxes(digits.slice(0, 3).padEnd(3, '0'));
  const bits = (signs: string, flip = false) => [...signs].reduce((n, s) => n * 2 + ((s === '+') !== flip ? 1 : 0), 0);
  if (view === 'top') return { column: bits(x), row: bits(z) };
  if (view === 'front') return { column: bits(x), row: bits(y, true) };
  return { column: bits(z), row: bits(y, true) };
}

// ---------------------------------------------------------------------------
// Contact sheets

export interface Literal {
  text: string;
  line: number;
  column: number;
}

/** Every `~` and `@` literal in a program, in reading order. */
export function literals(source: string): Literal[] {
  return tokenize(source)
    .filter((t) => t.type === 'SYMBOL' && /^[~@]/.test(t.value))
    .map(({ value, line, column }) => ({ text: value, line, column }));
}

function replaceLiteral(source: string, literal: Literal, text: string): string {
  const lines = source.split('\n');
  const line = lines[literal.line - 1];
  const at = literal.column - 1;
  lines[literal.line - 1] = line.slice(0, at) + text + line.slice(at + literal.text.length);
  return lines.join('\n');
}

export interface ContactSheet {
  literal: Literal;
  /** The program with the literal extended by digit 0, 1, ..., 7. */
  variants: string[];
  image: Image;
}

/**
 * Eight renders of one literal, labelled 0 to 7: the eight cells one octal
 * digit further down its tree. The literal's current value is the middle of
 * the sheet; a model answers with a digit.
 */
export function contactSheet(source: string, index: number, size = 64, time = 0): ContactSheet {
  const all = literals(source);
  const literal = all[index];
  if (!literal) throw new RangeError(`The program has ${all.length} frame literal(s); there is no number ${index}`);
  const variants = Array.from({ length: 8 }, (_, d) => replaceLiteral(source, literal, `${literal.text}${d}`));
  // A variant can leave the parameter's range (a fraction above 1, say); it shows as an empty tile.
  const images = variants.map((v) => {
    try {
      const frame = renderFrame(parseGFL(v), { width: size, time });
      return { width: size, height: size, data: frame.color };
    } catch {
      return blankImage(size, size, 60);
    }
  });
  return { literal, variants, image: tile(images, 4, images.map((_, d) => String(d))) };
}
