/**
 * Short videos for the inverse task: frame sequences with no buttons.
 *
 * Two are GFL scenes animated by `time` (exact ground truth, with a known
 * source length); two are painted in flat colors, frame by frame, by code
 * that is not GFL, so no program reproduces them exactly; one is the Bounce
 * cart, a video made by stepping state.
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { parseCart } from './cart';
import { CARTS } from './carts';
import { cartFrames } from './play';
import { gflChars } from '../inverse/charCount';
import { PALETTE } from '../gfl/palette';

export interface Video {
  id: string;
  name: string;
  kind: 'gfl' | 'painted' | 'cart';
  /** For GFL videos and the cart: the source that makes it, and its length. */
  source?: string;
  sourceChars?: number;
  /** Frames 0..count-1, RGB, size × size. */
  frames(size: number, count: number): Uint8ClampedArray[];
  /** One frame on its own, for videos that have no state (not the cart). */
  frameAt?(size: number, k: number): Uint8ClampedArray;
}

const FPS = 30;

function gflVideo(id: string, name: string, source: string): Video {
  const ast = parseGFL(source);
  return {
    id, name, kind: 'gfl', source, sourceChars: gflChars(source),
    frameAt(size, k) {
      const out = renderFrame(ast, { width: size, time: k / FPS }).color;
      const rgb = new Uint8ClampedArray(size * size * 3);
      for (let i = 0; i < size * size; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = out[i * 4 + c];
      return rgb;
    },
    frames(size, count) {
      return Array.from({ length: count }, (_, k) => this.frameAt!(size, k));
    },
  };
}

type RGB = readonly [number, number, number];
interface Shape { covers(x: number, y: number): boolean; color: RGB }
const disc = (cx: number, cy: number, r: number, color: RGB): Shape => ({ covers: (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, color });
const rect = (x0: number, y0: number, x1: number, y1: number, color: RGB): Shape => ({ covers: (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, color });

/** Paints flat shapes in world units (x, y in about -1..1, y up), 2 × 2 samples per pixel. */
function paintedVideo(id: string, name: string, background: RGB, shapesAt: (k: number) => Shape[]): Video {
  return {
    id, name, kind: 'painted',
    frames(size, count) {
      return Array.from({ length: count }, (_, k) => this.frameAt!(size, k));
    },
    frameAt(size, k) {
      const half = 1.035; // what the default camera sees of the z = 0 plane
      {
        const shapes = shapesAt(k);
        const rgb = new Uint8ClampedArray(size * size * 3);
        for (let py = 0; py < size; py++) {
          for (let px = 0; px < size; px++) {
            const acc = [0, 0, 0];
            for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
              const x = ((px + (sx + 0.5) / 2) / size * 2 - 1) * half, y = (1 - (py + (sy + 0.5) / 2) / size * 2) * half;
              let c = background;
              for (const s of shapes) if (s.covers(x, y)) c = s.color;
              acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
            }
            const i = (py * size + px) * 3;
            rgb[i] = acc[0] / 4; rgb[i + 1] = acc[1] / 4; rgb[i + 2] = acc[2] / 4;
          }
        }
        return rgb;
      }
    },
  };
}

const PENDULUM = `; A pendulum: the bob swings on an arc.
(define (swing) (* .9 (sin (* 2.2 time))))
(union
  (material :color "dark-blue" (plane :normal [0 0 1] :offset 3))
  (material :color "light-gray" (translate :offset [0 .85 0] (box :size [.06 .06 .06])))
  (material :color "yellow" (sphere :radius .14 :center [(* 1.1 (sin (swing))) (- .85 (* 1.1 (cos (swing)))) 0])))`;

const ORBIT = `; A planet circles its sun, and a moon circles the planet.
(define (px) (* .65 (cos (* 1.1 time))))
(define (py) (* .4 (sin (* 1.1 time))))
(union
  (material :color "black" (plane :normal [0 0 1] :offset 3))
  (material :color "orange" (sphere :radius .2))
  (material :color "blue" (sphere :radius .1 :center [(px) (py) 0]))
  (material :color "light-gray" (sphere :radius .05 :center [(+ (px) (* .2 (cos (* 4 time)))) (+ (py) (* .2 (sin (* 4 time)))) 0])))`;

const BOUNCE = CARTS.find((c) => c.id === 'bounce')!;

/**
 * Painted colors are palette colors at a shade GFL's light can give: a flat
 * surface facing the camera gets about 0.61 of its color. So the painted
 * videos differ from anything GFL draws in shading and shape, not in hue.
 */
const shade = (index: number, k: number): RGB => PALETTE[index].rgb.map((c) => Math.min(255, Math.round(c * k))) as unknown as RGB;
const FACING = 0.61;

export const VIDEOS: readonly Video[] = [
  gflVideo('pendulum', 'Pendulum (GFL)', PENDULUM),
  gflVideo('orbit', 'Sun, planet, moon (GFL)', ORBIT),
  paintedVideo('sunset', 'Sun going down (painted)', shade(14, FACING), (k) => [
    disc(0.1, 0.75 - 0.004 * k, 0.18, shade(10, 0.9)),
    rect(-2, -2, 2, -0.35, shade(1, FACING)),
  ]),
  paintedVideo('ferris', 'Two cars on a wheel (painted)', shade(12, FACING), (k) => {
    const a = 0.05 * k;
    return [
      rect(-0.04, -1.1, 0.04, 0, shade(5, FACING)),
      disc(0.6 * Math.cos(a), 0.6 * Math.sin(a), 0.13, shade(8, 0.9)),
      disc(-0.6 * Math.cos(a), -0.6 * Math.sin(a), 0.13, shade(11, 0.9)),
    ];
  }),
  {
    id: 'bounce', name: 'Bounce (cart)', kind: 'cart', source: BOUNCE.source, sourceChars: gflChars(BOUNCE.source),
    frames(size, count) { return cartFrames(parseCart(BOUNCE.source), Array.from({ length: count - 1 }, () => ({})), size, 'fast'); },
  },
];
