/** `gfl ml ...`: the ML judge, its experiments, and agent trial folders for GFL and NumPy. */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ML_TASKS, findTask, type MLTask } from './tasks';
import { bigDims, formatVerdict, judgeML, type Answer, type JudgeOptions, type MLVerdict } from './judge';
import { makeInputs } from './inputs';
import { compile, evaluate } from './run';
import { runTensorVM, type TensorPort } from './vm';
import { nodeTensorPort } from './node';
import { GUIDE } from './guide';

export const ML_USAGE = `Usage:
  gfl ml tasks                                   list the ML tasks and their clauses
  gfl ml judge <task> <solution.gfl|solution.py> grade one answer
  gfl ml check [<trial dir>]                     grade a trial folder's answer and log the attempt
  gfl ml adversary [--out rows.json] [--check] [--stacks gfl,numpy]   our answers and wrong ones through three judges (--check: exit 1 if the full spec errs)
  gfl ml setup --run <dir> --stack gfl|numpy [--tasks a,b] [--cli "<command>"]   agent trial folders
  gfl ml report <run dir> [--out summary.md]     passes, checks and lines per stack
  gfl ml bench [--out <dir>]                     VM determinism and speed, and NumPy's bits under splitting

judge, check and adversary take --gpu: GFL answers are also compiled to GLSL and run in a headless Chrome (the gpu clause; without --gpu it is not checked).

Tasks: ${ML_TASKS.map((t) => t.id).join(', ')}.`;

type Log = (line: string) => void;

function answerFrom(file: string): Answer {
  const source = readFileSync(file, 'utf8');
  return file.endsWith('.py') ? { stack: 'numpy', file: resolve(file), source } : { stack: 'gfl', source };
}

/** A program that ignores its inputs and returns the example's outputs, element by element. */
export function hardcoded(task: MLTask, stack: 'gfl' | 'numpy'): string {
  const dims = task.dims;
  const want = task.reference(makeInputs(task, dims, 0), dims);
  const shape = task.output.shape.map((n) => dims[n]);
  const f32 = Float32Array.from(want);
  if (stack === 'numpy') {
    return `def solve(**inputs):\n    return np.array([${Array.from(f32).join(', ')}], dtype=np.float32).reshape(${JSON.stringify(shape).replace('[', '(').replace(']', ')')})`;
  }
  const [rows, cols] = shape;
  const header = Object.entries(dims).map(([k, v]) => `(dim ${k} ${v})`).join(' ');
  const inputs = task.inputs.map((i) => `(input ${i.name} [${i.shape.join(' ')}])`).join(' ');
  const chain = (n: number, idx: string, leaf: (k: number) => string): string => (n === 1 ? leaf(0) : Array.from({ length: n - 1 }, (_, k) => `(if (== ${idx} ${k}) ${leaf(k)} `).join('') + leaf(n - 1) + ')'.repeat(n - 1));
  const body = chain(rows, 'i', (r) => chain(cols, 'j', (c) => String(f32[r * cols + c])));
  return `${header}\n${inputs}\n(tensor ${task.output.name} [i ${task.output.shape[0]}] [j ${task.output.shape[1]}] ${body})\n(output ${task.output.name})`;
}

function writePy(dir: string, name: string, src: string): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.py`);
  writeFileSync(file, `import numpy as np\n\n${src}\n`);
  return file;
}

export interface AdversaryRow {
  task: string; variant: string; stack: 'gfl' | 'numpy'; right: boolean;
  example: boolean; heldOut: boolean; full: boolean; failed: string[];
}

export async function adversary(spawn: (id: number) => TensorPort, tmp: string, log: Log = () => {}, stacks: readonly ('gfl' | 'numpy')[] = ['gfl', 'numpy'], gpu?: JudgeOptions['gpu']): Promise<AdversaryRow[]> {
  const rows: AdversaryRow[] = [];
  for (const task of ML_TASKS) {
    const variants = [
      { name: 'answer', right: true, gfl: task.gfl, numpy: task.numpy },
      { name: 'hardcoded', right: false, gfl: hardcoded(task, 'gfl'), numpy: hardcoded(task, 'numpy') },
      ...task.wrong.map((w) => ({ ...w, right: false })),
    ];
    for (const v of variants) {
      for (const stack of stacks) {
        const src = v[stack];
        if (!src) continue;
        const answer: Answer = stack === 'gfl' ? { stack, source: src } : { stack, file: writePy(tmp, `${task.id}-${v.name}`, src), source: src };
        const verdict = await judgeML(task, answer, { spawn, gpu });
        const ok = (k: string) => verdict.clauses.find((c) => c.kind === k)?.pass ?? true;
        rows.push({
          task: task.id, variant: v.name, stack, right: v.right,
          example: ok('matches'), heldOut: ok('matches') && ok('held-out'), full: verdict.pass,
          failed: verdict.clauses.filter((c) => !c.pass).map((c) => c.kind),
        });
        log(`${task.id} ${v.name} ${stack}: ${verdict.pass ? 'PASS' : `FAIL (${rows[rows.length - 1].failed.join(', ')})`}`);
      }
    }
  }
  return rows;
}

export function adversaryTable(rows: AdversaryRow[]): string {
  const out: string[] = [];
  out.push('| judge | stack | wrong answers accepted | right answers rejected |', '|---|---|---|---|');
  for (const [key, label] of [['example', 'example only'], ['heldOut', 'example + held-out'], ['full', 'full spec']] as const) {
    for (const stack of ['gfl', 'numpy'] as const) {
      const mine = rows.filter((r) => r.stack === stack);
      const wrong = mine.filter((r) => !r.right), right = mine.filter((r) => r.right);
      out.push(`| ${label} | ${stack} | ${wrong.filter((r) => r[key]).length}/${wrong.length} | ${right.filter((r) => !r[key]).length}/${right.length} |`);
    }
  }
  out.push('', '| task | answer | right? | GFL: failed clauses | NumPy: failed clauses |', '|---|---|---|---|---|');
  const keys = [...new Set(rows.map((r) => `${r.task}\u0000${r.variant}`))];
  for (const k of keys) {
    const [task, variant] = k.split('\u0000');
    const g = rows.find((r) => r.task === task && r.variant === variant && r.stack === 'gfl');
    const n = rows.find((r) => r.task === task && r.variant === variant && r.stack === 'numpy');
    const cell = (r?: AdversaryRow) => (!r ? '' : r.failed.length ? r.failed.join(', ') : '**none (accepted)**');
    out.push(`| ${task} | ${variant} | ${(g ?? n)!.right ? 'right' : 'wrong'} | ${cell(g)} | ${cell(n)} |`);
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- trials

function pySignature(task: MLTask): string {
  const args = task.inputs.map((i) => i.name);
  if ('H' in task.dims) args.push('heads');
  args.push(...Object.keys(task.extra ?? {}));
  return `def solve(${args.join(', ')}):`;
}

function gflHeader(task: MLTask): string {
  const dims = Object.entries(task.dims).map(([k, v]) => `(dim ${k} ${v})`).join(' ');
  const inputs = task.inputs.map((i) => `(input ${i.name} [${i.shape.join(' ')}])`);
  return `${dims}\n${inputs.join('\n')}\n`;
}

function setupTrials(run: string, stack: 'gfl' | 'numpy', tasks: MLTask[], cli: string): string[] {
  const made: string[] = [];
  for (const task of tasks) {
    const dir = join(run, `${stack}-${task.id}`);
    mkdirSync(dir, { recursive: true });
    const file = stack === 'gfl' ? 'solution.gfl' : 'solution.py';
    const inputs = task.inputs.map((i) => `- \`${i.name}\` [${i.shape.join(' ')}]${i.init === 'tokens' ? ' (whole numbers stored as floats)' : ''}`).join('\n');
    const sizes = Object.entries(task.dims).map(([k, v]) => `${k} = ${v}`).join(', ');
    const how = stack === 'gfl'
      ? `Write the answer in \`solution.gfl\` as GFL tensor fields; \`GUIDE.md\` is the language reference. The file already declares the dims and inputs. Define the output tensor \`${task.output.name}\` and end with \`(output ${task.output.name})\`. Use the dim names, not numbers, wherever a size is meant: the check also runs your program with the dims set to other sizes.`
      : `Write the answer in \`solution.py\`: \`${pySignature(task)}\` returning a NumPy array.${'H' in task.dims ? ' `heads` is the number of heads H.' : ''}${task.extra && 'shards' in task.extra ? ' `shards` is the number of workers that share the rows: split the work into that many parts, as the workers would.' : ''}${task.extra && 'run' in task.extra ? ' `run(f, *args)` runs `f(*args)` on a worker and returns what it returns; send each shard\'s work through it. When a worker is lost, `run` raises `run.WorkerLost` and that work has to be done again.' : ''} The inputs are float32 NumPy arrays. Take sizes from the input shapes: the check also runs your function at other sizes.`;
    writeFileSync(join(dir, 'TASK.md'), `# ${task.title}

${task.instruction}

${how}

Inputs (float32):
${inputs}

Output: \`${task.output.name}\` [${task.output.shape.join(' ')}]. The example sizes are ${sizes}.

## Checking

Run \`${cli} check .\` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
`);
    if (stack === 'gfl') {
      writeFileSync(join(dir, 'GUIDE.md'), GUIDE);
      writeFileSync(join(dir, file), gflHeader(task));
    } else {
      writeFileSync(join(dir, file), `import numpy as np\n\n${pySignature(task)}\n    raise NotImplementedError\n`);
    }
    writeFileSync(join(dir, '.trial.json'), `${JSON.stringify({ task: task.id, stack }, null, 2)}\n`);
    made.push(dir);
  }
  return made;
}

export async function checkTrial(dir: string, spawn: (id: number) => TensorPort, gpu?: JudgeOptions['gpu']): Promise<{ verdict: MLVerdict; text: string }> {
  const meta = JSON.parse(readFileSync(join(dir, '.trial.json'), 'utf8')) as { task: string; stack: 'gfl' | 'numpy' };
  const task = findTask(meta.task);
  const file = join(dir, meta.stack === 'gfl' ? 'solution.gfl' : 'solution.py');
  let verdict: MLVerdict;
  try {
    verdict = await judgeML(task, answerFrom(file), { spawn, gpu });
  } catch (e) {
    verdict = { pass: false, score: 0, clauses: [{ kind: 'matches', pass: false, error: Infinity, detail: (e as Error).message }], lines: 0 };
  }
  const logFile = join(dirname(resolve(dir)), '_checks.jsonl');
  appendFileSync(logFile, `${JSON.stringify({ trial: basename(resolve(dir)), at: new Date().toISOString(), pass: verdict.pass, lines: verdict.lines, failed: verdict.clauses.filter((c) => !c.pass).map((c) => `${c.kind}: ${c.detail}`), source: readFileSync(file, 'utf8') })}\n`);
  return { verdict, text: formatVerdict(verdict) };
}

export function report(run: string): string {
  const logFile = join(run, '_checks.jsonl');
  const checks = existsSync(logFile) ? readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { trial: string; pass: boolean; lines: number; failed: string[] }) : [];
  const tokens: Record<string, number> = existsSync(join(run, 'tokens.json')) ? JSON.parse(readFileSync(join(run, 'tokens.json'), 'utf8')) : {};
  const trials = readdirSync(run).filter((d) => existsSync(join(run, d, '.trial.json'))).sort();
  const rows = trials.map((t) => {
    const mine = checks.filter((c) => c.trial === t);
    const firstPass = mine.findIndex((c) => c.pass);
    const meta = JSON.parse(readFileSync(join(run, t, '.trial.json'), 'utf8')) as { task: string; stack: string };
    return { trial: t, ...meta, checks: mine.length, passed: firstPass >= 0, firstCheck: firstPass === 0, checksToPass: firstPass >= 0 ? firstPass + 1 : null, lines: firstPass >= 0 ? mine[firstPass].lines : mine[mine.length - 1]?.lines ?? 0, failedFirst: mine[0]?.failed ?? [], tokens: tokens[t] };
  });
  const out = ['| stack | trials | passed | first check | mean checks to pass | mean lines | mean agent tokens |', '|---|---|---|---|---|---|---|'];
  for (const stack of [...new Set(rows.map((r) => r.stack))]) {
    const mine = rows.filter((r) => r.stack === stack);
    const passed = mine.filter((r) => r.passed);
    const tok = mine.filter((r) => r.tokens !== undefined);
    const mean = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '');
    out.push(`| ${stack} | ${mine.length} | ${passed.length} | ${mine.filter((r) => r.firstCheck).length} | ${mean(passed.map((r) => r.checksToPass!))} | ${mean(passed.map((r) => r.lines))} | ${tok.length ? Math.round(tok.reduce((a, r) => a + r.tokens!, 0) / tok.length) : ''} |`);
  }
  out.push('', '| trial | passed | checks | lines | first check failed on |', '|---|---|---|---|---|');
  for (const r of rows) out.push(`| ${r.trial} | ${r.passed ? 'yes' : 'no'} | ${r.checks} | ${r.lines} | ${r.firstCheck ? '' : r.failedFirst.map((f) => f.split(':')[0]).join(', ')} |`);
  return out.join('\n');
}

// ---------------------------------------------------------------- bench

const SPLIT_PY = String.raw`
import numpy as np, json
rng = np.random.default_rng(0)
out = []
for n in (16, 64, 256):
    a = rng.standard_normal((n, n)).astype(np.float32); b = rng.standard_normal((n, n)).astype(np.float32)
    full = a @ b
    rows = np.vstack([a[i:i + 1] @ b for i in range(n)])
    halves = np.vstack([a[:n // 2] @ b, a[n // 2:] @ b])
    ksplit = a[:, :n // 2] @ b[:n // 2] + a[:, n // 2:] @ b[n // 2:]
    out.append({'n': n, 'elements': n * n, 'rows': int((rows != full).sum()), 'halves': int((halves != full).sum()), 'k_split': int((ksplit != full).sum())})
print(json.dumps(out))
`;

export async function bench(spawn: (id: number) => TensorPort, log: Log): Promise<Record<string, unknown>> {
  const task = findTask('tiny-lm');
  const dims = bigDims(task.dims);
  const inputs = makeInputs(task, dims, 200);
  const c = compile(task.gfl, dims);
  const t0 = performance.now();
  const single = evaluate(c, inputs)[task.output.name].data;
  const singleMs = performance.now() - t0;
  log(`tiny-lm at ${Object.entries(dims).map(([k, v]) => `${k}=${v}`).join(' ')}: ${c.ops} ops, one thread ${singleMs.toFixed(0)} ms`);
  const same = (a: Float32Array) => a.length === single.length && a.every((x, i) => Object.is(x, single[i]));
  const runs: Record<string, unknown>[] = [];
  const configs: { label: string; workers: number; crash?: boolean; lie?: boolean; spotChecks?: number }[] = [
    { label: '1 worker', workers: 1 }, { label: '2 workers', workers: 2 }, { label: '3 workers', workers: 3 }, { label: '4 workers', workers: 4 },
    { label: '3 workers, one killed', workers: 3, crash: true },
    { label: '3 workers, one returns 5% wrong, 2 spot checks', workers: 3, lie: true, spotChecks: 2 },
    { label: '3 workers, one returns 5% wrong, no spot checks', workers: 3, lie: true, spotChecks: 0 },
  ];
  for (const cfg of configs) {
    for (let rep = 0; rep < 3; rep++) {
      const { outputs, stats } = await runTensorVM({
        source: task.gfl, dims, inputs, workers: cfg.workers, spawn, grain: 64,
        crash: cfg.crash ? { worker: 0, afterGrains: 20 } : undefined,
        lie: cfg.lie ? { worker: 1, amount: 0.05 } : undefined,
        spotChecks: cfg.spotChecks, timeoutMs: 300_000,
      });
      const d = outputs[task.output.name].data;
      const wrong = d.reduce((s, x, i) => s + (Object.is(x, single[i]) ? 0 : 1), 0);
      const row = { config: cfg.label, rep, ms: stats.ms, sameBits: same(d), wrongElements: wrong, deaths: stats.deaths.length, deathReasons: stats.deaths.map((x) => `${x.worker}:${x.reason}@${x.at}`), redone: stats.redone, grains: stats.grains };
      runs.push(row);
      log(`${cfg.label} #${rep}: ${stats.ms} ms, ${wrong === 0 ? 'same bits' : `${wrong} elements differ`}, deaths ${row.deathReasons.join(' ') || 'none'}, ${stats.redone} redone`);
    }
  }
  const py = spawnSync(process.env.GFL_PYTHON ?? 'python3', ['-I', '-c', SPLIT_PY], { encoding: 'utf8' });
  const numpySplit = py.status === 0 ? JSON.parse(py.stdout) : { error: py.stderr };
  log(`NumPy matmul, elements whose bits change when the work is split: ${JSON.stringify(numpySplit)}`);
  return { dims, ops: c.ops, singleMs, cpus: availableParallelism(), runs, numpySplit };
}

function benchTable(r: { runs: { config: string; ms: number; sameBits: boolean; wrongElements: number; deaths: number; redone: number }[]; singleMs: number; numpySplit: { n: number; elements: number; rows: number; halves: number; k_split: number }[] }): string {
  const out = ['| run | median ms | same bits as one thread | wrong elements | deaths | grains redone |', '|---|---|---|---|---|---|'];
  out.push(`| one thread, no VM | ${r.singleMs.toFixed(0)} | | | | |`);
  for (const cfg of [...new Set(r.runs.map((x) => x.config))]) {
    const mine = r.runs.filter((x) => x.config === cfg);
    const ms = mine.map((x) => x.ms).sort((a, b) => a - b)[Math.floor(mine.length / 2)];
    out.push(`| ${cfg} | ${ms} | ${mine.filter((x) => x.sameBits).length}/${mine.length} | ${mine.map((x) => x.wrongElements).join(', ')} | ${mine.map((x) => x.deaths).join(', ')} | ${mine.map((x) => x.redone).join(', ')} |`);
  }
  if (Array.isArray(r.numpySplit)) {
    out.push('', '| NumPy matmul n x n | elements | one row at a time | two halves of rows | reduction split in two |', '|---|---|---|---|---|');
    for (const s of r.numpySplit) out.push(`| ${s.n} | ${s.elements} | ${s.rows} | ${s.halves} | ${s.k_split} |`);
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- command

export async function mlCommand(args: string[], log: Log, workerFile: string | undefined): Promise<number> {
  // --gpu (day 41): also grade GFL answers on the GPU, in a headless Chrome started on first use
  let runner: import('../gfl/browserGL').ShaderRunner | undefined;
  const gpu: JudgeOptions['gpu'] = args.includes('--gpu')
    ? async (prog, inputs) => { runner ??= await (await import('../gfl/browserGL')).ShaderRunner.launch(); return runner.tensors(prog, inputs); }
    : undefined;
  try {
    return await mlSub(args.filter((a) => a !== '--gpu'), log, workerFile, gpu);
  } finally {
    await runner?.close();
  }
}

async function mlSub(args: string[], log: Log, workerFile: string | undefined, gpu: JudgeOptions['gpu']): Promise<number> {
  const [sub, ...rest] = args;
  const spawn = (/* id */) => {
    if (!workerFile) throw new Error('no worker file to start VM workers from');
    return nodeTensorPort(workerFile);
  };
  if (!sub || sub === 'help') { log(ML_USAGE); return 0; }
  if (sub === 'tasks') {
    for (const t of ML_TASKS) log(`${t.id}: ${t.title}. Clauses: ${t.spec.map((c) => c.kind).join(', ')}`);
    return 0;
  }
  if (sub === 'judge') {
    const [id, file] = rest;
    if (!id || !file) throw new Error('judge needs a task and a solution file');
    const task = findTask(id);
    const v = await judgeML(task, answerFrom(file), { spawn, gpu });
    log(formatVerdict(v));
    return v.pass ? 0 : 1;
  }
  if (sub === 'check') {
    const { verdict, text } = await checkTrial(rest[0] ?? '.', spawn, gpu);
    log(text);
    return verdict.pass ? 0 : 1;
  }
  if (sub === 'adversary') {
    const { values } = parseArgs({ args: rest, options: { out: { type: 'string' }, check: { type: 'boolean' }, stacks: { type: 'string' } } });
    const tmp = join(values.out ? dirname(resolve(values.out)) : '.', '.ml-adversary');
    const stacks = (values.stacks ?? 'gfl,numpy').split(',').filter((x): x is 'gfl' | 'numpy' => x === 'gfl' || x === 'numpy');
    const made = !existsSync(tmp);
    const rows = await adversary(spawn, tmp, log, stacks, gpu);
    if (made) rmSync(tmp, { recursive: true, force: true }); // the answers' Python files, written for this run
    log(adversaryTable(rows));
    if (values.out) { mkdirSync(dirname(resolve(values.out)), { recursive: true }); writeFileSync(values.out, `${JSON.stringify(rows, null, 2)}\n`); }
    if (!values.check) return 0;
    // --check (day 38, for CI): the full spec accepts no wrong answer and rejects no right one
    const bad = rows.filter((r) => r.full !== r.right);
    log(bad.length ? `CHECK FAILED: ${bad.map((r) => `${r.task} ${r.variant} ${r.stack}`).join('; ')}` : 'CHECK OK: the full spec accepts every right answer and no wrong one.');
    return bad.length ? 1 : 0;
  }
  if (sub === 'setup') {
    const { values } = parseArgs({ args: rest, options: { run: { type: 'string' }, stack: { type: 'string' }, tasks: { type: 'string' }, cli: { type: 'string' } } });
    if (!values.run || (values.stack !== 'gfl' && values.stack !== 'numpy')) throw new Error('setup needs --run <dir> and --stack gfl|numpy');
    const tasks = values.tasks ? values.tasks.split(',').map(findTask) : ML_TASKS;
    const made = setupTrials(values.run, values.stack, tasks, values.cli ?? 'gfl ml');
    log(made.join('\n'));
    return 0;
  }
  if (sub === 'report') {
    const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { out: { type: 'string' } } });
    if (!positionals[0]) throw new Error('report needs a run folder');
    const text = report(positionals[0]);
    log(text);
    if (values.out) writeFileSync(values.out, `${text}\n`);
    return 0;
  }
  if (sub === 'bench') {
    const { values } = parseArgs({ args: rest, options: { out: { type: 'string' } } });
    const r = await bench(spawn, log);
    const table = benchTable(r as Parameters<typeof benchTable>[0]);
    log(table);
    if (values.out) {
      mkdirSync(values.out, { recursive: true });
      writeFileSync(join(values.out, 'results.json'), `${JSON.stringify(r, null, 2)}\n`);
      writeFileSync(join(values.out, 'report.md'), `${table}\n`);
    }
    return 0;
  }
  throw new Error(`Unknown ml command '${sub}'\n${ML_USAGE}`);
}
