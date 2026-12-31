/**
 * The ML judge: grades an answer to an ML task (a GFL tensor program or a NumPy
 * `solve`) against the task's spec, the same clauses for both stacks.
 *
 * | clause | what it catches |
 * |---|---|
 * | matches | wrong maths on the example the agent sees |
 * | held-out | answers fitted to the example (a table of its outputs) |
 * | sizes | sizes written as numbers instead of the task's dims |
 * | stable | formulas that are right on paper and overflow or cancel in float32 |
 * | causal | later positions changing earlier outputs; needs no reference |
 * | deterministic | GFL: the same bits on 1 and 3 workers and with a worker killed mid-run; NumPy: the same bits with 1 and 4 BLAS threads |
 */
import { compile, evaluate, type Values } from './run';
import { makeInputs, perturbAfter } from './inputs';
import { runPython, type PyCase } from './python';
import { runTensorVM, type TensorPort } from './vm';
import { compileTensorGLSL, type GLProgram } from './glsl';
import type { MLTask } from './tasks';
import type { Ins } from './refs';

type Tol = { rtol: number; atol: number };
export type Clause =
  | ({ kind: 'matches' } & Tol)
  | ({ kind: 'held-out'; n: number } & Tol)
  | ({ kind: 'sizes'; dims: Record<string, number>[] } & Tol)
  | ({ kind: 'stable'; scale?: Record<string, number>; shift?: Record<string, number> } & Tol)
  | ({ kind: 'causal'; input: string[] } & Tol)
  | { kind: 'deterministic'; workers: number[]; crash: boolean }
  /**
   * Day 49: serving. Each row of the batch (dim `dim`, the first of `inputs` and of the output) must come
   * out with the same bits when it is computed alone, whatever else shares its batch.
   */
  | { kind: 'batch'; dim: string; inputs: string[] }
  /**
   * 2026-12-31: the same work split over `counts` workers must give the same bits. A NumPy answer is called
   * with `shards` = each count and must split the work itself; a GFL answer runs on that many VM workers.
   */
  | { kind: 'shards'; counts: number[] }
  /**
   * 2026-12-31: workers can be lost. A NumPy answer is called with `shards` and `run`, which runs a function on a
   * worker and raises run.WorkerLost on the calls numbered in each list of `lose`; it must redo that work and give
   * the bits of a run where nothing is lost, and send at least `shards` calls through `run`. A GFL answer runs on
   * `shards` VM workers, once for each number in `kill`, killing the worker that gives that answer (counting all workers' answers) if it still holds work, else the next one that does.
   */
  | { kind: 'faults'; shards: number; lose: number[][]; kill: number[] }
  /** Day 41: the answer compiled to GLSL gives the interpreter's outputs on the GPU (GFL answers only). */
  | ({ kind: 'gpu' } & Tol);

export interface ClauseResult { kind: Clause['kind']; pass: boolean; error: number; detail: string; skipped?: boolean }
export interface MLVerdict { pass: boolean; score: number; clauses: ClauseResult[]; ops?: number; lines: number }

export type Answer = { stack: 'gfl'; source: string } | { stack: 'numpy'; file: string; source: string };

export interface JudgeOptions {
  /** Clause kinds to grade; others are skipped. Default: all of the task's. */
  only?: Clause['kind'][];
  /** How to start a VM worker for the GFL determinism clause. */
  spawn?: (id: number) => TensorPort;
  /** BLAS threads for the NumPy determinism clause. */
  threads?: number;
  /** Runs a program compiled to GLSL on a GPU, for the gpu clause; without it that clause is not checked. */
  gpu?: (prog: GLProgram, inputs: Record<string, Float32Array>) => Promise<Record<string, Float32Array>>;
}

interface Case { label: string; dims: Record<string, number>; inputs: Values; extra?: Record<string, number | number[]> }
type Out = { ok: true; shape: number[]; data: Float32Array; calls?: number } | { ok: false; error: string };

function lineCount(source: string, comment: string): number {
  return source.split('\n').filter((l) => { const t = l.trim(); return t !== '' && !t.startsWith(comment); }).length;
}

/** Runs an answer on cases (one thread). Errors are results, not exceptions. */
function runAnswer(task: MLTask, answer: Answer, cases: Case[], threads = 1): Out[] {
  if (answer.stack === 'numpy') {
    const pyCases: PyCase[] = cases.map((c): PyCase => ({ inputs: c.inputs, extra: { ...('H' in c.dims ? { heads: c.dims.H } : {}), ...task.extra, ...c.extra } }));
    return runPython(answer.file, pyCases, { threads });
  }
  return cases.map((c) => {
    try {
      const out = evaluate(compile(answer.source, c.dims), c.inputs)[task.output.name];
      if (!out) return { ok: false, error: `the program has no output '${task.output.name}'` };
      return { ok: true, shape: out.shape, data: out.data };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  });
}

function insOf(v: Values): Ins {
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { shape: x.shape, data: x.data }]));
}

/** Largest error over the elements, scaled so 1 is the edge of the tolerance; Infinity if not finite or misshapen. */
export function compare(out: Out, want: ArrayLike<number>, shape: number[], tol: Tol, rows?: number): { error: number; detail: string } {
  if (!out.ok) return { error: Infinity, detail: out.error };
  if (out.shape.length !== shape.length || out.shape.some((n, i) => n !== shape[i])) {
    return { error: Infinity, detail: `shape [${out.shape.join(' ')}], expected [${shape.join(' ')}]` };
  }
  const row = shape.slice(1).reduce((a, b) => a * b, 1);
  const n = rows === undefined ? want.length : rows * row;
  let worst = 0, at = -1;
  for (let i = 0; i < n; i++) {
    const a = out.data[i], r = want[i];
    if (!Number.isFinite(a)) return { error: Infinity, detail: `element ${i} is ${a}` };
    const e = Math.abs(a - r) / (tol.atol + tol.rtol * Math.abs(r));
    if (e > worst) { worst = e; at = i; }
  }
  return { error: worst, detail: worst <= 1 ? `max error ${worst.toFixed(3)} of tolerance` : `element ${at} is ${out.data[at]}, expected ${want[at].toFixed(6)}` };
}

function sameBits(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return Infinity;
  let diff = 0;
  const ua = new Uint32Array(a.buffer, a.byteOffset, a.length), ub = new Uint32Array(b.buffer, b.byteOffset, b.length);
  for (let i = 0; i < a.length; i++) if (ua[i] !== ub[i]) diff++;
  return diff;
}

/** Grades one answer. */
export async function judgeML(task: MLTask, answer: Answer, opts: JudgeOptions = {}): Promise<MLVerdict> {
  const clauses = task.spec.filter((c) => !opts.only || opts.only.includes(c.kind));
  const outShape = (dims: Record<string, number>) => task.output.shape.map((n) => dims[n]);
  const results: ClauseResult[] = [];
  const example: Case = { label: 'example', dims: task.dims, inputs: makeInputs(task, task.dims, 0) };

  // Every case but determinism runs in one batch (one Python process for NumPy).
  const plan: { clause: Clause; cases: Case[]; want: (c: Case, i: number) => Float64Array | null }[] = [];
  const ref = (c: Case) => task.reference(insOf(c.inputs), c.dims);
  for (const clause of clauses) {
    switch (clause.kind) {
      case 'matches': plan.push({ clause, cases: [example], want: ref }); break;
      case 'held-out': plan.push({ clause, cases: Array.from({ length: clause.n }, (_, i) => ({ label: `seed ${i + 1}`, dims: task.dims, inputs: makeInputs(task, task.dims, i + 1) })), want: ref }); break;
      case 'sizes': plan.push({ clause, cases: clause.dims.map((d, i) => { const dims = { ...task.dims, ...d }; return { label: Object.entries(d).map(([k, v]) => `${k}=${v}`).join(' '), dims, inputs: makeInputs(task, dims, 100 + i) }; }), want: ref }); break;
      case 'stable': {
        const inputs: Values = { ...example.inputs };
        for (const [name, s] of Object.entries(clause.scale ?? {})) inputs[name] = { shape: inputs[name].shape, data: inputs[name].data.map((v) => v * s) };
        for (const [name, s] of Object.entries(clause.shift ?? {})) inputs[name] = { shape: inputs[name].shape, data: inputs[name].data.map((v) => v + s) };
        plan.push({ clause, cases: [{ label: 'large inputs', dims: task.dims, inputs }], want: ref });
        break;
      }
      case 'causal': {
        const cut = Math.floor(task.dims.T / 2) - 1;
        plan.push({ clause, cases: [example, { label: `positions after ${cut} redrawn`, dims: task.dims, inputs: perturbAfter(task, example.inputs, clause.input, cut, task.dims, 77) }], want: () => null });
        break;
      }
      case 'batch': {
        const B = task.dims[clause.dim];
        const alone = Array.from({ length: B }, (_, b): Case => {
          const inputs: Values = { ...example.inputs };
          for (const name of clause.inputs) {
            const v = example.inputs[name];
            const row = v.data.length / v.shape[0];
            inputs[name] = { shape: [1, ...v.shape.slice(1)], data: v.data.slice(b * row, (b + 1) * row) };
          }
          return { label: `row ${b} alone`, dims: { ...task.dims, [clause.dim]: 1 }, inputs };
        });
        plan.push({ clause, cases: [example, ...alone], want: () => null });
        break;
      }
      case 'deterministic': case 'gpu': case 'faults': break;
    }
  }
  const all = plan.flatMap((p) => p.cases);
  const outs = all.length ? runAnswer(task, answer, all) : [];
  let k = 0;
  for (const p of plan) {
    const mine = outs.slice(k, k + p.cases.length);
    k += p.cases.length;
    const tol = p.clause as Tol;
    if (p.clause.kind === 'causal') {
      const cut = Math.floor(task.dims.T / 2) - 1;
      const [a, b] = mine;
      if (!a.ok) { results.push({ kind: 'causal', pass: false, error: Infinity, detail: a.error }); continue; }
      if (!b.ok) { results.push({ kind: 'causal', pass: false, error: Infinity, detail: b.error }); continue; }
      const c = compare(b, a.data, outShape(task.dims), tol, cut + 1);
      results.push({ kind: 'causal', pass: c.error <= 1, error: c.error, detail: c.error <= 1 ? `rows 0..${cut} unchanged when later positions change` : `rows 0..${cut} changed when later positions changed: ${c.detail}` });
      continue;
    }
    if (p.clause.kind === 'batch') {
      const [whole, ...alone] = mine;
      const bad = [whole, ...alone].find((o) => !o.ok);
      if (bad && !bad.ok) { results.push({ kind: 'batch', pass: false, error: Infinity, detail: bad.error }); continue; }
      const w = whole as Extract<Out, { ok: true }>;
      const row = w.data.length / Math.max(1, alone.length);
      let rows = 0, elems = 0;
      alone.forEach((o, b) => {
        const d = sameBits(Float32Array.from(w.data.subarray(b * row, (b + 1) * row)), Float32Array.from((o as Extract<Out, { ok: true }>).data));
        if (d) { rows++; elems += d === Infinity ? row : d; }
      });
      results.push({ kind: 'batch', pass: rows === 0, error: rows ? Infinity : 0, detail: rows ? `${rows} of ${alone.length} rows change bits when computed alone (${elems} elements)` : `every one of ${alone.length} rows has the same bits computed alone as in the batch` });
      continue;
    }
    const cmps = p.cases.map((c, i) => ({ label: c.label, ...compare(mine[i], p.want(c, i)!, outShape(c.dims), tol) }));
    const w = cmps.reduce((a, b) => (b.error > a.error ? b : a));
    const failed = cmps.filter((c) => c.error > 1).length;
    const detail = `${w.label}: ${w.detail}`;
    results.push({ kind: p.clause.kind, pass: w.error <= 1, error: w.error, detail: failed ? `${failed} of ${p.cases.length} cases wrong; worst ${detail}` : detail });
  }

  const shardClause = clauses.find((c): c is Extract<Clause, { kind: 'shards' }> => c.kind === 'shards');
  if (shardClause) results.push(await sharded(task, answer, shardClause, opts, example));
  const faultClause = clauses.find((c): c is Extract<Clause, { kind: 'faults' }> => c.kind === 'faults');
  if (faultClause) results.push(await faulty(task, answer, faultClause, opts, example));
  const det = clauses.find((c): c is Extract<Clause, { kind: 'deterministic' }> => c.kind === 'deterministic');
  if (det) results.push(await determinism(task, answer, det, opts, example));
  const gpuClause = clauses.find((c): c is Extract<Clause, { kind: 'gpu' }> => c.kind === 'gpu');
  if (gpuClause) results.push(await onGPU(task, answer, gpuClause, opts, example, outShape(task.dims)));

  const ops = answer.stack === 'gfl' ? (() => { try { return compile(answer.source).ops; } catch { return undefined; } })() : undefined;
  const score = results.length ? results.reduce((s, r) => s + (r.pass ? 1 : r.error === Infinity ? 0 : 1 / r.error), 0) / results.length : 0;
  return {
    pass: results.every((r) => r.pass),
    score,
    clauses: results,
    ops,
    lines: lineCount(answer.source, answer.stack === 'gfl' ? ';' : '#'),
  };
}

async function onGPU(task: MLTask, answer: Answer, clause: Extract<Clause, { kind: 'gpu' }>, opts: JudgeOptions, example: Case, shape: number[]): Promise<ClauseResult> {
  const skip = (why: string): ClauseResult => ({ kind: 'gpu', pass: true, error: 0, detail: `not checked: ${why}`, skipped: true });
  if (answer.stack !== 'gfl') return skip('NumPy answers do not compile to GLSL');
  if (!opts.gpu) return skip('no GPU runner (gfl ml ... --gpu, where Chrome is installed)');
  let cpu: Float32Array;
  let gpu: Float32Array | undefined;
  try {
    cpu = evaluate(compile(answer.source, task.dims), example.inputs)[task.output.name].data;
    const inputs = Object.fromEntries(Object.entries(example.inputs).map(([k, v]) => [k, Float32Array.from(v.data)]));
    gpu = (await opts.gpu(compileTensorGLSL(answer.source, task.dims), inputs))[task.output.name];
  } catch (e) {
    return { kind: 'gpu', pass: false, error: Infinity, detail: (e as Error).message };
  }
  if (!gpu) return { kind: 'gpu', pass: false, error: Infinity, detail: `the GPU gave no '${task.output.name}'` };
  const c = compare({ ok: true, data: gpu, shape }, cpu, shape, clause);
  return { kind: 'gpu', pass: c.error <= 1, error: c.error, detail: c.error <= 1 ? `the GPU agrees with the interpreter (worst ${c.error.toFixed(3)} of the tolerance)` : `the GPU differs from the interpreter: ${c.detail}` };
}

/** Bigger sizes for the determinism runs, so the work splits into many grains (and BLAS uses threads). */
export function bigDims(dims: Record<string, number>): Record<string, number> {
  const out = { ...dims };
  for (const k of ['T', 'D', 'E', 'F', 'V']) if (k in out) out[k] *= 4;
  if ('H' in out && 'E' in out) out.D = out.H * out.E;
  return out;
}

/** The `shards` clause: the same bits whatever number of workers shares the work. */
async function sharded(task: MLTask, answer: Answer, clause: Extract<Clause, { kind: 'shards' }>, opts: JudgeOptions, example: Case): Promise<ClauseResult> {
  const fail = (detail: string): ClauseResult => ({ kind: 'shards', pass: false, error: Infinity, detail });
  const outs: Float32Array[] = [];
  if (answer.stack === 'numpy') {
    // an answer that does not take shards would pass by computing everything once
    if (!/def\s+solve\s*\([^)]*(\bshards\b|\*\*)/.test(answer.source)) return fail('solve takes no shards argument, so it cannot split the work');
    const runs = runAnswer(task, answer, clause.counts.map((n) => ({ ...example, label: `${n} shards`, extra: { shards: n } })));
    for (const o of runs) { if (!o.ok) return fail(o.error); outs.push(o.data); }
  } else {
    if (!opts.spawn) return fail('no way to start VM workers');
    for (const n of clause.counts) {
      try {
        // one element a grain, so the blocks of a long sum (split.ts) spread over the workers
        const { outputs } = await runTensorVM({ source: answer.source, dims: example.dims, inputs: example.inputs, workers: n, spawn: opts.spawn, grain: 1, timeoutMs: 120_000 });
        outs.push(outputs[task.output.name].data);
      } catch (e) {
        return fail((e as Error).message);
      }
    }
  }
  const diffs = outs.map((o) => sameBits(o, outs[0]));
  const bad = clause.counts.filter((_, i) => diffs[i]);
  return bad.length
    ? fail(`${bad.map((n) => `${n} shards: ${diffs[clause.counts.indexOf(n)]} elements`).join(', ')} differ from ${clause.counts[0]} shard${clause.counts[0] > 1 ? 's' : ''}`)
    : { kind: 'shards', pass: true, error: 0, detail: `same bits on ${clause.counts.join(', ')} ${answer.stack === 'numpy' ? 'shards' : 'VM workers'}` };
}

/** The `faults` clause: lost workers change nothing. */
async function faulty(task: MLTask, answer: Answer, clause: Extract<Clause, { kind: 'faults' }>, opts: JudgeOptions, example: Case): Promise<ClauseResult> {
  const fail = (detail: string): ClauseResult => ({ kind: 'faults', pass: false, error: Infinity, detail });
  const n = clause.shards;
  if (answer.stack === 'numpy') {
    if (!/def\s+solve\s*\([^)]*(\brun\b|\*\*)/.test(answer.source)) return fail('solve takes no run argument, so no work goes to the workers');
    const patterns = [[], ...clause.lose];
    const runs = runAnswer(task, answer, patterns.map((lose) => ({ ...example, label: lose.length ? `losing calls ${lose.join(', ')}` : 'losing nothing', extra: { shards: n, run: lose } })));
    const parts: string[] = [];
    for (let i = 0; i < runs.length; i++) {
      const o = runs[i];
      const label = patterns[i].length ? `losing call${patterns[i].length > 1 ? 's' : ''} ${patterns[i].join(', ')}` : 'losing nothing';
      if (!o.ok) return fail(`${label}: ${o.error}`);
      if ((o.calls ?? 0) < n) return fail(`${label}: only ${o.calls ?? 0} of the work went through run, for ${n} shards`);
      const d = i ? sameBits(o.data, (runs[0] as Extract<Out, { ok: true }>).data) : 0;
      if (d) return fail(`${label}: ${d} elements differ from a run that lost nothing`);
      parts.push(`${label} (${o.calls} calls)`);
    }
    return { kind: 'faults', pass: true, error: 0, detail: `same bits ${parts.join('; ')}` };
  }
  if (!opts.spawn) return fail('no way to start VM workers');
  let single: Float32Array;
  try {
    single = evaluate(compile(answer.source, example.dims), example.inputs)[task.output.name].data;
  } catch (e) {
    return fail((e as Error).message);
  }
  const parts: string[] = [];
  for (const after of clause.kill) {
    try {
      const { outputs, stats } = await runTensorVM({ source: answer.source, dims: example.dims, inputs: example.inputs, workers: n, spawn: opts.spawn, grain: 1, crash: { afterGrains: after }, timeoutMs: 120_000 });
      const d = sameBits(outputs[task.output.name].data, single);
      if (d) return fail(`${n} VM workers, one killed after answer ${after}: ${d} elements differ from one thread`);
      if (stats.killedHolding === undefined) return fail(`${n} VM workers: no worker held work after answer ${after}, so killing one tests nothing (the program has too few grains)`);
      parts.push(`one killed after answer ${after}, holding ${stats.killedHolding} grain${stats.killedHolding > 1 ? 's' : ''} (${stats.deaths.length} declared dead, ${stats.hedges} sent again to others)`);
    } catch (e) {
      return fail(`VM run failed: ${(e as Error).message}`);
    }
  }
  return { kind: 'faults', pass: true, error: 0, detail: `same bits as one thread on ${n} VM workers, ${parts.join('; ')}` };
}

async function determinism(task: MLTask, answer: Answer, clause: Extract<Clause, { kind: 'deterministic' }>, opts: JudgeOptions, example: Case): Promise<ClauseResult> {
  const dims = bigDims(task.dims);
  const big: Case = { label: 'big', dims, inputs: makeInputs(task, dims, 200) };
  if (answer.stack === 'numpy') {
    const one = runAnswer(task, answer, [example, big], 1);
    const many = runAnswer(task, answer, [example, big], opts.threads ?? 4);
    for (const o of [...one, ...many]) if (!o.ok) return { kind: 'deterministic', pass: false, error: Infinity, detail: o.error };
    const diff = one.reduce((s, o, i) => s + sameBits((o as { data: Float32Array }).data, (many[i] as { data: Float32Array }).data), 0);
    return { kind: 'deterministic', pass: diff === 0, error: diff ? Infinity : 0, detail: diff ? `${diff} elements differ between 1 and ${opts.threads ?? 4} BLAS threads` : `same bits with 1 and ${opts.threads ?? 4} BLAS threads` };
  }
  if (!opts.spawn) return { kind: 'deterministic', pass: false, error: Infinity, detail: 'no way to start VM workers' };
  let single: Float32Array;
  try {
    single = evaluate(compile(answer.source, dims), big.inputs)[task.output.name].data;
  } catch (e) {
    return { kind: 'deterministic', pass: false, error: Infinity, detail: (e as Error).message };
  }
  const runs: string[] = [];
  let diff = 0;
  const configs = clause.workers.map((w) => ({ workers: w, crash: false }));
  if (clause.crash) configs.push({ workers: Math.max(...clause.workers), crash: true });
  for (const cfg of configs) {
    try {
      const { outputs, stats } = await runTensorVM({
        source: answer.source, dims, inputs: big.inputs, workers: cfg.workers, spawn: opts.spawn,
        crash: cfg.crash ? { worker: 0, afterGrains: 2 } : undefined, timeoutMs: 120_000,
      });
      const d = sameBits(outputs[task.output.name].data, single);
      diff += d;
      runs.push(`${cfg.workers} worker${cfg.workers > 1 ? 's' : ''}${cfg.crash ? ` with one killed (${stats.deaths.length} death, ${stats.restarts} restart)` : ''}: ${d === 0 ? 'same bits' : `${d} elements differ`}`);
    } catch (e) {
      return { kind: 'deterministic', pass: false, error: Infinity, detail: `VM run failed: ${(e as Error).message}` };
    }
  }
  return { kind: 'deterministic', pass: diff === 0, error: diff ? Infinity : 0, detail: runs.join('; ') };
}

/** One line per clause, for people and for agents' feedback. */
export function formatVerdict(v: MLVerdict): string {
  const lines = [`${v.pass ? 'PASS' : 'FAIL'}  score ${v.score.toFixed(3)}  ${v.lines} lines${v.ops !== undefined ? `  ${v.ops} ops` : ''}`];
  for (const c of v.clauses) lines.push(`  ${c.skipped ? '--  ' : c.pass ? 'ok  ' : 'FAIL'} ${c.kind}: ${c.detail}`);
  return lines.join('\n');
}
