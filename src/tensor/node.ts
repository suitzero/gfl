/** VM workers as Node (or Bun) worker threads. */
import { Worker } from 'node:worker_threads';
import type { TensorPort } from './vm';

/** Starts `workerFile` as a tensor worker. The file must answer `workerData.role === 'tensor'` with `serveTensorWorker`. */
export function nodeTensorPort(workerFile: string): TensorPort {
  const worker = new Worker(workerFile, { workerData: { role: 'tensor' } });
  worker.on('error', () => {}); // a worker that throws goes silent; the supervisor notices
  return {
    post: (msg) => worker.postMessage(msg),
    onMessage: (handler) => worker.on('message', handler),
    terminate: () => void worker.terminate(),
  };
}
