/**
 * Reference interpreter: evaluates a program's distance field directly on the CPU.
 * This file defines what a GFL program means; the GLSL compiler is tested against it.
 */
import type { ASTNode } from './types';
import { getParam, validateAST } from './schema';
import { activeNode, splitScene } from './budget';
import { DEFAULT_MATERIAL, colorToPaletteIndex } from './palette';

export type Vec3 = [number, number, number];

export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (a: Vec3): Vec3 => {
  const len = Math.sqrt(dot(a, a));
  return [a[0] / len, a[1] / len, a[2] / len];
};
/** a + b * s */
export const addScaled = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];

/** Right-handed rotation about a unit axis. */
export function rotateAxis(p: Vec3, k: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  return addScaled(addScaled([p[0] * c, p[1] * c, p[2] * c], cross(k, p), Math.sin(angle)), k, dot(k, p) * (1 - c));
}

export interface Field {
  /** Signed distance from p to the surface. */
  dist(p: Vec3): number;
  /** Material number (palette index) of the surface nearest to p. */
  material(p: Vec3): number;
}

export interface CompiledScene {
  /** Null when the program has no geometry. */
  field: Field | null;
  camera: { position: Vec3; fov: number };
}

/** A field that evaluates its child at a moved point. */
function transformed(child: Field, toLocal: (p: Vec3) => Vec3, distScale = 1): Field {
  return {
    dist: (p) => child.dist(toLocal(p)) * distScale,
    material: (p) => child.material(toLocal(p)),
  };
}

function build(input: ASTNode, budget: number, material: number): Field {
  const node = activeNode(input, budget);
  const param = (name: string) => getParam(node, name);
  const child = () => build(node.children[0], budget, material);
  const primitive = (dist: (p: Vec3) => number): Field => ({ dist, material: () => material });

  switch (node.type) {
    case 'sphere': {
      const [cx, cy, cz] = param('center') as Vec3;
      const r: number = param('radius');
      return primitive((p) => {
        const x = p[0] - cx, y = p[1] - cy, z = p[2] - cz;
        return Math.sqrt(x * x + y * y + z * z) - r;
      });
    }
    case 'box': {
      const [bx, by, bz] = param('size') as Vec3;
      return primitive((p) => {
        const qx = Math.abs(p[0]) - bx, qy = Math.abs(p[1]) - by, qz = Math.abs(p[2]) - bz;
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
        return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0);
      });
    }
    case 'plane': {
      const n = normalize(param('normal'));
      const h: number = param('offset');
      return primitive((p) => dot(p, n) + h);
    }
    case 'translate': {
      const o: Vec3 = param('offset');
      return transformed(child(), (p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
    }
    case 'scale': {
      const f: number = param('factor');
      return transformed(child(), (p) => [p[0] / f, p[1] / f, p[2] / f], f);
    }
    case 'rotate': {
      const axis = normalize(param('axis'));
      const angle: number = param('angle');
      return transformed(child(), (p) => rotateAxis(p, axis, -angle));
    }
    case 'repeat': {
      const ax = normalize(param('axis'));
      const spacing: number = param('spacing');
      const last: number = param('count') - 1;
      return transformed(child(), (p) => {
        const cell = Math.min(Math.max(Math.floor(dot(p, ax) / spacing + 0.5), 0), last);
        return addScaled(p, ax, -cell * spacing);
      });
    }
    case 'mirror': {
      const ax = normalize(param('axis'));
      return transformed(child(), (p) => {
        const d = dot(p, ax);
        return d < 0 ? addScaled(p, ax, -2 * d) : p;
      });
    }
    case 'radial-repeat': {
      const ax = normalize(param('axis'));
      const right = normalize(cross(Math.abs(ax[1]) < 0.999 ? [0, 1, 0] : [1, 0, 0], ax));
      const fwd = cross(ax, right);
      const sector = (2 * Math.PI) / param('count');
      return transformed(child(), (p) => {
        const x = dot(p, right), z = dot(p, fwd);
        const r = Math.sqrt(x * x + z * z);
        const shifted = Math.atan2(x, z) + sector / 2;
        const phi = shifted - sector * Math.floor(shifted / sector) - sector / 2;
        const u = r * Math.sin(phi), v = r * Math.cos(phi), w = dot(p, ax);
        return [
          right[0] * u + fwd[0] * v + ax[0] * w,
          right[1] * u + fwd[1] * v + ax[1] * w,
          right[2] * u + fwd[2] * v + ax[2] * w,
        ];
      });
    }
    case 'material':
      return build(node.children[0], budget, colorToPaletteIndex(param('color')));
    case 'union':
    case 'intersect':
    case 'subtract':
    case 'smooth-union':
      return node.children.map((c) => build(c, budget, material)).reduce(COMBINE[node.type](param('k')));
    default:
      throw new Error(`No interpretation for node '${node.type}'`);
  }
}

/** Combines two fields. `takeB` decides whose surface is visible, and so whose material is used. */
const combine = (dist: (a: number, b: number) => number, takeB: (a: number, b: number) => boolean) =>
  (a: Field, b: Field): Field => ({
    dist: (p) => dist(a.dist(p), b.dist(p)),
    material: (p) => (takeB(a.dist(p), b.dist(p)) ? b : a).material(p),
  });

const COMBINE = {
  union: () => combine((a, b) => Math.min(a, b), (a, b) => b < a),
  intersect: () => combine((a, b) => Math.max(a, b), (a, b) => b > a),
  subtract: () => combine((a, b) => Math.max(a, -b), (a, b) => -b > a),
  'smooth-union': (k: number) => combine((a, b) => {
    const h = Math.min(Math.max(0.5 + (0.5 * (b - a)) / k, 0), 1);
    return b * (1 - h) + a * h - k * h * (1 - h);
  }, (a, b) => b < a),
};

/** Prepares a program for evaluation. */
export function interpret(ast: ASTNode, budget = Infinity): CompiledScene {
  validateAST(ast);
  const { camera, geometry } = splitScene(ast);
  return {
    field: geometry && build(geometry, budget, DEFAULT_MATERIAL),
    camera: { position: getParam(camera, 'position'), fov: getParam(camera, 'fov') },
  };
}
