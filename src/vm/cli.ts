/**
 * `gfl vm`: runs the anytime VM on worker threads, and `gfl vm bench`, the
 * experiments behind docs/anytime-vm.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { LESSONS } from '../playground/lessons';
import { encodePng } from '../cli/png';
import { AnytimeVM, type VMOptions, type VMStats, type WorkerPort } from './vm';
import { Picture } from './picture';
import { tile } from '../gfl/views';

export const VM_USAGE = `Usage:
  gfl vm [<scene.gfl> | --lesson primitives-gallery] [--out picture.png] [--size 256] [--tile 16]
         [--workers 4] [--crash WORKER@SHARE] [--lie WORKER:SHARE] [--slow WORKER:TIMES]
         [--checks 2] [--no-hedge] [--no-restart]
  gfl vm bench --out <dir> [--lesson primitives-gallery] [--size 256] [--runs 3]

vm renders one scene with worker threads, coarse to fine, and prints when each level
was complete. --crash 1@0.5 stops worker 1 without warning once half the grains are
done; --lie 1:0.05 makes worker 1 return 5% wrong pixels; --slow 1:8 makes it do every
grain 8 times. The final picture is compared with a single-threaded render.

bench runs the experiments of docs/anytime-vm.md and writes results.json and report.md.`;

export function nodePort(workerFile: string): WorkerPort {
  const worker = new Worker(workerFile, { workerData: { role: 'vm' } });
  worker.on('error', () => {}); // a worker that throws goes silent; the supervisor notices
  return {
    post: (msg) => worker.postMessage(msg),
    onMessage: (handler) => worker.on('message', handler),
    terminate: () => void worker.terminate(),
  };
}

export interface RunSpec {
  source: string;
  size: number;
  tile?: number;
  workers: number;
  crash?: { worker: number; share: number };
  fault?: { worker: number; mode: 'lie' | 'slow'; amount: number };
  checks?: number;
  hedge?: boolean;
  restart?: boolean;
  deadAfterMs?: number;
  /** Start at this level: no coarse pictures, to measure what anytime costs. */
  firstLevel?: number;
}

export interface RunResult {
  stats: VMStats;
  picture: Picture;
  /** When each grain finished: [ms, level]. */
  timeline: [number, number][];
  crashAt?: number;
  /** The picture as it was when each level was complete. */
  snapshots: { level: number; at: number; data: Uint8ClampedArray }[];
  /** Sum of worker render time over accepted grains, in ms. */
  workMs: number;
}

export function runVM(spec: RunSpec, workerFile: string, options: Partial<VMOptions> = {}): Promise<RunResult> {
  const tile = spec.tile ?? 16;
  const vm = new AnytimeVM({
    source: spec.source, finalSize: spec.size, tile, workers: spec.workers,
    spawn: () => nodePort(workerFile),
    spotChecks: spec.checks ?? 2, hedge: spec.hedge ?? true, restart: spec.restart ?? true,
    deadAfterMs: spec.deadAfterMs ?? 400, firstLevel: spec.firstLevel ?? 0, ...options,
  });
  const picture = new Picture(spec.size, tile);
  const timeline: [number, number][] = [];
  let done = 0;
  let workMs = 0;
  let crashAt: number | undefined;
  const snapshots: RunResult['snapshots'] = [];
  vm.on((e) => {
    if (e.kind === 'level') snapshots.push({ level: e.level, at: e.at, data: picture.data.slice() });
    if (e.kind === 'ready' && spec.fault && e.worker === spec.fault.worker) vm.setFault(e.worker, spec.fault.mode, spec.fault.amount);
    if (e.kind !== 'grain') return;
    picture.paint(e.path, e.pixels);
    timeline.push([e.at, e.path.length]);
    workMs += e.ms;
    done++;
    if (spec.crash && crashAt === undefined && done >= spec.crash.share * vm.stats.grains) {
      crashAt = vm.elapsed();
      vm.crash(spec.crash.worker);
    }
  });
  return vm.run().then((stats) => ({ stats, picture, timeline, crashAt, workMs, snapshots }));
}

function lessonSource(id: string): string {
  const lesson = LESSONS.find((l) => l.id === id);
  if (!lesson) throw new Error(`No lesson '${id}'`);
  return lesson.code;
}

function wrongPixels(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  }
  return n;
}

const ms = (x: number) => Math.round(x);

function pair(text: string | undefined, sep: string): [number, number] | undefined {
  if (text === undefined) return undefined;
  const [a, b] = text.split(sep).map(Number);
  if (!Number.isInteger(a) || !Number.isFinite(b)) throw new Error(`Expected WORKER${sep}NUMBER, got '${text}'`);
  return [a, b];
}

async function single(args: string[], log: (line: string) => void, workerFile: string): Promise<number> {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: {
      out: { type: 'string' }, size: { type: 'string' }, tile: { type: 'string' }, workers: { type: 'string' },
      crash: { type: 'string' }, lie: { type: 'string' }, slow: { type: 'string' }, checks: { type: 'string' },
      lesson: { type: 'string' }, 'no-hedge': { type: 'boolean' }, 'no-restart': { type: 'boolean' },
    },
  });
  const text = (n: string) => (values as Record<string, string | boolean | undefined>)[n] as string | undefined;
  const source = positionals[0] ? readFileSync(positionals[0], 'utf8') : lessonSource(text('lesson') ?? 'primitives-gallery');
  const size = Number(text('size') ?? 256);
  const crash = pair(text('crash'), '@');
  const lie = pair(text('lie'), ':');
  const slow = pair(text('slow'), ':');
  const spec: RunSpec = {
    source, size, tile: Number(text('tile') ?? 16), workers: Number(text('workers') ?? 4),
    crash: crash && { worker: crash[0], share: crash[1] },
    fault: lie ? { worker: lie[0], mode: 'lie', amount: lie[1] } : slow ? { worker: slow[0], mode: 'slow', amount: slow[1] } : undefined,
    checks: Number(text('checks') ?? 2), hedge: !values['no-hedge'], restart: !values['no-restart'],
  };
  const t0 = performance.now();
  const reference = renderFrame(parseGFL(source), { width: size }).color;
  log(`single thread: ${ms(performance.now() - t0)} ms`);
  const { stats, picture, crashAt } = await runVM(spec, workerFile);
  stats.levelAt.forEach((at, l) => log(`level ${l} (${spec.tile! * 2 ** l} px): ${ms(at)} ms`));
  if (crashAt !== undefined) log(`crashed worker ${spec.crash!.worker} at ${ms(crashAt)} ms`);
  for (const d of stats.deaths) log(`worker ${d.worker} declared dead (${d.reason}) at ${ms(d.at)} ms, ${d.reissued} grains reissued`);
  log(`done in ${ms(stats.doneAt)} ms with ${spec.workers} workers: ${stats.grains} grains, ${stats.attempts} sent, `
    + `${stats.wasted} wasted, ${stats.hedges} hedged, ${stats.rejected} rejected, ${stats.restarts} restarts, `
    + `${Math.round((100 * stats.local) / stats.grains)}% on their placement owner`);
  const wrong = wrongPixels(picture.data, reference);
  log(`${wrong} of ${size * size} pixels differ from the single-threaded render`);
  if (text('out')) {
    writeFileSync(text('out')!, encodePng({ width: size, height: size, bitDepth: 8, colorType: 6, data: picture.data }));
    log(text('out')!);
  }
  return stats.ok && wrong === 0 ? 0 : 1;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

/** When the share `fraction` of the final picture was at full detail. */
function fullDetailAt(timeline: [number, number][], levels: number, fraction: number): number {
  const last = timeline.filter(([, l]) => l === levels - 1).map(([t]) => t).sort((a, b) => a - b);
  return last[Math.max(0, Math.ceil(fraction * last.length) - 1)];
}

async function bench(args: string[], log: (line: string) => void, workerFile: string): Promise<number> {
  const { values } = parseArgs({
    args, options: { out: { type: 'string' }, lesson: { type: 'string' }, size: { type: 'string' }, runs: { type: 'string' } },
  });
  if (!values.out) throw new Error('bench needs --out');
  const lesson = values.lesson ?? 'primitives-gallery';
  const source = lessonSource(lesson);
  const size = Number(values.size ?? 256);
  const runs = Number(values.runs ?? 3);
  mkdirSync(values.out, { recursive: true });

  const t0 = performance.now();
  const reference = renderFrame(parseGFL(source), { width: size }).color;
  const singleMs: number[] = [performance.now() - t0];
  for (let i = 1; i < runs; i++) {
    const t = performance.now();
    renderFrame(parseGFL(source), { width: size });
    singleMs.push(performance.now() - t);
  }
  log(`single thread ${size}px: ${singleMs.map(ms).join(', ')} ms`);

  const results: Record<string, unknown>[] = [];
  let strip: RunResult['snapshots'] | null = null;
  const repeat = async (name: string, spec: RunSpec, n = runs) => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      const r = await runVM(spec, workerFile);
      if (!strip && name === 'scaling' && spec.workers === 4) strip = r.snapshots;
      const row = {
        experiment: name, workers: spec.workers, firstLevel: spec.firstLevel ?? 0, tile: spec.tile ?? 16, checks: spec.checks ?? 2,
        hedge: spec.hedge ?? true, restart: spec.restart ?? true, crash: spec.crash, fault: spec.fault,
        ok: r.stats.ok, levelAt: r.stats.levelAt.map((x) => (x === undefined ? null : ms(x))), doneAt: ms(r.stats.doneAt),
        halfFullAt: ms(fullDetailAt(r.timeline, r.stats.levels, 0.5)),
        crashAt: r.crashAt === undefined ? undefined : ms(r.crashAt),
        deaths: r.stats.deaths.map((d) => ({ ...d, at: ms(d.at) })),
        attempts: r.stats.attempts, wasted: r.stats.wasted, hedges: r.stats.hedges, rejected: r.stats.rejected,
        restarts: r.stats.restarts, local: r.stats.local, grains: r.stats.grains, spotChecks: r.stats.spotChecks,
        workMs: ms(r.workMs), wrongPixels: wrongPixels(r.picture.data, reference),
        timeline: r.timeline.map(([t, l]) => [ms(t), l]),
      };
      rows.push(row);
      results.push(row);
      log(`${name} workers=${spec.workers} run ${i + 1}: first ${row.levelAt[0]} ms, done ${row.doneAt} ms, `
        + `wrong ${row.wrongPixels}, deaths ${row.deaths.length}, hedges ${row.hedges}`);
    }
    return rows;
  };

  for (const workers of [1, 2, 3, 4, 6, 8]) await repeat('scaling', { source, size, workers });
  const last = Math.log2(size / 16);
  for (const workers of [1, 4]) await repeat('flat', { source, size, workers, firstLevel: last });
  for (const tile of [8, 32]) await repeat('tile', { source, size, workers: 4, tile });
  await repeat('crash', { source, size, workers: 4, crash: { worker: 1, share: 0.5 } });
  await repeat('crash-no-restart', { source, size, workers: 4, crash: { worker: 1, share: 0.5 }, restart: false });
  await repeat('crash', { source, size, workers: 2, crash: { worker: 1, share: 0.5 } });
  await repeat('crash-no-restart', { source, size, workers: 2, crash: { worker: 1, share: 0.5 }, restart: false });
  for (const amount of [1, 0.05]) {
    for (const checks of [0, 1, 2, 8]) {
      await repeat('lie', { source, size, workers: 4, checks, fault: { worker: 1, mode: 'lie', amount } }, 1);
    }
  }
  for (const hedge of [false, true]) await repeat('slow', { source, size, workers: 4, hedge, fault: { worker: 1, mode: 'slow', amount: 8 } });

  if (strip) {
    const shots = (strip as RunResult['snapshots']).filter((s, i, all) => all.findIndex((t) => t.level === s.level) === i);
    const image = tile(shots.map((s) => ({ width: size, height: size, data: s.data })), shots.length,
      shots.map((s) => String(ms(s.at))));
    writeFileSync(join(values.out, 'levels.png'), encodePng({ width: image.width, height: image.height, bitDepth: 8, colorType: 6, data: image.data }));
  }
  writeFileSync(join(values.out, 'results.json'), JSON.stringify({ lesson, size, runs, singleMs: singleMs.map(ms), results }, null, 1));
  writeFileSync(join(values.out, 'report.md'), report(singleMs, results));
  log(join(values.out, 'results.json'));
  return 0;
}

type Row = Record<string, any>;

function report(singleMs: number[], results: Row[]): string {
  const single = median(singleMs);
  const groups = new Map<string, Row[]>();
  for (const r of results) {
    const key = JSON.stringify([r.experiment, r.workers, r.tile, r.checks, r.hedge, r.restart, r.fault]);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const lines = [`Single thread: ${ms(single)} ms (median of ${singleMs.length}).`, '',
    '| experiment | workers | tile | checks | hedge | restart | fault | first frame ms | half at full detail ms | done ms | speedup | wrong px | deaths | hedges | wasted | local % |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const rows of groups.values()) {
    const r = rows[0];
    const m = (f: (x: Row) => number) => ms(median(rows.map(f)));
    const done = m((x) => x.doneAt);
    lines.push(`| ${r.experiment} | ${r.workers} | ${r.tile} | ${r.checks} | ${r.hedge ? 'on' : 'off'} | ${r.restart ? 'on' : 'off'} | `
      + `${r.fault ? `${r.fault.mode} ${r.fault.amount}` : r.crash ? `crash @${r.crash.share}` : ''} | ${r.firstLevel ? '-' : m((x) => x.levelAt[0])} | `
      + `${m((x) => x.halfFullAt)} | ${done} | ${(single / done).toFixed(2)} | ${m((x) => x.wrongPixels)} | `
      + `${m((x) => x.deaths.length)} | ${m((x) => x.hedges)} | ${m((x) => x.wasted)} | ${m((x) => (100 * x.local) / x.grains)} |`);
  }
  return lines.join('\n') + '\n';
}

export async function vmCommand(args: string[], log: (line: string) => void, workerFile: string | undefined): Promise<number> {
  if (!workerFile) throw new Error('No worker file to start');
  if (args[0] === 'help' || args[0] === '--help') {
    log(VM_USAGE);
    return 0;
  }
  if (args[0] === 'bench') return bench(args.slice(1), log, workerFile);
  return single(args, log, workerFile);
}
