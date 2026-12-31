/**
 * Tensor programs on StreetVM's distributed runtime, as a dataflow graph.
 *
 * A grain is a run of elements of one tensor (`name:start-end`). It reads
 * every grain of the tensors its tensor reads, so it is a pure function of
 * its name and those inputs: it can run on any worker, run twice, or be redone
 * after a crash, and give the same bits.
 *
 * StreetVM (`@suitzero/anytime-vm`, option `graph`) owns the supervisor: a
 * grain is sent once its inputs are done, and its worker gets those inputs
 * first (once per worker); silent workers are declared dead, fenced and
 * replaced (one_for_one); every result goes through the health clause, and a
 * worker that fails it is treated as crashed, with every grain it delivered
 * and everything computed from them redone. This file supplies the GFL side:
 * the program (source, sizes, input arrays, grain size), the kernel (fill a
 * run of elements) and the health clause (recompute `spotChecks` elements
 * from the trusted inputs and compare bits).
 *
 * A sum longer than 1024 terms is split into blocks before the program gets
 * here (split.ts), so its blocks are grains of their own. What it does not do
 * yet: talk over a network. Workers are threads.
 */
import {
  Supervisor, localPort, serveWorker, type FromWorker, type GrainGraph, type GrainKernel, type SupervisorStats, type ToWorker, type WorkerPort,
} from '@suitzero/anytime-vm';
import { bindInputs, compile, type Compiled, type Values } from './run';

/** The program every worker gets: code, input arrays and grain size, so workers name grains the same way. */
export interface TensorSpec {
  source: string;
  dims: Record<string, number>;
  inputs: Record<string, Float32Array>;
  /** Elements per grain. */
  grain: number;
}

export type TensorPort = WorkerPort<TensorSpec, Float32Array>;
export type ToTensorWorker = ToWorker<TensorSpec, Float32Array>;
export type FromTensorWorker = FromWorker<Float32Array>;

const parse = (path: string) => {
  const colon = path.lastIndexOf(':');
  const [start, end] = path.slice(colon + 1).split('-').map(Number);
  return { tensor: path.slice(0, colon), start, end };
};

interface TensorGraph extends GrainGraph {
  /** Grains of each computed tensor, in element order. */
  of: Map<string, string[]>;
}

/** The grains of every computed tensor, `grain` elements each, and what each reads. */
function tensorGraph(c: Compiled, grain: number): TensorGraph {
  const of = new Map<string, string[]>();
  for (const t of c.tensors) {
    const list: string[] = [];
    for (let s = 0; s < t.size; s += grain) list.push(`${t.name}:${s}-${Math.min(t.size, s + grain)}`);
    of.set(t.name, list);
  }
  const reads = new Map(c.tensors.map((t) => [t.name, t.reads.flatMap((r) => of.get(r) ?? [])]));
  return { paths: [...of.values()].flat(), reads: (p) => reads.get(parse(p).tensor)!, of };
}

/**
 * The arrays a grain's tensor reads: program inputs as given, computed
 * tensors assembled from the grains that hold them. An array is rebuilt only
 * when one of its parts is a different object (a redone grain), so all the
 * grains of a tensor share one copy.
 */
function assembler(c: Compiled, graph: TensorGraph, inputs: Map<string, Float32Array>) {
  const cache = new Map<string, { parts: Float32Array[]; data: Float32Array }>();
  const size = new Map(c.tensors.map((t) => [t.name, t.size]));
  return (reads: readonly string[], input: (dep: string) => Float32Array): Map<string, Float32Array> => {
    const vals = new Map(inputs);
    for (const name of reads) {
      const paths = graph.of.get(name);
      if (!paths) continue;
      const parts = paths.map(input);
      let hit = cache.get(name);
      if (!hit || hit.parts.some((p, i) => p !== parts[i])) {
        const data = new Float32Array(size.get(name)!);
        paths.forEach((p, i) => data.set(parts[i], parse(p).start));
        hit = { parts, data };
        cache.set(name, hit);
      }
      vals.set(name, hit.data);
    }
    return vals;
  };
}

/** One loaded program: its tensors, grains, and arrays assembled from inputs. */
function load(spec: TensorSpec) {
  const c = compile(spec.source, spec.dims);
  const graph = tensorGraph(c, spec.grain);
  const tensor = new Map(c.tensors.map((t) => [t.name, t]));
  const assemble = assembler(c, graph, new Map(Object.entries(spec.inputs)));
  return { c, graph, tensor, assemble };
}

/** How workers compute tensor grains. */
export const tensorKernel: GrainKernel<TensorSpec, Float32Array> = {
  load(spec) {
    const { tensor, assemble } = load(spec);
    return (path, input) => {
      const { tensor: name, start, end } = parse(path);
      const t = tensor.get(name)!;
      const data = new Float32Array(end - start);
      t.fill(start, end, assemble(t.reads, input!), data, start);
      return data;
    };
  },
  corrupt: (result, share, random) => result.map((x) => (random() < share ? x + 1 : x)),
  transfer: (result) => [result.buffer as ArrayBuffer],
};

/** The worker side over a message channel (a worker thread, or `localTensorPort`). */
export function serveTensorWorker(
  post: (msg: FromTensorWorker, transfer?: ArrayBuffer[]) => void,
  listen: (handler: (msg: ToTensorWorker) => void) => void,
): () => void {
  return serveWorker(tensorKernel, post, listen);
}

/** A worker in this thread with deferred delivery, for tests. */
export function localTensorPort(): TensorPort {
  return localPort(tensorKernel);
}

export interface TensorVMOptions {
  source: string;
  dims?: Record<string, number>;
  inputs: Values;
  workers: number;
  spawn: (id: number) => TensorPort;
  /** Elements per grain. */
  grain?: number;
  /** Send each worker its own copy of the inputs, as a worker on another machine would get them (default: shared memory). */
  copyInputs?: boolean;
  window?: number;
  heartbeatMs?: number;
  deadAfterMs?: number;
  restart?: boolean;
  maxRestarts?: number;
  /** Elements of each grain the supervisor recomputes to check it. */
  spotChecks?: number;
  /** Fault injection: stop worker `worker` without telling the supervisor once it has delivered `afterGrains` grains. */
  /** Kill `worker` (any worker if left out) once it has answered `afterGrains` grains and still holds work. */
  crash?: { worker?: number; afterGrains: number };
  /** Fault injection: worker `worker` returns a share `amount` of wrong elements. */
  lie?: { worker: number; amount: number };
  tickMs?: number;
  timeoutMs?: number;
}

export type TensorVMStats = SupervisorStats & {
  /** Milliseconds from start to finish. */
  ms: number;
  /** Grains computed again: a caught liar's, and everything computed from them. */
  redone: number;
  /** Grains the crashed worker held when it was killed (`crash`), or undefined if it never was. */
  killedHolding?: number;
};

const shared = (a: Float32Array): Float32Array => {
  if (typeof SharedArrayBuffer === 'undefined') return a;
  const s = new Float32Array(new SharedArrayBuffer(a.byteLength));
  s.set(a);
  return s;
};

/** Runs a tensor program on workers. Resolves with the outputs, or rejects if it cannot finish. */
export async function runTensorVM(o: TensorVMOptions): Promise<{ outputs: Values; stats: TensorVMStats }> {
  const dims = compile(o.source, o.dims ?? {}).dims;
  const spec: TensorSpec = { source: o.source, dims, inputs: {}, grain: o.grain ?? 16 };
  const { c, graph, tensor } = load(spec);
  const vals = bindInputs(c, o.inputs);
  // Workers are threads of this process: inputs in shared memory reach every worker without a copy (2026-12-31:
  // sending a 32 MB loss's inputs to each worker cost more than the work it saved). Workers only read them.
  spec.inputs = Object.fromEntries([...vals].map(([name, a]) => [name, o.copyInputs ? a : shared(a)]));
  const supervisorSide = assembler(c, graph, vals);
  const spotChecks = o.spotChecks ?? 2;
  const t0 = Date.now();
  const shapeOf = (name: string) => tensor.get(name)?.shape ?? c.inputShapes[name];

  const finishWith = (results: ReadonlyMap<string, Float32Array>) => {
    const outputs: Values = {};
    for (const name of c.outputs) {
      if (!tensor.has(name)) { outputs[name] = { shape: shapeOf(name), data: vals.get(name)! }; continue; }
      const data = new Float32Array(tensor.get(name)!.size);
      for (const p of graph.of.get(name)!) data.set(results.get(p)!, parse(p).start);
      outputs[name] = { shape: shapeOf(name), data };
    }
    return outputs;
  };
  if (graph.paths.length === 0) {
    return { outputs: finishWith(new Map()), stats: { ...emptyStats(), ms: 0, redone: 0 } };
  }

  const sup = new Supervisor<TensorSpec, Float32Array>({
    spec, graph, workers: o.workers, spawn: o.spawn,
    window: o.window, heartbeatMs: o.heartbeatMs, deadAfterMs: o.deadAfterMs, restart: o.restart, maxRestarts: o.maxRestarts, tickMs: o.tickMs ?? 10,
    check: (path, result, random, input) => {
      const { tensor: name, start, end } = parse(path);
      if (result.length !== end - start) return false;
      const t = tensor.get(name)!;
      const at = spotChecks > 0 ? supervisorSide(t.reads, input) : null;
      for (let s = 0; s < spotChecks; s++) {
        const flat = start + Math.floor(random() * (end - start));
        if (!Object.is(t.at(flat, at!), result[flat - start])) return false;
      }
      return true;
    },
  });
  const delivered = new Map<number, number>();
  let crash = o.crash;
  let killedHolding: number | undefined;
  sup.on((e) => {
    if (e.kind === 'spawn' && o.lie && e.worker === o.lie.worker) sup.setFault(e.worker, 'lie', o.lie.amount);
    if (e.kind === 'grain' && crash && (crash.worker === undefined || e.worker === crash.worker)) {
      const who = crash.worker ?? -1;
      const n = (delivered.get(who) ?? 0) + 1;
      delivered.set(who, n);
      // 2026-12-31: only while it still holds work, so that something is lost and must be redone (killed
      // between grains, a worker loses nothing, and an agent saw a faults check pass with 0 deaths)
      if (n >= crash.afterGrains && sup.inflight(e.worker) > 0) {
        // the worker vanishes: it stops answering, and nobody tells the supervisor
        killedHolding = sup.inflight(e.worker);
        sup.crash(e.worker);
        crash = undefined;
      }
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = o.timeoutMs === undefined ? null : new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const left = graph.paths.length - sup.accepted().size;
      const workers = sup.workerStates().filter((w) => w.state !== 'dead').map((w) => `${w.id}${w.state === 'ready' ? '' : ' (not ready)'} in flight ${w.inflight}`).join('; ');
      sup.stop();
      reject(new Error(`not done after ${o.timeoutMs} ms; grains left: ${left}; workers: ${workers}; deaths ${sup.stats.deaths.length}`));
    }, o.timeoutMs);
  });
  try {
    const stats = await (timeout ? Promise.race([sup.run(), timeout]) : sup.run());
    if (!stats.ok) throw new Error('every worker died and restarts are used up');
    const redone = stats.deaths.reduce((n, d) => n + d.redone, 0) + stats.downstream;
    return { outputs: finishWith(sup.accepted()), stats: Object.assign(stats, { ms: Date.now() - t0, redone, killedHolding }) };
  } finally {
    clearTimeout(timer);
  }
}

function emptyStats(): SupervisorStats {
  return {
    ok: true, grains: 0, levels: 0, levelAt: [], doneAt: 0, steps: 0, attempts: 0, wasted: 0, local: 0, rejected: 0,
    deaths: [], restarts: 0, hedges: 0, suspected: 0, recovered: 0, checks: 0, inputsSent: 0, downstream: 0, perWorker: {},
  };
}
