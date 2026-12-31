/**
 * Day 27: depth measurements of many games on StreetVM's workers.
 *
 * Remeasuring every design after a change to the measure took minutes one game at a time, and one
 * big game took minutes on its own. Each game is split into grains: `i.1` explores game i and
 * measures it with the first split of the skill ladder, and `i.k` for k = 2..seeds runs only split k.
 * A game's grains prefer the same worker, which keeps the explored game for them (day 37). Grains read nothing, so StreetVM's graph option runs them on whichever worker
 * is free, redoes the grains of a worker that dies, and hedges stragglers on idle workers. Grains
 * call StreetVM's `beat` while they run (day 28), so a worker silent for five seconds is dead.
 */
import { Supervisor, localPort, serveWorker, type GrainKernel, type SupervisorStats, type WorkerPort } from '@suitzero/anytime-vm';
import { DEPTH_LIMIT, depthOfExplored, depthSettings, exploreGFL, skillOfExplored, splitOrder, type Depth, type Explored, type SplitLadder } from './depth';

/** Explored games a worker keeps for the grains still to come. */
const KEEP_EXPLORED = 2;
import type { Provided } from './lang';
import { learnSettings } from './learn';
import { heart } from './beat';

export interface BatchSpec {
  games: { name: string; source: string; provided?: Provided }[];
  seeds: number;
  /** The split measured in full (default 1); the others give only their ladders. */
  split?: number;
  /** Run the learners of rounds 5 to 8 too (default: yes). */
  oldLearners?: boolean;
  learn: boolean;
  ruleDepth: number;
}

/** A grain's result: the whole measurement (split 1) or one more split's bits, as JSON text. */
export const depthKernel: GrainKernel<BatchSpec, string> = {
  load(spec) {
    depthSettings.learn = spec.learn;
    depthSettings.seeds = 1;
    depthSettings.split = spec.split ?? 1;
    depthSettings.oldLearners = spec.oldLearners ?? true;
    const order = splitOrder(spec.seeds, spec.split ?? 1);
    learnSettings.ruleDepth = spec.ruleDepth;
    const explored = new Map<number, Explored>();
    return (path, _input, beat) => {
      heart.beat = beat;
      const [i, k] = path.split('.').map(Number);
      const { source, provided = {} } = spec.games[i];
      try {
        // Day 37: a game's grains prefer one worker (see place), which explores the game once for all its splits
        let e = explored.get(i);
        if (!e) {
          e = exploreGFL(source, DEPTH_LIMIT, provided);
          explored.set(i, e);
          if (explored.size > KEEP_EXPLORED) explored.delete(explored.keys().next().value!);
        }
        // grain k measures the k-th split of `order`: the first is the one shown in full
        return JSON.stringify(k === 1 ? depthOfExplored(e) : skillOfExplored(e, order[k - 1]));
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
export async function depthBatch(spec: BatchSpec, workers: number, spawn: (id: number) => DepthPort, deadAfterMs = 5000, progress?: (line: string) => void): Promise<{ rows: BatchResult[]; stats: SupervisorStats }> {
  const seeds = spec.learn ? Math.max(1, spec.seeds) : 1;
  // the first split of every game first, so the long whole measurements start early
  // a game's splits together, so the worker that explored it measures them all (day 37)
  const paths: string[] = [];
  for (let i = 0; i < spec.games.length; i++) for (let k = 1; k <= seeds; k++) paths.push(`${i}.${k}`);
  const sup = new Supervisor<BatchSpec, string>({
    spec, workers, spawn,
    graph: { paths, reads: () => [], place: (path) => path.split('.')[0] },
    // grains run for many seconds but beat while they run (exploring, and at every tree node)
    deadAfterMs, startupMs: 60_000, heartbeatMs: Math.max(50, deadAfterMs / 8), tickMs: 20,
    // A quiet worker is only suspected and its grains run elsewhere too; it is replaced after a minute of
    // silence. A garbage collection on a big game outlasted deadAfterMs, and a killed worker loses the
    // explored game its other splits need (day 44).
    fenceAfterMs: Math.max(deadAfterMs, 60_000),
  });
  // Day 45: a line per finished grain, so a long measurement shows it is moving (four designers asked)
  if (progress) {
    const t0 = Date.now();
    let done = 0;
    sup.on((e) => {
      if (e.kind !== 'grain') return;
      done++;
      const [i, k] = e.path.split('.').map(Number);
      let bits = '';
      try { const r = JSON.parse(e.result) as { bits?: number; skill?: { bits: number }; failed?: string }; const b = r.bits ?? r.skill?.bits; bits = r.failed ? ' (failed)' : b !== undefined ? `: ${b.toFixed(2)} bits` : ''; } catch { /* not JSON */ }
      progress(`${done} of ${paths.length} done after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${spec.games.length > 1 ? `${spec.games[i].name} ` : ''}split ${k}${bits}`);
    });
  }
  const stats = await sup.run();
  if (!stats.ok) throw new Error('every depth worker died');
  const got = sup.accepted();
  const rows = spec.games.map(({ name }, i): BatchResult => {
    const missing = paths.filter((p) => p.split('.')[0] === String(i) && !got.has(p));
    if (missing.length) return { name, failed: `no result for ${missing.join(' ')} (a supervisor fault: please report)` };
    const first = JSON.parse(got.get(`${i}.1`)!) as Depth & { failed?: string };
    if (first.failed) return { name, failed: first.failed };
    if (seeds > 1 && first.skill) {
      const order = splitOrder(seeds, spec.split ?? 1);
      const splits: SplitLadder[] = new Array(seeds);
      order.forEach((seed, k) => { splits[seed - 1] = k === 0 ? { bits: first.skill!.bits, steps: first.skill!.steps } : (JSON.parse(got.get(`${i}.${k + 1}`)!) as SplitLadder); });
      first.skillSplits = splits;
      first.skillSeeds = splits.map((x) => x.bits);
    }
    return { name, depth: first };
  });
  return { rows, stats };
}
