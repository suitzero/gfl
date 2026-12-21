import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeShard } from './dataset';
import { run } from './run';

// The bundle is one file, so `gfl gen` starts this same file as its workers.
if (isMainThread) {
  process.exitCode = await run(process.argv.slice(2), { workerFile: fileURLToPath(import.meta.url) });
} else {
  parentPort!.on('message', (shard: number | null) => {
    if (shard === null) parentPort!.close();
    else parentPort!.postMessage(writeShard(shard, workerData));
  });
}
