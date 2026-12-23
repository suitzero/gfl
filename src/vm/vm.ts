/**
 * The anytime VM's supervisor: names work by grain address, places it on
 * workers, and keeps the picture alive when workers die, stall or lie.
 *
 * - Work: every grain path up to the last level (src/vm/address.ts). A grain
 *   becomes ready when its parent is done, and the coarsest ready level goes
 *   first, so the picture sharpens level by level without a global barrier.
 * - Placement: a grain's owner is the rendezvous hash of its first digits
 *   over the live workers. Owners take their own grains first; idle workers
 *   steal the rest, so placement is a preference, never a wait.
 * - Failure detection: workers send heartbeats. A worker silent for
 *   `deadAfterMs` is declared dead, fenced (terminated, and anything it
 *   sends later is ignored) and its grains go back to the front of the queue.
 *   Like an OTP one_for_one supervisor, a replacement is started, up to
 *   `maxRestarts` times.
 * - Health check: every result is spot checked. The supervisor renders
 *   `spotChecks` random pixels of the tile itself and compares them exactly;
 *   the renderer is deterministic, so any difference means the worker is
 *   wrong. A wrong worker is treated as crashed ("let it crash"), and every
 *   grain it delivered before is redone, since it may have lied then too.
 * - Stragglers: a grain that has run for `hedgeFactor` times the usual
 *   turnaround is sent to an idle worker as well; the first answer wins.
 *
 * Because every level is a complete picture, losing a worker never blanks
 * the screen: its squares keep the previous level until someone redoes them.
 */
import { allPaths, levelCount, placementKey, rendezvous, tileRect, type Path } from './address';
import { SceneCache, literalLevels, renderPixel, type FromWorker, type ToWorker } from './grain';

/** A worker as the supervisor sees it: a message channel it can cut. */
export interface WorkerPort {
  post(msg: ToWorker): void;
  onMessage(handler: (msg: FromWorker) => void): void;
  /** Stops the worker. Used to fence a worker declared dead. */
  terminate(): void;
}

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
  spotChecks?: number;
  hedge?: boolean;
  hedgeFactor?: number;
  hedgeMinMs?: number;
  tickMs?: number;
  now?: () => number;
  random?: () => number;
}

export type DeathReason = 'silent' | 'failed-check' | 'error' | 'startup';

export type VMEvent =
  | { kind: 'spawn'; worker: number; at: number }
  | { kind: 'ready'; worker: number; at: number; ms: number }
  | { kind: 'grain'; path: Path; pixels: Uint8ClampedArray; worker: number; ms: number; at: number; local: boolean }
  | { kind: 'level'; level: number; at: number }
  | { kind: 'rejected'; worker: number; path: Path; at: number }
  | { kind: 'dead'; worker: number; reason: DeathReason; reissued: number; redone: number; at: number }
  | { kind: 'hedge'; path: Path; from: number; to: number; at: number }
  | { kind: 'done'; stats: VMStats; at: number }
  | { kind: 'stalled'; at: number };

export interface VMStats {
  ok: boolean;
  grains: number;
  levels: number;
  /** Milliseconds from start until each level was complete. */
  levelAt: number[];
  doneAt: number;
  /** Grain messages sent, duplicates and retries included. */
  attempts: number;
  /** Results that arrived after another copy had already finished. */
  wasted: number;
  /** Grains finished on the worker that owns them by placement. */
  local: number;
  rejected: number;
  deaths: { worker: number; reason: DeathReason; at: number; reissued: number; redone: number }[];
  restarts: number;
  hedges: number;
  spotChecks: number;
  /** Grains finished per worker id. */
  perWorker: Record<number, number>;
}

interface WorkerState {
  id: number;
  port: WorkerPort;
  state: 'starting' | 'ready' | 'dead';
  spawnedAt: number;
  lastSeen: number;
  inflight: Set<number>;
}

interface GrainState {
  path: Path;
  state: 'blocked' | 'ready' | 'running' | 'done';
  running: Set<number>;
  /** Worker whose result was accepted. */
  by?: number;
}

export class AnytimeVM {
  readonly tile: number;
  readonly levels: number;
  private readonly o: Required<Omit<VMOptions, 'time'>> & { time: number };
  private readonly checker: SceneCache;
  private readonly workers = new Map<number, WorkerState>();
  private readonly grains = new Map<Path, GrainState>();
  private readonly ready: Path[][] = [];
  private readonly levelLeft: number[] = [];
  private readonly attempts = new Map<number, { path: Path; worker: number; start: number }>();
  private readonly turnaround: number[] = [];
  private readonly listeners: ((event: VMEvent) => void)[] = [];
  private nextWorker = 0;
  private nextAttempt = 0;
  private doneCount = 0;
  private startedAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private finished = false;
  private resolveRun: ((stats: VMStats) => void) | null = null;
  readonly stats: VMStats;

  constructor(options: VMOptions) {
    this.o = {
      time: 0, tile: 16, firstLevel: 0, window: 2, placementDigits: 2, heartbeatMs: 50, deadAfterMs: 400, startupMs: 10_000,
      restart: true, restartDelayMs: 50, maxRestarts: 8, spotChecks: 2, hedge: true, hedgeFactor: 4, hedgeMinMs: 60,
      tickMs: 20, now: () => performance.now(), random: Math.random,
      ...options,
    } as AnytimeVM['o'];
    this.tile = this.o.tile;
    this.levels = levelCount(this.o.finalSize, this.tile);
    this.checker = new SceneCache(this.o.source, this.o.time);
    for (const path of allPaths(this.levels - 1)) {
      if (path.length < this.o.firstLevel) continue;
      this.grains.set(path, { path, state: 'blocked', running: new Set() });
      this.levelLeft[path.length] = (this.levelLeft[path.length] ?? 0) + 1;
    }
    for (let l = 0; l < this.levels; l++) this.ready.push([]);
    this.stats = {
      ok: false, grains: this.grains.size, levels: this.levels, levelAt: [], doneAt: NaN, attempts: 0, wasted: 0,
      local: 0, rejected: 0, deaths: [], restarts: 0, hedges: 0, spotChecks: 0, perWorker: {},
    };
  }

  on(listener: (event: VMEvent) => void): void {
    this.listeners.push(listener);
  }

  /** Milliseconds since `run` started. */
  elapsed(): number {
    return this.o.now() - this.startedAt;
  }

  run(): Promise<VMStats> {
    this.startedAt = this.o.now();
    for (let i = 0; i < this.o.workers; i++) this.spawnWorker();
    for (const grain of this.grains.values()) if (grain.path.length === this.o.firstLevel) this.makeReady(grain.path);
    this.timer = setInterval(() => this.tick(), this.o.tickMs);
    return new Promise((resolve) => (this.resolveRun = resolve));
  }

  /** Stops everything without finishing. */
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const w of this.workers.values()) if (w.state !== 'dead') w.port.terminate();
    this.finished = true;
  }

  /** Ids of workers that are not dead. */
  liveWorkers(): number[] {
    return [...this.workers.values()].filter((w) => w.state !== 'dead').map((w) => w.id);
  }

  /** Every worker ever started, for display. */
  workerStates(): { id: number; state: 'starting' | 'ready' | 'dead'; inflight: number; done: number }[] {
    return [...this.workers.values()].map((w) => ({
      id: w.id, state: w.state, inflight: w.inflight.size, done: this.stats.perWorker[w.id] ?? 0,
    }));
  }

  /** Grains that worker is running now. */
  inflight(worker: number): number {
    return this.workers.get(worker)?.inflight.size ?? 0;
  }

  /**
   * Crash a worker the way a machine crashes: the process stops and nobody
   * tells the supervisor. It finds out only from the missing heartbeats.
   */
  crash(worker: number): void {
    this.workers.get(worker)?.port.terminate();
  }

  /** Fault injection for experiments and the demo page. */
  setFault(worker: number, mode: 'none' | 'lie' | 'slow', amount: number): void {
    this.workers.get(worker)?.port.post({ type: 'fault', mode, amount });
  }

  // -------------------------------------------------------------------------

  private emit(event: VMEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  private spawnWorker(): void {
    const id = this.nextWorker++;
    const port = this.o.spawn(id);
    const now = this.o.now();
    this.workers.set(id, { id, port, state: 'starting', spawnedAt: now, lastSeen: now, inflight: new Set() });
    port.onMessage((msg) => this.onMessage(id, msg));
    port.post({ type: 'program', source: this.o.source, time: this.o.time, tile: this.tile, levels: this.levels, heartbeatMs: this.o.heartbeatMs });
    this.emit({ kind: 'spawn', worker: id, at: this.elapsed() });
  }

  private makeReady(path: Path): void {
    const grain = this.grains.get(path)!;
    grain.state = 'ready';
    this.ready[path.length].push(path);
  }

  private onMessage(id: number, msg: FromWorker): void {
    const worker = this.workers.get(id);
    if (!worker || worker.state === 'dead' || this.finished) return; // fenced
    worker.lastSeen = this.o.now();
    if (msg.type === 'ready') {
      worker.state = 'ready';
      this.emit({ kind: 'ready', worker: id, at: this.elapsed(), ms: msg.ms });
      this.dispatch();
    } else if (msg.type === 'done') {
      this.onDone(worker, msg);
    } else if (msg.type === 'error') {
      this.declareDead(worker, 'error');
    }
  }

  private onDone(worker: WorkerState, msg: Extract<FromWorker, { type: 'done' }>): void {
    const attempt = this.attempts.get(msg.id);
    this.attempts.delete(msg.id);
    worker.inflight.delete(msg.id);
    if (!attempt) return;
    const grain = this.grains.get(attempt.path)!;
    grain.running.delete(msg.id);
    if (grain.state === 'done') {
      this.stats.wasted++;
      this.dispatch();
      return;
    }
    if (!this.spotCheck(attempt.path, msg.pixels)) {
      this.stats.rejected++;
      this.emit({ kind: 'rejected', worker: worker.id, path: attempt.path, at: this.elapsed() });
      if (grain.running.size === 0) this.requeue(grain);
      this.declareDead(worker, 'failed-check');
      return;
    }
    const now = this.o.now();
    this.turnaround.push(now - attempt.start);
    if (this.turnaround.length > 64) this.turnaround.shift();
    const local = this.owner(attempt.path, this.readyIds()) === worker.id;
    if (local) this.stats.local++;
    this.stats.perWorker[worker.id] = (this.stats.perWorker[worker.id] ?? 0) + 1;
    grain.state = 'done';
    grain.by = worker.id;
    this.doneCount++;
    this.emit({ kind: 'grain', path: attempt.path, pixels: msg.pixels, worker: worker.id, ms: msg.ms, at: this.elapsed(), local });
    const level = attempt.path.length;
    if (--this.levelLeft[level] === 0) {
      this.stats.levelAt[level] = this.elapsed();
      this.emit({ kind: 'level', level, at: this.elapsed() });
    }
    if (level < this.levels - 1) {
      for (const d of '0123') if (this.grains.get(attempt.path + d)!.state === 'blocked') this.makeReady(attempt.path + d);
    }
    if (this.doneCount === this.grains.size) this.finish(true);
    else this.dispatch();
  }

  /** The health clause `(agrees :samples k)`: k pixels of the tile, redrawn here, must match exactly. */
  private spotCheck(path: Path, pixels: Uint8ClampedArray): boolean {
    if (pixels.length !== this.tile * this.tile * 4) return false;
    const rect = tileRect(path, this.tile);
    const mine = new Uint8ClampedArray(4);
    for (let k = 0; k < this.o.spotChecks; k++) {
      const i = Math.floor(this.o.random() * this.tile);
      const j = Math.floor(this.o.random() * this.tile);
      renderPixel(this.checker, literalLevels(path, this.levels), rect.resolution, rect.x + i, rect.y + j, mine, 0);
      this.stats.spotChecks++;
      const at = (j * this.tile + i) * 4;
      for (let c = 0; c < 4; c++) if (pixels[at + c] !== mine[c]) return false;
    }
    return true;
  }

  private requeue(grain: GrainState): void {
    grain.state = 'ready';
    this.ready[grain.path.length].unshift(grain.path);
  }

  private readyIds(): number[] {
    return [...this.workers.values()].filter((w) => w.state === 'ready').map((w) => w.id);
  }

  private owner(path: Path, live: number[]): number {
    return rendezvous(placementKey(path, this.o.placementDigits), live);
  }

  private dispatch(): void {
    if (this.finished) return;
    const live = this.readyIds();
    if (live.length === 0) return;
    // First every worker takes grains it owns, then idle workers steal.
    for (const steal of [false, true]) {
      let progress = true;
      while (progress) {
        progress = false;
        for (const id of live) {
          const worker = this.workers.get(id)!;
          if (worker.inflight.size >= this.o.window) continue;
          const path = this.pick(id, live, steal);
          if (path === null) continue;
          this.send(worker, path);
          progress = true;
        }
      }
    }
  }

  /** A grain from the coarsest level that has ready grains. */
  private pick(worker: number, live: number[], steal: boolean): Path | null {
    for (const queue of this.ready) {
      if (queue.length === 0) continue;
      const scan = Math.min(queue.length, 256);
      for (let i = 0; i < scan; i++) {
        if (this.owner(queue[i], live) === worker) return queue.splice(i, 1)[0];
      }
      return steal ? queue.shift()! : null;
    }
    return null;
  }

  private send(worker: WorkerState, path: Path): void {
    const id = this.nextAttempt++;
    const grain = this.grains.get(path)!;
    this.attempts.set(id, { path, worker: worker.id, start: this.o.now() });
    worker.inflight.add(id);
    grain.running.add(id);
    grain.state = 'running';
    this.stats.attempts++;
    worker.port.post({ type: 'grain', id, path });
  }

  private declareDead(worker: WorkerState, reason: DeathReason): void {
    if (worker.state === 'dead') return;
    worker.state = 'dead';
    worker.port.terminate();
    let reissued = 0;
    for (const id of worker.inflight) {
      const attempt = this.attempts.get(id);
      this.attempts.delete(id);
      if (!attempt) continue;
      const grain = this.grains.get(attempt.path)!;
      grain.running.delete(id);
      if (grain.state !== 'done' && grain.running.size === 0) {
        this.requeue(grain);
        reissued++;
      }
    }
    worker.inflight.clear();
    // A worker caught lying may have lied before: redo everything it delivered.
    let redone = 0;
    if (reason === 'failed-check') {
      for (const grain of this.grains.values()) {
        if (grain.state !== 'done' || grain.by !== worker.id) continue;
        grain.by = undefined;
        this.doneCount--;
        this.levelLeft[grain.path.length]++;
        this.requeue(grain);
        redone++;
      }
    }
    const at = this.elapsed();
    this.stats.deaths.push({ worker: worker.id, reason, at, reissued, redone });
    this.emit({ kind: 'dead', worker: worker.id, reason, reissued, redone, at });
    if (this.o.restart && this.stats.restarts < this.o.maxRestarts) {
      this.stats.restarts++;
      setTimeout(() => {
        if (!this.finished) this.spawnWorker();
      }, this.o.restartDelayMs);
    } else if (this.liveWorkers().length === 0) {
      this.emit({ kind: 'stalled', at });
      this.finish(false);
      return;
    }
    this.dispatch();
  }

  private tick(): void {
    if (this.finished) return;
    const now = this.o.now();
    for (const worker of this.workers.values()) {
      if (worker.state === 'starting' && now - worker.spawnedAt > this.o.startupMs) this.declareDead(worker, 'startup');
      else if (worker.state === 'ready' && now - worker.lastSeen > this.o.deadAfterMs) this.declareDead(worker, 'silent');
    }
    if (this.o.hedge && this.turnaround.length >= 8) this.hedge(now);
    this.dispatch();
  }

  private hedge(now: number): void {
    const sorted = [...this.turnaround].sort((a, b) => a - b);
    const limit = Math.max(this.o.hedgeMinMs, this.o.hedgeFactor * sorted[sorted.length >> 1]);
    const idle = [...this.workers.values()].filter((w) => w.state === 'ready' && w.inflight.size === 0);
    if (idle.length === 0) return;
    for (const [, attempt] of this.attempts) {
      if (idle.length === 0) break;
      if (now - attempt.start < limit) continue;
      const grain = this.grains.get(attempt.path)!;
      if (grain.state === 'done' || grain.running.size > 1) continue;
      const to = idle.findIndex((w) => w.id !== attempt.worker);
      if (to < 0) continue;
      const [target] = idle.splice(to, 1);
      this.stats.hedges++;
      this.emit({ kind: 'hedge', path: attempt.path, from: attempt.worker, to: target.id, at: this.elapsed() });
      this.send(target, attempt.path);
    }
  }

  private finish(ok: boolean): void {
    if (this.finished) return;
    this.stats.ok = ok;
    this.stats.doneAt = this.elapsed();
    this.stop();
    this.emit({ kind: 'done', stats: this.stats, at: this.stats.doneAt });
    this.resolveRun?.(this.stats);
  }
}
