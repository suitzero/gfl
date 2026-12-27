/**
 * GFL-Spatial: a fixed, versioned benchmark of scene edits graded by the judge.
 *
 * A version is a list of tiers, each a generator setting and a seed. The
 * public split is written to the repository as JSON, so later changes to the
 * generator cannot change it. The held-out split is made the same way from a
 * secret number that stays out of the repository; only its SHA-256 is
 * published, so anyone can later check that held-out scores came from the
 * tasks that were committed to.
 */
import { createHash } from 'node:crypto';
import { generateSuite, HARD, type GeneratedTask, type GenerateTaskOptions, type Op } from '../judge/generate';
import type { SceneSpec } from '../eval/scenes';
import type { Spec } from '../judge/spec';

export const BENCH_VERSION = 'spatial-v1';

export interface Tier {
  id: string;
  name: string;
  /** What the tier tests, in a line. */
  about: string;
  n: number;
  gen: GenerateTaskOptions;
}

export const TIERS: Tier[] = [
  {
    id: 't1', name: 'One edit, in words', n: 15,
    about: 'Put an object on a box, slide it across the picture, resize a floating ball to a share of the picture, or bring a hidden object into view.',
    gen: { edits: 1, ops: ['on', 'nudge', 'fill', 'unhide'] },
  },
  {
    id: 't2', name: 'Three edits, turned boxes, in words', n: 15,
    about: 'Four to six objects, some boxes turned. Three edits at once, led by a turn, a stack, a swap or hiding one object behind a box.',
    gen: { ...HARD, lead: ['turn', 'face', 'stack', 'swap', 'hide'] as Op[] },
  },
  {
    id: 't3', name: 'Match a picture', n: 15,
    about: 'One or two objects moved along the floor. The only statement of the goal is the target picture.',
    gen: { edits: 1, ops: ['match'] },
  },
  {
    id: 't4', name: 'Restage a picture, turned boxes', n: 15,
    about: 'Two or three objects moved and turned. The only statement of the goal is the target picture.',
    gen: { ...HARD, lead: ['restage'] as Op[] },
  },
];

export type Split = 'public' | 'heldout';

export interface BenchTask {
  /** p-t1-01 for public tasks, h-t1-01 for held-out ones. The generator's seed is not in the id. */
  id: string;
  tier: string;
  ops: Op[];
  kind: 'edit' | 'match';
  instruction: string;
  scene: SceneSpec;
  /** The generator's reference answer. One right answer among many: grading uses the spec, not this. */
  solved: SceneSpec;
  spec: Spec;
}

export interface BenchFile {
  bench: string;
  split: Split;
  tiers: { id: string; name: string; about: string; n: number }[];
  tasks: BenchTask[];
}

/** Seeds for a tier: fixed for the public split, derived from the secret for the held-out one. */
export function tierSeed(split: Split, tierIndex: number, secret?: number): number {
  if (split === 'public') return 1000 + tierIndex;
  if (secret === undefined) throw new Error('The held-out split needs its secret');
  const h = createHash('sha256').update(`${BENCH_VERSION}:${secret}:${tierIndex}`).digest();
  return 100000 + (h.readUInt32BE(0) % 1_000_000_000);
}

export function buildSplit(split: Split, secret?: number): BenchFile {
  const tasks: BenchTask[] = [];
  TIERS.forEach((tier, k) => {
    const suite = generateSuite(tierSeed(split, k, secret), tier.n, tier.gen);
    suite.tasks.forEach((t: GeneratedTask, i) => {
      const id = `${split === 'public' ? 'p' : 'h'}-${tier.id}-${String(i + 1).padStart(2, '0')}`;
      const rename = (s: SceneSpec): SceneSpec => ({ ...s, id });
      tasks.push({ id, tier: tier.id, ops: t.ops, kind: t.kind, instruction: t.instruction, scene: rename(t.scene), solved: rename(t.solved), spec: t.spec });
    });
  });
  return { bench: BENCH_VERSION, split, tiers: TIERS.map(({ id, name, about, n }) => ({ id, name, about, n })), tasks };
}

/** The text a split is committed to: its tasks as JSON with sorted keys. */
export function canonicalJson(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort((v as Record<string, unknown>)[k])]));
    return v;
  };
  return JSON.stringify(sort(value));
}

export const commitment = (file: BenchFile) => createHash('sha256').update(canonicalJson(file.tasks)).digest('hex');

export const tierName = (id: string) => TIERS.find((t) => t.id === id)?.name ?? id;
