/**
 * Day 27: depth measurements of many games on StreetVM's workers.
 *
 * Remeasuring every design after a change to the measure took minutes one game at a time, and one
 * big game took minutes on its own. Each game is split into grains: `i.1` explores game i and
 * measures it with the first split of the skill ladder, and `i.k` for k = 2..seeds explores it again
 * and runs only split k. Grains read nothing, so StreetVM's graph option runs them on whichever worker
 * is free, redoes the grains of a worker that dies, and hedges stragglers on idle workers. Grains
 * call StreetVM's `beat` while they run (day 28), so a worker silent for five seconds is dead.
 */
import { Supervisor, localPort, serveWorker, type GrainKernel, type SupervisorStats, type WorkerPort } from '@suitzero/anytime-vm';
import { DEPTH_LIMIT, depthGFL, depthSettings, skillBitsGFL, type Depth } from './depth';
import type { Provided } from './lang';
import { learnSettings } from './learn';
import { heart } from './beat';

export interface BatchSpec {
  games: { name: string; source: string; provided?: Provided }[];
  seeds: number;
  learn: boolean;
  ruleDepth: number;
}

/** A grain's result: the whole measurement (split 1) or one more split's bits, as JSON text. */
export const depthKernel: GrainKernel<BatchSpec, string> = {
  load(spec) {
    depthSettings.learn = spec.learn;
    depthSettings.seeds = 1;
    learnSettings.ruleDepth = spec.ruleDepth;
    return (path, _input, beat) => {
      heart.beat = beat;
      const [i, k] = path.split('.').map(Number);
      const { source, provided = {} } = spec.games[i];
      try {
        return JSON.stringify(k === 1 ? depthGFL(source, DEPTH_LIMIT, provided) : { bits: skillBitsGFL(source, k, DEPTH_LIMIT, provided) });
      } catch (e) {
        return JSON.stringify({ failed: (e as Error).message });
      }
    };
  },
};

export type DepthPort = WorkerPort<BatchSpec, string>;

export function serveDepthWorker(post: Parameters<typeof serveWorker<BatchSpec, string>>[1], listen: Parameters<typeof serveWorker<BatchSpec, string>>[2]): () => void {
  return serveWorker(depthKernel, post, listen);
}

/** A worker in this thread, for tests. */
export const localDepthPort = (): DepthPort => localPort(depthKernel);

export interface BatchResult { name: string; depth?: Depth; failed?: string }

/** Measures every game, `workers` at a time. Results come back in the order of `games`. */
export async function depthBatch(spec: BatchSpec, workers: number, spawn: (id: number) => DepthPort, deadAfterMs = 5000): Promise<{ rows: BatchResult[]; stats: SupervisorStats }> {
  const seeds = spec.learn ? Math.max(1, spec.seeds) : 1;
  // the first split of every game first, so the long whole measurements start early
  const paths: string[] = [];
  for (let k = 1; k <= seeds; k++) for (let i = 0; i < spec.games.length; i++) paths.push(`${i}.${k}`);
  const sup = new Supervisor<BatchSpec, string>({
    spec, workers, spawn,
    graph: { paths, reads: () => [] },
    // grains run for many seconds but beat while they run (exploring, and at every tree node)
    deadAfterMs, startupMs: 60_000, heartbeatMs: Math.max(50, deadAfterMs / 8), tickMs: 20,
  });
  const stats = await sup.run();
  if (!stats.ok) throw new Error('every depth worker died');
  const got = sup.accepted();
  const rows = spec.games.map(({ name }, i): BatchResult => {
    const first = JSON.parse(got.get(`${i}.1`)!) as Depth & { failed?: string };
    if (first.failed) return { name, failed: first.failed };
    if (seeds > 1 && first.skill) {
      first.skillSeeds = [first.skill.bits];
      for (let k = 2; k <= seeds; k++) first.skillSeeds.push((JSON.parse(got.get(`${i}.${k}`)!) as { bits: number }).bits);
    }
    return { name, depth: first };
  });
  return { rows, stats };
}
