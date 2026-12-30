import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';

// The bundle is one file, so `gfl gen`, `gfl vm` and `gfl ml` start this same file as their workers.
// Imports are dynamic so a worker loads only what it runs.
if (isMainThread) {
  const { run } = await import('./run');
  process.exitCode = await run(process.argv.slice(2), { workerFile: fileURLToPath(import.meta.url) });
} else if (workerData?.role === 'vm') {
  const { serveWorker } = await import('../vm/ports');
  const stop = serveWorker(
    (msg, transfer) => parentPort!.postMessage(msg, transfer ?? []),
    (handler) => parentPort!.on('message', handler),
  );
  parentPort!.on('close', stop);
} else if (workerData?.role === 'tensor') {
  const { serveTensorWorker } = await import('../tensor/vm');
  const stop = serveTensorWorker(
    (msg, transfer) => parentPort!.postMessage(msg, transfer ?? []),
    (handler) => parentPort!.on('message', handler),
  );
  parentPort!.on('close', stop);
} else if (workerData?.role === 'depth') {
  const { serveDepthWorker } = await import('../rules/batch');
  const stop = serveDepthWorker(
    (msg) => parentPort!.postMessage(msg),
    (handler) => parentPort!.on('message', handler),
  );
  parentPort!.on('close', stop);
} else {
  const { writeShard } = await import('./dataset');
  parentPort!.on('message', (shard: number | null) => {
    if (shard === null) parentPort!.close();
    else parentPort!.postMessage(writeShard(shard, workerData));
  });
}
