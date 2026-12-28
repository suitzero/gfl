/**
 * The anytime VM for GFL pictures, on StreetVM's distributed runtime.
 *
 * StreetVM (`@suitzero/anytime-vm`, src/runtime/distributed) owns the
 * supervisor: grain order (coarsest ready level first), rendezvous placement
 * with stealing, heartbeat failure detection with fencing and one_for_one
 * restart, redo of a caught liar's earlier grains, and hedging of
 * stragglers. It never looks inside a grain.
 *
 * This file supplies the GFL side: the program (a GFL source at a final
 * picture size), the grain kernel (render a tile) and the health clause
 * (redraw k random pixels and compare exactly). The VM's events carry each
 * tile's pixels as `result`.
 *
 * Because every level is a complete picture, losing a worker never blanks
 * the screen: its squares keep the previous level until someone redoes them.
 */
import { Supervisor, type SupervisorEvent, type SupervisorStats, type WorkerPort as StreetWorkerPort } from '@suitzero/anytime-vm';
import { levelCount } from './address';
import { spotCheck, type GrainSpec } from './grain';

/** A worker as the supervisor sees it: a message channel it can cut. */
export type WorkerPort = StreetWorkerPort<GrainSpec, Uint8ClampedArray>;

export interface VMOptions {
  source: string;
  time?: number;
  /** Picture size of the last level. Must be `tile` times a power of two. */
  finalSize: number;
  /** Grain width and height in pixels. */
  tile?: number;
  workers: number;
  /** Skip the levels before this one (no anytime). Used to measure what the coarse levels cost. */
  firstLevel?: number;
  spawn: (id: number) => WorkerPort;
  /** Pixels of each grain the supervisor redraws to check it. */
  spotChecks?: number;
  /** Grains sent to one worker before it answers. */
  window?: number;
  /** Path digits that decide placement (4^digits placement keys). */
  placementDigits?: number;
  heartbeatMs?: number;
  deadAfterMs?: number;
  startupMs?: number;
  restart?: boolean;
  restartDelayMs?: number;
  maxRestarts?: number;
  hedge?: boolean;
  hedgeFactor?: number;
  hedgeMinMs?: number;
  tickMs?: number;
  now?: () => number;
  random?: () => number;
}

export type { DeathReason } from '@suitzero/anytime-vm';
export type VMEvent = SupervisorEvent<Uint8ClampedArray>;
export type VMStats = SupervisorStats & {
  /** Pixels redrawn by spot checks. */
  spotChecks: number;
};

export class AnytimeVM extends Supervisor<GrainSpec, Uint8ClampedArray> {
  readonly tile: number;
  declare readonly stats: VMStats;

  constructor(options: VMOptions) {
    const { source, time = 0, finalSize, tile = 16, spotChecks = 2, ...rest } = options;
    const spec: GrainSpec = { source, time, tile, levels: levelCount(finalSize, tile) };
    const counter = { pixels: 0 };
    super({ ...rest, spec, levels: spec.levels, check: spotCheck(spec, spotChecks, () => counter.pixels++) });
    this.tile = tile;
    // The spot-check count lives on the stats object the runtime reports.
    Object.defineProperty(this.stats, 'spotChecks', { get: () => counter.pixels, enumerable: true });
  }

  run(): Promise<VMStats> {
    return super.run() as Promise<VMStats>;
  }
}
