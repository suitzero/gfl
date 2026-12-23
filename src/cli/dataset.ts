/** Writes (program, image) pairs as WebDataset shards. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';
import { compileToGLSL } from '../gfl/compiler';
import { renderFrame } from '../gfl/cpuRender';
import { formatGFL } from '../gfl/format';
import { isInformative, makeRng, randomProgram, type GenerateOptions } from '../gfl/generate';
import { paletteText, toPalette, type PaletteImage } from '../gfl/paletteImage';
import { parseGFL } from '../gfl/parser';
import { palettePng } from './frameImages';
import { tar } from './tar';

export interface DatasetOptions extends Required<GenerateOptions> {
  n: number;
  out: string;
  seed: number;
  size: number;
  shardSize: number;
}

export interface Failure {
  index: number;
  source: string;
  error: string;
}

export interface ShardResult {
  shard: number;
  pairs: number;
  /** Valid programs that were redrawn because their image showed next to nothing. */
  redrawn: number;
  failures: Failure[];
  /** Short hash of each program, for counting distinct ones. */
  hashes: string[];
}

const MAX_DRAWS = 1000;

/** Pair number `index` depends only on the options and the index, not on which worker makes it. */
export function makePair(index: number, options: DatasetOptions): { source: string; image: PaletteImage; redrawn: number } | Failure {
  const rng = makeRng(options.seed, index);
  for (let redrawn = 0; redrawn < MAX_DRAWS; redrawn++) {
    let source = '';
    try {
      source = formatGFL(randomProgram(rng, options));
      // Go through the source text, so that what is stored is what was rendered.
      const ast = parseGFL(source);
      compileToGLSL(ast);
      const frame = renderFrame(ast, { width: options.size });
      const image = toPalette(frame);
      if (isInformative(ast, frame, image.pixels)) return { source, image, redrawn };
    } catch (e) {
      return { index, source, error: String(e) };
    }
  }
  return { index, source: '', error: `No usable program in ${MAX_DRAWS} draws` };
}

export function writeShard(shard: number, options: DatasetOptions): ShardResult {
  const result: ShardResult = { shard, pairs: 0, redrawn: 0, failures: [], hashes: [] };
  const files: { name: string; data: Buffer }[] = [];
  const end = Math.min((shard + 1) * options.shardSize, options.n);
  for (let index = shard * options.shardSize; index < end; index++) {
    const pair = makePair(index, options);
    if ('error' in pair) {
      result.failures.push(pair);
      continue;
    }
    const key = String(index).padStart(9, '0');
    files.push(
      { name: `${key}.gfl`, data: Buffer.from(`${pair.source}\n`) },
      { name: `${key}.png`, data: palettePng(pair.image) },
      { name: `${key}.txt`, data: Buffer.from(paletteText(pair.image)) },
    );
    result.pairs++;
    result.redrawn += pair.redrawn;
    result.hashes.push(createHash('sha1').update(pair.source).digest('base64').slice(0, 14));
  }
  writeFileSync(join(options.out, `shard-${String(shard).padStart(5, '0')}.tar.gz`), gzipSync(tar(files), { level: 6 }));
  return result;
}

export interface DatasetStats {
  pairs: number;
  failures: number;
  redrawn: number;
  distinctPrograms: number;
  seconds: number;
  pairsPerSecond: number;
  workers: number;
  options: Omit<DatasetOptions, 'out'>;
}

/** With one worker everything runs in this thread; otherwise `workerFile` is started `workers` times. */
export async function writeDataset(
  options: DatasetOptions, workers: number, workerFile: string, onShard: (done: number, total: number) => void,
): Promise<{ stats: DatasetStats; failures: Failure[] }> {
  mkdirSync(options.out, { recursive: true });
  if (readdirSync(options.out).some((f) => f.startsWith('shard-')) || existsSync(join(options.out, 'stats.json'))) {
    throw Object.assign(new Error(`${options.out} already holds a dataset`), { code: 'EEXIST' });
  }
  const total = Math.ceil(options.n / options.shardSize);
  const threads = Math.min(workers, total);
  const start = performance.now();
  const results: ShardResult[] = [];
  let next = 0;
  const collect = (r: ShardResult) => {
    results.push(r);
    onShard(results.length, total);
  };

  if (threads === 1) {
    while (next < total) collect(writeShard(next++, options));
  } else {
    await Promise.all(Array.from({ length: threads }, () => new Promise<void>((resolve, reject) => {
      const worker = new Worker(workerFile, { workerData: options });
      const feed = () => worker.postMessage(next < total ? next++ : null);
      worker.on('message', (r: ShardResult) => {
        collect(r);
        feed();
      });
      worker.on('error', reject);
      worker.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Worker stopped with code ${code}`))));
      feed();
    })));
  }

  const seconds = (performance.now() - start) / 1000;
  const failures = results.flatMap((r) => r.failures).sort((a, b) => a.index - b.index);
  const pairs = results.reduce((sum, r) => sum + r.pairs, 0);
  const { out, ...recorded } = options;
  const stats: DatasetStats = {
    pairs,
    failures: failures.length,
    redrawn: results.reduce((sum, r) => sum + r.redrawn, 0),
    distinctPrograms: new Set(results.flatMap((r) => r.hashes)).size,
    seconds: Number(seconds.toFixed(2)),
    pairsPerSecond: Number((pairs / seconds).toFixed(1)),
    workers: threads,
    options: recorded,
  };
  writeFileSync(join(out, 'stats.json'), `${JSON.stringify(stats, null, 2)}\n`);
  if (failures.length) writeFileSync(join(out, 'failures.json'), `${JSON.stringify(failures, null, 2)}\n`);
  return { stats, failures };
}
