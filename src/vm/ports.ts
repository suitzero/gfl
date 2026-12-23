/**
 * Ways to run a worker. The supervisor only needs a `WorkerPort`; these build
 * one from a thread (Node worker_threads or a browser Web Worker, via
 * `serveWorker` on the other side) or from plain functions in this thread for
 * tests.
 */
import { createExecutor, type FromWorker, type ToWorker } from './grain';
import type { WorkerPort } from './vm';

/**
 * The worker side: answers supervisor messages and, once it has a program,
 * sends a heartbeat every `heartbeatMs`. Heartbeats only go out between
 * grains, because rendering blocks the thread; a grain must take less than the
 * supervisor's `deadAfterMs`, or the worker looks dead (the usual trade-off of
 * a timeout failure detector: it cannot tell slow from dead).
 */
export function serveWorker(
  post: (msg: FromWorker, transfer?: ArrayBuffer[]) => void,
  listen: (handler: (msg: ToWorker) => void) => void,
): () => void {
  const execute = createExecutor();
  let beat: ReturnType<typeof setInterval> | null = null;
  // Grains wait in a queue and run one per task, so the heartbeat timer gets
  // a turn between them even when several are queued.
  const queue: ToWorker[] = [];
  let scheduled = false;
  const runNext = () => {
    scheduled = false;
    const msg = queue.shift();
    if (!msg) return;
    const reply = execute(msg);
    if (reply?.type === 'done') post(reply, [reply.pixels.buffer as ArrayBuffer]);
    else if (reply) post(reply);
    if (queue.length && !scheduled) {
      scheduled = true;
      setTimeout(runNext, 0);
    }
  };
  listen((msg) => {
    if (msg.type === 'program' && beat === null) beat = setInterval(() => post({ type: 'beat' }), msg.heartbeatMs);
    if (msg.type === 'fault') {
      execute(msg);
      return;
    }
    queue.push(msg);
    if (!scheduled) {
      scheduled = true;
      setTimeout(runNext, 0);
    }
  });
  return () => {
    if (beat !== null) clearInterval(beat);
    beat = null;
  };
}

/** A worker in this thread, with message delivery deferred like a real channel. Used by tests. */
export function localPort(): WorkerPort {
  let toSupervisor: ((msg: FromWorker) => void) | null = null;
  let toWorker: ((msg: ToWorker) => void) | null = null;
  let alive = true;
  const stop = serveWorker(
    (msg) => setTimeout(() => alive && toSupervisor?.(msg), 0),
    (handler) => (toWorker = handler),
  );
  return {
    post: (msg) => setTimeout(() => alive && toWorker?.(msg), 0),
    onMessage: (handler) => (toSupervisor = handler),
    terminate: () => {
      alive = false;
      stop();
    },
  };
}
