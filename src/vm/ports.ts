/**
 * Ways to run a worker. The supervisor only needs a `WorkerPort`; these build
 * one from a thread (Node worker_threads or a browser Web Worker, via
 * `serveWorker` on the other side) or from plain functions in this thread for
 * tests. Both are StreetVM's, bound to GFL's kernel.
 */
import { localPort as streetLocalPort, serveWorker as streetServeWorker } from '@suitzero/anytime-vm';
import { gflKernel, type FromWorker, type ToWorker } from './grain';
import type { WorkerPort } from './vm';

/**
 * The worker side: answers supervisor messages and, once it has a program,
 * sends a heartbeat every `heartbeatMs`. Heartbeats only go out between
 * grains, because rendering blocks the thread; a grain must take less than the
 * supervisor's `deadAfterMs`, or the worker looks dead.
 */
export function serveWorker(
  post: (msg: FromWorker, transfer?: ArrayBuffer[]) => void,
  listen: (handler: (msg: ToWorker) => void) => void,
): () => void {
  return streetServeWorker(gflKernel, post, listen);
}

/** A worker in this thread, with message delivery deferred like a real channel. Used by tests. */
export function localPort(): WorkerPort {
  return streetLocalPort(gflKernel);
}
