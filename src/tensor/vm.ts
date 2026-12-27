/**
 * Tensor fields on the anytime VM's model: grains on workers that may die.
 *
 * A grain is a run of elements of one tensor (`name:start-end`). Because an
 * element is a pure function of the inputs and the tensors before it, a grain
 * can run on any worker, run twice, or be redone after a crash, and the result
 * is the same bits. The supervisor:
 *
 * - releases a tensor's grains once every array it reads is complete
 *   (dataflow, no global barrier between tensors that do not depend on
 *   each other) and sends each finished tensor to every worker;
 * - hands grains to idle workers, `window` at a time;
 * - declares a worker silent for `deadAfterMs` dead, fences it, requeues its
 *   grains and starts a replacement (OTP one_for_one, at most `maxRestarts`),
 *   which first receives the program and every finished tensor;
 * - spot checks `spotChecks` elements of each grain by computing them itself;
 *   a worker that got one wrong is treated as crashed and every grain it
 *   delivered is redone.
 *
 * What it does not do yet: split one element's reduction between workers
 * (a long dot product stays on one worker), place grains by data locality, or
 * talk over a network. Workers are threads.
 */
import { bindInputs, compile, type Compiled, type Values } from './run';

export type ToTensorWorker =
  | { type: 'program'; source: string; dims: Record<string, number>; heartbeatMs: number }
  | { type: 'value'; name: string; data: Float32Array }
  | { type: 'grain'; id: number; tensor: string; start: number; end: number }
  | { type: 'fault'; mode: 'none' | 'lie'; amount: number };

export type FromTensorWorker =
  | { type: 'ready' }
  | { type: 'beat' }
  | { type: 'done'; id: number; data: Float32Array }
  | { type: 'error'; id: number; message: string };

export interface TensorPort {
  post(msg: ToTensorWorker): void;
  onMessage(handler: (msg: FromTensorWorker) => void): void;
  terminate(): void;
}

/** The worker's logic, without threads: same code in a worker thread, the browser and tests. */
export function createTensorExecutor(): (msg: ToTensorWorker) => FromTensorWorker | null {
  let compiled: Compiled | null = null;
  const vals = new Map<string, Float32Array>();
  let fault: { mode: 'none' | 'lie'; amount: number } = { mode: 'none', amount: 0 };
  return (msg) => {
    switch (msg.type) {
      case 'program':
        compiled = compile(msg.source, msg.dims);
        vals.clear();
        return { type: 'ready' };
      case 'value':
        vals.set(msg.name, msg.data);
        return null;
      case 'fault':
        fault = { mode: msg.mode, amount: msg.amount };
        return null;
      case 'grain': {
        try {
          const t = compiled!.tensors.find((x) => x.name === msg.tensor)!;
          const data = new Float32Array(msg.end - msg.start);
          t.fill(msg.start, msg.end, vals, data, msg.start);
          if (fault.mode === 'lie') for (let i = 0; i < data.length; i++) if ((i * 7919 + msg.id) % 100 < fault.amount * 100) data[i] += 1;
          return { type: 'done', id: msg.id, data };
        } catch (e) {
          return { type: 'error', id: msg.id, message: (e as Error).message };
        }
      }
    }
  };
}

/** The worker side over a message channel, with heartbeats between grains. */
export function serveTensorWorker(post: (msg: FromTensorWorker) => void, listen: (handler: (msg: ToTensorWorker) => void) => void): () => void {
  const execute = createTensorExecutor();
  let beat: ReturnType<typeof setInterval> | null = null;
  const queue: ToTensorWorker[] = [];
  let scheduled = false;
  const runNext = () => {
    scheduled = false;
    const msg = queue.shift();
    if (!msg) return;
    const reply = execute(msg);
    if (reply) post(reply);
    if (queue.length && !scheduled) { scheduled = true; setTimeout(runNext, 0); }
  };
  listen((msg) => {
    if (msg.type === 'program' && beat === null) beat = setInterval(() => post({ type: 'beat' }), msg.heartbeatMs);
    if (msg.type === 'grain') {
      queue.push(msg);
      if (!scheduled) { scheduled = true; setTimeout(runNext, 0); }
    } else {
      // program, values and faults go ahead of queued grains only if nothing is queued; keep order otherwise
      if (queue.length) { queue.push(msg); return; }
      const reply = execute(msg);
      if (reply) post(reply);
    }
  });
  return () => { if (beat !== null) clearInterval(beat); beat = null; };
}

/** A worker in this thread with deferred delivery, for tests. */
export function localTensorPort(): TensorPort {
  let toSup: ((m: FromTensorWorker) => void) | null = null;
  let toWorker: ((m: ToTensorWorker) => void) | null = null;
  let dead = false;
  const stop = serveTensorWorker((m) => { if (!dead) setTimeout(() => !dead && toSup?.(m), 0); }, (h) => { toWorker = h; });
  return {
    post: (m) => { if (!dead) setTimeout(() => !dead && toWorker?.(m), 0); },
    onMessage: (h) => { toSup = h; },
    terminate: () => { dead = true; stop(); },
  };
}

export interface TensorVMOptions {
  source: string;
  dims?: Record<string, number>;
  inputs: Values;
  workers: number;
  spawn: (id: number) => TensorPort;
  /** Elements per grain. */
  grain?: number;
  window?: number;
  heartbeatMs?: number;
  deadAfterMs?: number;
  restart?: boolean;
  maxRestarts?: number;
  spotChecks?: number;
  /** Fault injection: stop worker `worker` without telling the supervisor once it has delivered `afterGrains` grains. */
  crash?: { worker: number; afterGrains: number };
  /** Fault injection: worker `worker` returns a share `amount` of wrong elements. */
  lie?: { worker: number; amount: number };
  tickMs?: number;
  timeoutMs?: number;
}

export interface TensorVMStats {
  grains: number;
  delivered: number;
  deaths: { worker: number; reason: 'silent' | 'failed-check' | 'error'; at: number }[];
  redone: number;
  restarts: number;
  ms: number;
  perWorker: Record<number, number>;
}

/** `attempt` names the current dispatch; an answer to an older one is ignored, even from the same worker. */
interface Grain { id: number; tensor: string; start: number; end: number; worker: number | null; attempt: number; done: boolean }

/** Runs a tensor program on workers. Resolves with the outputs, or rejects if it cannot finish. */
export function runTensorVM(o: TensorVMOptions): Promise<{ outputs: Values; stats: TensorVMStats }> {
  const compiled = compile(o.source, o.dims ?? {});
  const vals = bindInputs(compiled, o.inputs);
  const grainSize = o.grain ?? 16;
  const window = o.window ?? 2;
  const heartbeatMs = o.heartbeatMs ?? 50;
  const deadAfterMs = o.deadAfterMs ?? 400;
  const spotChecks = o.spotChecks ?? 2;
  const maxRestarts = o.maxRestarts ?? 8;
  const restart = o.restart ?? true;
  const t0 = Date.now();

  const grains: Grain[] = [];
  const byTensor = new Map<string, Grain[]>();
  for (const t of compiled.tensors) {
    const list: Grain[] = [];
    for (let s = 0; s < t.size; s += grainSize) list.push({ id: grains.length + list.length, tensor: t.name, start: s, end: Math.min(t.size, s + grainSize), worker: null, attempt: 0, done: false });
    grains.push(...list);
    byTensor.set(t.name, list);
  }
  const results = new Map<string, Float32Array>();
  for (const t of compiled.tensors) results.set(t.name, new Float32Array(t.size));
  const complete = new Set<string>(compiled.inputShapes ? Object.keys(compiled.inputShapes) : []);
  const remaining = new Map(compiled.tensors.map((t) => [t.name, byTensor.get(t.name)!.length]));
  const stats: TensorVMStats = { grains: grains.length, delivered: 0, deaths: [], redone: 0, restarts: 0, ms: 0, perWorker: {} };

  interface W { id: number; port: TensorPort; alive: boolean; ready: boolean; lastSeen: number; inFlight: Set<number>; delivered: number[] }
  const workers = new Map<number, W>();
  let nextId = 0;
  let attempts = 0;
  const attemptGrain = new Map<number, Grain>();

  return new Promise((resolve, reject) => {
    let finished = false;
    const finish = (err?: Error) => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      for (const w of workers.values()) w.port.terminate();
      stats.ms = Date.now() - t0;
      if (err) { reject(err); return; }
      const outputs: Values = {};
      for (const name of compiled.outputs) {
        const t = compiled.tensors.find((x) => x.name === name);
        outputs[name] = t ? { shape: t.shape, data: results.get(name)! } : { shape: compiled.inputShapes[name], data: vals.get(name)! };
      }
      resolve({ outputs, stats });
    };

    const tensorReady = (name: string) => compiled.tensors.find((t) => t.name === name)!.reads.every((r) => complete.has(r));

    const spawn = () => {
      const id = nextId++;
      const port = o.spawn(id);
      const w: W = { id, port, alive: true, ready: false, lastSeen: Date.now(), inFlight: new Set(), delivered: [] };
      workers.set(id, w);
      if (o.lie && o.lie.worker === id) port.post({ type: 'fault', mode: 'lie', amount: o.lie.amount });
      port.onMessage((m) => onMessage(w, m));
      port.post({ type: 'program', source: o.source, dims: compiled.dims, heartbeatMs });
      for (const name of compiled.tensors.map((t) => t.name)) if (complete.has(name)) port.post({ type: 'value', name, data: results.get(name)! });
      for (const [name, data] of vals) if (!compiled.tensors.some((t) => t.name === name)) port.post({ type: 'value', name, data });
    };

    const kill = (w: W, reason: 'silent' | 'failed-check' | 'error') => {
      if (!w.alive) return;
      w.alive = false;
      w.port.terminate();
      stats.deaths.push({ worker: w.id, reason, at: Date.now() - t0 });
      for (const att of w.inFlight) { const g = attemptGrain.get(att)!; if (g.attempt === att) { g.worker = null; g.attempt = 0; } }
      w.inFlight.clear();
      if (reason === 'failed-check') {
        // it may have lied before: redo everything it delivered
        const redoTensors = new Set<string>();
        for (const gid of w.delivered) {
          const g = grains[gid];
          if (g.done) { g.done = false; g.worker = null; stats.redone++; remaining.set(g.tensor, remaining.get(g.tensor)! + 1); redoTensors.add(g.tensor); }
        }
        // every tensor computed from a redone one is redone in full, including
        // tensors the liar also worked on, whose other grains read its bad values
        const downstream = new Set<string>();
        let changed = true;
        while (changed) {
          changed = false;
          for (const t of compiled.tensors) {
            if (downstream.has(t.name) || !t.reads.some((r) => redoTensors.has(r) || downstream.has(r))) continue;
            downstream.add(t.name);
            changed = true;
          }
        }
        for (const name of downstream) {
          redoTensors.add(name);
          for (const g of byTensor.get(name)!) if (g.done) { g.done = false; g.worker = null; stats.redone++; remaining.set(name, remaining.get(name)! + 1); }
        }
        for (const name of redoTensors) {
          complete.delete(name);
          // grains of these tensors running elsewhere read bad values: take them back, ignore their answers
          for (const g of byTensor.get(name)!) {
            if (g.done || g.worker === null) continue;
            workers.get(g.worker)?.inFlight.delete(g.attempt);
            g.worker = null;
            g.attempt = 0;
          }
        }
        // the other workers hold stale copies of those tensors; they get fresh ones when the tensor completes again
      }
      if (restart && stats.restarts < maxRestarts) { stats.restarts++; spawn(); }
      else if ([...workers.values()].every((x) => !x.alive)) finish(new Error('every worker died and restarts are used up'));
    };

    const onMessage = (w: W, m: FromTensorWorker) => {
      if (!w.alive || finished) return;
      w.lastSeen = Date.now();
      if (m.type === 'ready') { w.ready = true; return; }
      if (m.type === 'beat') return;
      if (m.type === 'error') { kill(w, 'error'); return; }
      const g = attemptGrain.get(m.id)!;
      if (g.done || g.attempt !== m.id) { w.inFlight.delete(m.id); return; } // late, reassigned or taken back
      // still in flight until it passes the checks, so a failed check requeues it with the rest
      const t = compiled.tensors.find((x) => x.name === g.tensor)!;
      if (m.data.length !== g.end - g.start) { kill(w, 'failed-check'); return; }
      for (let s = 0; s < spotChecks; s++) {
        const flat = g.start + Math.floor(Math.random() * (g.end - g.start));
        const mine = t.at(flat, vals);
        if (!Object.is(mine, m.data[flat - g.start])) { kill(w, 'failed-check'); return; }
      }
      w.inFlight.delete(m.id);
      results.get(g.tensor)!.set(m.data, g.start);
      g.done = true;
      w.delivered.push(g.id);
      stats.delivered++;
      stats.perWorker[w.id] = (stats.perWorker[w.id] ?? 0) + 1;
      const left = remaining.get(g.tensor)! - 1;
      remaining.set(g.tensor, left);
      if (left === 0) {
        complete.add(g.tensor);
        vals.set(g.tensor, results.get(g.tensor)!);
        for (const x of workers.values()) if (x.alive) x.port.post({ type: 'value', name: g.tensor, data: results.get(g.tensor)! });
      }
      if (o.crash && o.crash.worker === w.id && w.delivered.length >= o.crash.afterGrains) {
        // the worker vanishes: it stops answering, and nobody tells the supervisor
        o.crash = undefined;
        w.port.terminate();
      }
      if ([...remaining.values()].every((n) => n === 0)) finish();
      else dispatch();
    };

    const dispatch = () => {
      const ready = grains.filter((g) => !g.done && g.worker === null && tensorReady(g.tensor));
      for (const w of workers.values()) {
        if (!w.alive || !w.ready) continue;
        while (w.inFlight.size < window && ready.length) {
          const g = ready.shift()!;
          g.worker = w.id;
          g.attempt = ++attempts;
          attemptGrain.set(g.attempt, g);
          w.inFlight.add(g.attempt);
          w.port.post({ type: 'grain', id: g.attempt, tensor: g.tensor, start: g.start, end: g.end });
        }
      }
    };

    const timer = setInterval(() => {
      const now = Date.now();
      for (const w of workers.values()) if (w.alive && now - w.lastSeen > deadAfterMs) kill(w, 'silent');
      if (o.timeoutMs && now - t0 > o.timeoutMs) {
        const left = [...remaining].filter(([, n]) => n > 0).map(([name, n]) => `${name} ${n}`).join(', ');
        const alive = [...workers.values()].filter((w) => w.alive).map((w) => `${w.id}${w.ready ? '' : ' (not ready)'} in flight ${w.inFlight.size}`).join('; ');
        finish(new Error(`not done after ${o.timeoutMs} ms; grains left: ${left}; workers: ${alive}; deaths ${stats.deaths.length}`));
      }
      dispatch();
    }, o.tickMs ?? 10);

    for (let i = 0; i < o.workers; i++) spawn();
    if (compiled.tensors.length === 0) finish();
  });
}
