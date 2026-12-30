/** Entry for a tensor VM worker thread when the CLI runs from source (bun src/tensor/main.ts). */
import { parentPort } from 'node:worker_threads';
import { serveTensorWorker } from './vm';

const stop = serveTensorWorker(
  (msg, transfer) => parentPort!.postMessage(msg, transfer ?? []),
  (handler) => parentPort!.on('message', handler),
);
parentPort!.on('close', stop);
