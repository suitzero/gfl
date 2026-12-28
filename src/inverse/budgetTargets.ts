/**
 * Target pictures for the character-budget runs, painted in plain TypeScript
 * so Node and the browser get the same pixels.
 *
 * Two kinds:
 *  - "photo-like" pictures with gradients, soft edges and shapes the search
 *    cannot draw exactly (an apple, a sunset, a house, mountains...);
 *  - pictures rendered from a known GFL program, so a run can be compared
 *    with the length of a program that draws the picture exactly.
 *
 * None of these are real photographs. Real photos can be tried on the page.
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { tidyShape, type SearchScene, type Shape } from './photoSearch';
import { shortProgram } from './shortScene';
import { gflChars } from './charCount';

type RGB = readonly [number, number, number];

export interface BudgetTarget {
  id: string;
  name: string;
  kind: 'painted' | 'program';
  /** For kind 'program': the short program that draws the target, and its character count. */
  source?: string;
  sourceChars?: number;
  /** RGB 0..255, 3 per pixel, size × size. */
  paint(size: number): Float32Array;
}

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1);

/** Color stops: [position 0..1, color]. */
function ramp(stops: readonly (readonly [number, string])[]): (t: number) => RGB {
  const s = stops.map(([p, c]) => [p, hex(c)] as const);
  return (t) => {
    t = clamp01(t);
    for (let i = 1; i < s.length; i++) {
      if (t <= s[i][0]) return mix(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0] || 1));
    }
    return s[s.length - 1][1];
  };
}

/** A layer: where it covers (x, y in 0..1, y down), its color there, and its opacity. */
interface Layer {
  covers(x: number, y: number): boolean;
  color(x: number, y: number): RGB;
  alpha?: number;
}

const solid = (c: string) => { const rgb = hex(c); return () => rgb; };
const everywhere = () => true;
const rect = (x0: number, y0: number, w: number, h: number) => (x: number, y: number) => x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + h;
const ellipse = (cx: number, cy: number, rx: number, ry: number, turn = 0) => (x: number, y: number) => {
  const c = Math.cos(turn), s = Math.sin(turn);
  const dx = x - cx, dy = y - cy;
  const u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry;
  return u * u + v * v <= 1;
};
const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);
/** Triangle with corners a, b, c. */
const triangle = (a: RGB, b: RGB, c: RGB) => (x: number, y: number) => {
  const side = (p: RGB, q: RGB) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  const d1 = side(a, b), d2 = side(b, c), d3 = side(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const pt = (x: number, y: number): RGB => [x, y, 0];

/** Paints layers with 4 × 4 samples per pixel. */
function paintLayers(layers: readonly Layer[], size: number): Float32Array {
  const out = new Float32Array(size * size * 3);
  const n = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const x = (px + (sx + 0.5) / n) / size, y = (py + (sy + 0.5) / n) / size;
          let c: RGB = [0, 0, 0];
          for (const l of layers) if (l.covers(x, y)) c = mix(c, l.color(x, y), l.alpha ?? 1);
          acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
        }
      }
      const i = (py * size + px) * 3;
      out[i] = acc[0] / (n * n); out[i + 1] = acc[1] / (n * n); out[i + 2] = acc[2] / (n * n);
    }
  }
  return out;
}

function painted(id: string, name: string, layers: readonly Layer[]): BudgetTarget {
  return { id, name, kind: 'painted', paint: (size) => paintLayers(layers, size) };
}

const wall = ramp([[0, '#e9e4dc'], [1, '#bdb6ab']]);
const appleSkin = ramp([[0, '#ff6a6a'], [0.6, '#d0101e'], [1, '#6e0710']]);
const sky = ramp([[0, '#2b2160'], [0.6, '#d9536b'], [1, '#ffb15c']]);
const sea = ramp([[0, '#1f3b73'], [1, '#0c1730']]);
const day = ramp([[0, '#3c8ddc'], [1, '#bfe3ff']]);

const APPLE = painted('apple', 'Apple', [
  { covers: everywhere, color: (_x, y) => wall(y) },
  { covers: ellipse(0.52, 0.8, 0.3, 0.06), color: solid('#000000'), alpha: 0.25 },
  { covers: circle(0.5, 0.55, 0.27), color: (x, y) => appleSkin(Math.hypot(x - 0.42, y - 0.42) / 0.36) },
  { covers: rect(0.49, 0.2, 0.025, 0.1), color: solid('#5a3a1a') },
  { covers: ellipse(0.58, 0.24, 0.08, 0.035, -0.5), color: solid('#2f9a3a') },
]);

const SUNSET = painted('sunset', 'Sunset', [
  { covers: rect(0, 0, 1, 0.62), color: (_x, y) => sky(y / 0.62) },
  { covers: circle(0.5, 0.58, 0.14), color: solid('#ffe680') },
  { covers: rect(0, 0.62, 1, 0.38), color: (_x, y) => sea((y - 0.62) / 0.38) },
  ...Array.from({ length: 6 }, (_, i): Layer => ({
    covers: rect(0.42 + (i % 2) * 0.03, 0.66 + i * 0.045, 0.13 - i * 0.015, 0.012), color: solid('#ffd278'), alpha: 0.6,
  })),
]);

const HOUSE = painted('house', 'House', [
  { covers: everywhere, color: (_x, y) => day(y / 0.7) },
  { covers: rect(0, 0.75, 1, 0.25), color: solid('#4f9a3c') },
  { covers: rect(0.25, 0.45, 0.5, 0.33), color: solid('#e8d6b0') },
  { covers: triangle(pt(0.2, 0.46), pt(0.8, 0.46), pt(0.5, 0.22)), color: solid('#a8322d') },
  { covers: rect(0.44, 0.6, 0.12, 0.18), color: solid('#6b4226') },
  { covers: rect(0.3, 0.52, 0.1, 0.08), color: solid('#9fd3f0') },
  { covers: rect(0.6, 0.52, 0.1, 0.08), color: solid('#9fd3f0') },
]);

const MOUNTAINS = painted('mountains', 'Mountains', [
  { covers: everywhere, color: (_x, y) => day(y) },
  { covers: circle(0.8, 0.18, 0.07), color: solid('#fff3c4') },
  { covers: triangle(pt(-0.1, 0.85), pt(0.45, 0.3), pt(0.9, 0.85)), color: (_x, y) => mix(hex('#6f6a80'), hex('#3d3a4a'), y) },
  { covers: triangle(pt(0.29, 0.46), pt(0.45, 0.3), pt(0.6, 0.46)), color: solid('#f4f4f8') },
  { covers: triangle(pt(0.4, 0.9), pt(0.78, 0.45), pt(1.2, 0.9)), color: solid('#4a5f48') },
  { covers: rect(0, 0.82, 1, 0.18), color: solid('#2f6b33') },
]);

const RED_DISC = painted('red-disc', 'Red disc on white', [
  { covers: everywhere, color: solid('#f6f4ef') },
  { covers: circle(0.5, 0.5, 0.25), color: solid('#c8102e') },
]);

const BALLS = painted('balls', 'Three balls', [
  { covers: everywhere, color: (_x, y) => mix(hex('#3a3a46'), hex('#14141a'), y) },
  { covers: circle(0.28, 0.6, 0.16), color: (x, y) => mix(hex('#ffd34d'), hex('#a26a00'), clamp01(Math.hypot(x - 0.23, y - 0.54) / 0.22)) },
  { covers: circle(0.55, 0.45, 0.13), color: (x, y) => mix(hex('#6fd0ff'), hex('#0b4f7a'), clamp01(Math.hypot(x - 0.51, y - 0.4) / 0.18)) },
  { covers: circle(0.77, 0.66, 0.1), color: (x, y) => mix(hex('#ff8ab8'), hex('#8a1040'), clamp01(Math.hypot(x - 0.74, y - 0.62) / 0.14)) },
]);

const sphere = (center: [number, number, number], r: number, color: number): Shape =>
  tidyShape({ kind: 'sphere', center, size: [r, r, r], angle: 0, color });
const box = (center: [number, number, number], size: [number, number, number], angle: number, color: number): Shape =>
  tidyShape({ kind: 'box', center, size, angle, color });

export const SNOWMAN_SCENE: SearchScene = {
  backdrop: { color: 12, tilt: 2 },
  shapes: [
    sphere([0, -0.8, 0], 0.65, 7),
    sphere([0, 0.1, 0.1], 0.45, 7),
    sphere([0, 0.75, 0.2], 0.32, 7),
    box([0.2, 0.75, 0.5], [0.14, 0.04, 0.04], -0.1, 9),
    box([0, 1.12, 0.2], [0.26, 0.14, 0.22], 0.15, 0),
  ],
};

const TOYS_SCENE: SearchScene = {
  backdrop: { color: 13, tilt: 1 },
  shapes: [
    sphere([-0.8, 0.4, 0], 0.6, 8),
    box([0.9, -0.5, 0.2], [0.5, 0.3, 0.2], 0.4, 10),
    sphere([0.6, 0.7, -0.4], 0.35, 11),
  ],
};

/** A target drawn by a known program, through the reference renderer. */
function fromProgram(id: string, name: string, scene: SearchScene): BudgetTarget {
  const source = shortProgram(scene);
  const ast = parseGFL(source);
  return {
    id, name, kind: 'program', source, sourceChars: gflChars(source),
    paint(size) {
      const frame = renderFrame(ast, { width: size });
      const out = new Float32Array(size * size * 3);
      for (let i = 0; i < size * size; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = frame.color[i * 4 + c];
      return out;
    },
  };
}

export const BUDGET_TARGETS: readonly BudgetTarget[] = [
  RED_DISC,
  APPLE,
  SUNSET,
  HOUSE,
  MOUNTAINS,
  BALLS,
  fromProgram('snowman', 'Snowman (GFL)', SNOWMAN_SCENE),
  fromProgram('toys', 'Ball, block, ball (GFL)', TOYS_SCENE),
];
