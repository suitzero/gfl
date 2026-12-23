/** Random program generator. Everything it can write comes from the schema. */
import type { ASTNode } from './types';
import { NODE_SPECS, type NodeSpec, type ParamSpec } from './schema';
import { makeNode } from './format';
import { COLOR_NAMES } from './palette';
import type { Frame } from './cpuRender';
import { interpret } from './interpreter';

/** Returns numbers in [0, 1). */
export type Rng = () => number;

/** mulberry32, seeded from any number of integers. */
export function makeRng(...seeds: number[]): Rng {
  let a = 0x9e3779b9;
  for (const seed of seeds) a = Math.imul(a ^ seed, 0x85ebca6b) ^ (a >>> 13);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GenerateOptions {
  /** Longest path from the root to a leaf, in nodes. Scene and camera are not counted. */
  maxDepth?: number;
  /** Most nodes in a program. Scene and camera are not counted. */
  maxNodes?: number;
}

export const GENERATE_DEFAULTS = { maxDepth: 6, maxNodes: 12 };

const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)];
const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

/** Numbers are multiples of 0.1, which keeps programs short. */
function sampleNumber(rng: Rng, [lo, hi]: readonly [number, number], integer?: boolean): number {
  return integer ? int(rng, lo, hi) : int(rng, Math.round(lo * 10), Math.round(hi * 10)) / 10;
}

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Black geometry would look the same as the background. */
const COLORS = COLOR_NAMES.filter((name) => name !== 'black');

function sampleParam(rng: Rng, spec: ParamSpec): unknown {
  if (spec.type === 'color') return pick(rng, COLORS);
  if (spec.sample) {
    const ranges = (typeof spec.sample[0] === 'number' ? [spec.sample, spec.sample, spec.sample] : spec.sample) as [number, number][];
    return spec.type === 'vec3' ? ranges.map((r) => sampleNumber(rng, r)) : sampleNumber(rng, ranges[0], spec.integer);
  }
  if (spec.type === 'vec3' && spec.nonZero) return [...pick(rng, AXES)];
  throw new Error('This parameter has no sampling rule in the schema');
}

/** Each parameter is written out most of the time and left at its default otherwise. */
function sampleParams(rng: Rng, spec: NodeSpec): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const [name, p] of Object.entries(spec.params)) {
    if (!p.inert && !p.noSample && (p.type === 'color' || rng() < 0.85)) params[name] = sampleParam(rng, p);
  }
  return params;
}

/**
 * Node types the generator uses. `refine` is left out: datasets are rendered at
 * full budget, where it changes nothing in the image.
 */
export const GENERATED_TYPES = Object.entries(NODE_SPECS)
  .filter(([type, spec]) => !spec.inert && type !== 'refine' && spec.category !== 'scene' && spec.category !== 'scene-item')
  .map(([type]) => type);

const ofCategory = (category: string) => GENERATED_TYPES.filter((t) => NODE_SPECS[t].category === category);
const PRIMITIVES = ofCategory('primitive');
const WRAPPERS = ofCategory('transform');
const COMBINERS = ofCategory('csg');

function geometry(rng: Rng, depth: number, nodes: number, colored: boolean): ASTNode {
  const leaf = depth <= 1 || nodes <= 1;
  const roll = rng();
  if (!colored && !leaf && (nodes === 2 || depth === 2 || roll < 0.2)) {
    return makeNode('material', sampleParams(rng, NODE_SPECS.material), [geometry(rng, depth - 1, nodes - 1, true)]);
  }
  if (leaf || roll < 0.35) {
    const type = pick(rng, PRIMITIVES);
    return makeNode(type, sampleParams(rng, NODE_SPECS[type]));
  }
  if (nodes >= 3 && roll > 0.6) {
    const type = pick(rng, COMBINERS);
    const count = int(rng, 2, Math.min(3, nodes - 1));
    let left = nodes - 1;
    const children = Array.from({ length: count }, (_, i) => {
      const share = i === count - 1 ? left : int(rng, 1, left - (count - 1 - i));
      const child = geometry(rng, depth - 1, share, colored);
      left -= share;
      return child;
    });
    return makeNode(type, sampleParams(rng, NODE_SPECS[type]), children);
  }
  const type = pick(rng, WRAPPERS);
  return makeNode(type, sampleParams(rng, NODE_SPECS[type]), [geometry(rng, depth - 1, nodes - 1, colored)]);
}

/** Draws one valid program. It may show nothing; see `isInformative`. */
export function randomProgram(rng: Rng, options: GenerateOptions = {}): ASTNode {
  const { maxDepth, maxNodes } = { ...GENERATE_DEFAULTS, ...options };
  const root = geometry(rng, maxDepth, int(rng, 1, maxNodes), false);
  if (rng() < 0.5) return root;
  return makeNode('scene', {}, [makeNode('camera', sampleParams(rng, NODE_SPECS.camera)), root]);
}

/** False for images that say nothing about the program: almost empty, one flat color, or seen from inside a solid. */
export function isInformative(ast: ASTNode, frame: Frame, pixels: Uint8Array): boolean {
  const { field, camera } = interpret(ast);
  if (!field || field.dist(camera.position) < 0.1) return false;
  let covered = 0;
  for (const m of frame.material) if (m >= 0) covered++;
  return covered >= pixels.length * 0.03 && new Set(pixels).size >= 2;
}
