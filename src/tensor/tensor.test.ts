import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseTensorProgram } from './lang';
import { compile, evaluate, runTensorProgram, TensorError } from './run';
import { ML_TASKS, findTask } from './tasks';
import { judgeML } from './judge';
import { makeInputs } from './inputs';
import { localTensorPort, runTensorVM } from './vm';
import { hardcoded } from './cli';

const m = (shape: number[], data: number[]) => ({ shape, data: Float32Array.from(data) });

describe('tensor fields', () => {
  it('compute a matrix product, a reduction and a macro', () => {
    const out = runTensorProgram(`
      (dim T 3) (dim D 2)
      (input x [T D]) (input w [D D])
      (define (dot a b i j) (sum [k D] (* (a i k) (b k j))))
      (tensor y [i T] [j D] (dot x w i j))
      (tensor top [i T] (max [k D] (y i k)))
      (output y top)`, { x: m([3, 2], [1, 2, 3, 4, 5, 6]), w: m([2, 2], [0, 1, 1, 0]) });
    expect(Array.from(out.y.data)).toEqual([2, 1, 4, 3, 6, 5]);
    expect(Array.from(out.top.data)).toEqual([2, 4, 6]);
  });

  it('rename a macro’s index so it cannot capture the caller’s', () => {
    const out = runTensorProgram(`
      (dim N 3)
      (input a [N])
      (define (total v) (sum [k N] (v k)))
      (tensor y [k N] (+ (a k) (total a)))
      (output y)`, { a: m([3], [1, 2, 3]) });
    expect(Array.from(out.y.data)).toEqual([7, 8, 9]);
  });

  it('use float32 and a fixed reduction order', () => {
    const out = runTensorProgram(`(dim N 3) (input a [N]) (tensor s (sum [k N] (a k))) (output s)`, { a: m([3], [1e8, 1, -1e8]) });
    expect(out.s.data[0]).toBe(0); // (1e8 + 1) rounds to 1e8 in float32
  });

  it('report names, arity and bounds', () => {
    expect(() => parseTensorProgram('(dim T 2) (tensor y [i T] (q i)) (output y)')).toThrow(/Unknown operation or array 'q'/);
    expect(() => parseTensorProgram('(dim T 2) (input x [T T]) (tensor y [i T] (x i)) (output y)')).toThrow(/has 2 indices, got 1/);
    expect(() => parseTensorProgram('(input x [T]) (output x)')).toThrow(/Unknown dim 'T'/);
    expect(() => runTensorProgram('(dim T 2) (input x [T]) (tensor y [i T] (x (+ i 1))) (output y)', { x: m([2], [1, 2]) })).toThrow(TensorError);
  });

  it('rebind dims and count operations', () => {
    const c = compile('(dim T 2) (dim D 3) (input x [T D]) (tensor s [i T] (sum [k D] (x i k))) (output s)', { D: 5 });
    expect(c.inputShapes.x).toEqual([2, 5]);
    expect(c.ops).toBe(2 * 5); // one add per term; reads are free
  });
});

describe('ML tasks', () => {
  for (const task of ML_TASKS) {
    it(`${task.id}: our GFL answer passes every clause but determinism`, async () => {
      const v = await judgeML(task, { stack: 'gfl', source: task.gfl }, { only: ['matches', 'held-out', 'sizes', 'stable', 'causal'] });
      expect(v.clauses.filter((c) => !c.pass)).toEqual([]);
      expect(v.pass).toBe(true);
    }, 60_000);
  }

  it('reference shapes and seeds are stable', () => {
    const t = findTask('softmax');
    const a = makeInputs(t, t.dims, 0), b = makeInputs(t, t.dims, 0), c = makeInputs(t, t.dims, 1);
    expect(a.x.data).toEqual(b.x.data);
    expect(a.x.data).not.toEqual(c.x.data);
    const y = t.reference(a, t.dims);
    for (let i = 0; i < 8; i++) expect(Array.from(y.slice(i * 24, i * 24 + 24)).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 10);
  });

  it('catch answers that are right only on the example', async () => {
    const only: ('matches' | 'held-out' | 'sizes' | 'stable' | 'causal')[] = ['matches', 'held-out', 'sizes', 'stable', 'causal'];
    const failed = async (id: string, source: string) =>
      (await judgeML(findTask(id), { stack: 'gfl', source }, { only })).clauses.filter((c) => !c.pass).map((c) => c.kind);
    expect(await failed('matmul', hardcoded(findTask('matmul'), 'gfl'))).toEqual(['held-out', 'sizes']);
    const wrong = (id: string, name: string) => findTask(id).wrong.find((w) => w.name === name)!.gfl!;
    expect(await failed('softmax', wrong('softmax', 'naive'))).toEqual(['stable']);
    expect(await failed('layernorm', wrong('layernorm', 'one-pass'))).toEqual(['stable']);
    expect(await failed('attention', wrong('attention', 'fixed-scale'))).toEqual(['sizes']);
    expect(await failed('attention', wrong('attention', 'no-mask'))).toContain('causal');
  }, 60_000);
});

describe('tensor VM', () => {
  const task = findTask('block');
  const inputs = makeInputs(task, task.dims, 5);
  const single = evaluate(compile(task.gfl), inputs).y.data;

  it('gives the same bits on any number of workers, and when one is killed', async () => {
    for (const workers of [1, 3]) {
      const { outputs } = await runTensorVM({ source: task.gfl, inputs, workers, spawn: () => localTensorPort(), grain: 8, timeoutMs: 30_000 });
      expect(outputs.y.data).toEqual(single);
    }
    const { outputs, stats } = await runTensorVM({
      source: task.gfl, inputs, workers: 3, spawn: () => localTensorPort(), grain: 8,
      crash: { worker: 0, afterGrains: 3 }, deadAfterMs: 150, timeoutMs: 30_000,
    });
    expect(stats.deaths.map((d) => d.reason)).toEqual(['silent']);
    expect(outputs.y.data).toEqual(single);
  }, 60_000);

  it('redoes a lying worker’s grains and everything computed from them', async () => {
    const { outputs, stats } = await runTensorVM({
      source: task.gfl, inputs, workers: 3, spawn: () => localTensorPort(), grain: 8,
      lie: { worker: 1, amount: 0.3 }, spotChecks: 4, timeoutMs: 30_000,
    });
    expect(stats.deaths.some((d) => d.reason === 'failed-check')).toBe(true);
    expect(outputs.y.data).toEqual(single);
  }, 60_000);
});

const hasNumpy = spawnSync('python3', ['-c', 'import numpy'], { encoding: 'utf8' }).status === 0;

describe.skipIf(!hasNumpy)('ML judge on NumPy answers', () => {
  it('grades our NumPy answers and catches a naive softmax', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gfl-ml-test-'));
    for (const id of ['softmax', 'attention']) {
      const task = findTask(id);
      const file = join(dir, `${id}.py`);
      writeFileSync(file, `import numpy as np\n\n${task.numpy}\n`);
      const v = await judgeML(task, { stack: 'numpy', file, source: task.numpy });
      expect(v.clauses.filter((c) => !c.pass)).toEqual([]);
    }
    const task = findTask('softmax');
    const naive = task.wrong.find((w) => w.name === 'naive')!.numpy!;
    const file = join(dir, 'naive.py');
    writeFileSync(file, `import numpy as np\n\n${naive}\n`);
    const v = await judgeML(task, { stack: 'numpy', file, source: naive }, { only: ['matches', 'stable'] });
    expect(v.clauses.map((c) => [c.kind, c.pass])).toEqual([['matches', true], ['stable', false]]);
  }, 60_000);
  it('faults: a retried shard keeps the bits, a skipped one does not (2026-12-31)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gfl-ml-test-'));
    const task = findTask('shard-ft');
    const grade = async (name: string, source: string) => {
      const file = join(dir, `${name}.py`);
      writeFileSync(file, `import numpy as np\n\n${source}\n`);
      return (await judgeML(task, { stack: 'numpy', file, source }, { only: ['faults'] })).clauses[0];
    };
    expect((await grade('answer', task.numpy)).pass).toBe(true);
    for (const w of ['skip-lost', 'no-retry', 'one-machine']) expect((await grade(w, task.wrong.find((x) => x.name === w)!.numpy!)).pass).toBe(false);
  }, 60_000);
});

describe('tensor programs compile to GLSL (day 39)', () => {
  it('one fragment shader per tensor, sampling what it reads', async () => {
    const { compileTensorGLSL } = await import('./glsl');
    const { ML_TASKS } = await import('./tasks');
    for (const task of ML_TASKS) {
      const g = compileTensorGLSL(task.gfl, task.dims);
      expect(g.passes.length).toBeGreaterThan(0);
      for (const p of g.passes) {
        expect(p.fragment).toMatch(/^#version 300 es/);
        expect(p.width * p.height).toBeGreaterThanOrEqual(p.size);
        p.reads.forEach((_, k) => expect(p.fragment).toContain(`uniform sampler2D u${k};`));
        expect(p.fragment).not.toMatch(/undefined|NaN/);
      }
    }
  });
});

describe('the gpu clause (day 41)', () => {
  it('is marked not checked without a GPU runner, and uses one when given', async () => {
    const { judgeML } = await import('./judge');
    const { ML_TASKS } = await import('./tasks');
    const task = ML_TASKS.find((t) => t.id === 'matmul')!;
    const none = await judgeML(task, { stack: 'gfl', source: task.gfl }, { only: ['gpu'] });
    expect(none.clauses).toEqual([expect.objectContaining({ kind: 'gpu', pass: true, skipped: true })]);
    // a stand-in GPU that adds 1 to every element must fail the clause
    const { evaluate, compile } = await import('./run');
    const off = await judgeML(task, { stack: 'gfl', source: task.gfl }, {
      only: ['gpu'],
      gpu: async (_prog, inputs) => {
        const vals = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { shape: [] as number[], data: v }]));
        const c = compile(task.gfl, task.dims);
        const shaped = Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, { shape: c.inputShapes[k], data: v.data }]));
        const y = evaluate(c, shaped)[task.output.name].data;
        return { [task.output.name]: y.map((x) => x + 1) };
      },
    });
    expect(off.clauses[0]).toEqual(expect.objectContaining({ kind: 'gpu', pass: false }));
  });
});

describe('blocks: tensors written once, used as a form (day 48)', () => {
  const ln = `(define (layernorm out in g b)
  (tensor mu [t T] (/ (sum [d D] (in t d)) D))
  (tensor var [t T] (/ (sum [d D] (* (- (in t d) (mu t)) (- (in t d) (mu t)))) D))
  (tensor out [t T] [d D] (+ (/ (* (- (in t d) (mu t)) (g d)) (sqrt (+ (var t) 1e-5))) (b d))))`;
  it('gives the same bits as the tensors written out', () => {
    const head = '(dim T 3) (dim D 4) (input x [T D]) (input g [D]) (input b [D]) (input g2 [D]) (input b2 [D])\n';
    const written = head + `(tensor mu [t T] (/ (sum [d D] (x t d)) D))
(tensor var [t T] (/ (sum [d D] (* (- (x t d) (mu t)) (- (x t d) (mu t)))) D))
(tensor a [t T] [d D] (+ (/ (* (- (x t d) (mu t)) (g d)) (sqrt (+ (var t) 1e-5))) (b d)))
(tensor mu2 [t T] (/ (sum [d D] (a t d)) D))
(tensor var2 [t T] (/ (sum [d D] (* (- (a t d) (mu2 t)) (- (a t d) (mu2 t)))) D))
(tensor y [t T] [d D] (+ (/ (* (- (a t d) (mu2 t)) (g2 d)) (sqrt (+ (var2 t) 1e-5))) (b2 d)))
(output y)`;
    const blocks = head + ln + '\n(layernorm a x g b)\n(layernorm y a g2 b2)\n(output y)';
    const v = (shape: number[], data: number[]) => ({ shape, data: Float32Array.from(data) });
    const inputs = { x: v([3, 4], Array.from({ length: 12 }, (_, i) => Math.sin(i))), g: v([4], [1, 2, 3, 4]), b: v([4], [0, 1, 0, 1]), g2: v([4], [1, 1, 2, 2]), b2: v([4], [0.5, 0, 0, 0]) };
    expect(Array.from(runTensorProgram(blocks, inputs).y.data)).toEqual(Array.from(runTensorProgram(written, inputs).y.data));
    expect(parseTensorProgram(blocks).tensors.map((t) => t.name)).toEqual(['a_mu', 'a_var', 'a', 'y_mu', 'y_var', 'y']);
  });
  it('says what is wrong with a call', () => {
    expect(() => parseTensorProgram('(dim T 3) (dim D 4) (input x [T D]) (input g [D]) (input b [D])\n' + ln + '\n(layernorm a x g)\n(output a)')).toThrow(/takes 4 arguments/);
  });
});

describe('long sums in blocks (split.ts)', () => {
  const src = '(dim N 3000) (dim R 3) (input x [R N]) (tensor s [r R] (sum [k N] (* (x r k) (x r k)))) (output s)';
  const x = new Float32Array(3 * 3000).map((_, i) => Math.sin(i * 0.37) * (1 + (i % 7)));
  const inputs = { x: { shape: [3, 3000], data: x } };
  it('adds each block of SUM_BLOCK terms going up, then the blocks', async () => {
    const { SUM_BLOCK } = await import('./split');
    const c = compile(src);
    expect(c.tensors.map((t) => t.name)).toEqual(['s_sum1', 's']);
    const got = evaluate(c, inputs).s.data;
    const f = Math.fround;
    for (let r = 0; r < 3; r++) {
      let total = 0;
      for (let b = 0; b * SUM_BLOCK < 3000; b++) {
        let part = 0;
        for (let j = 0; j < SUM_BLOCK; j++) { const k = b * SUM_BLOCK + j; part = f(part + (k < 3000 ? f(x[r * 3000 + k] * x[r * 3000 + k]) : 0)); }
        total = f(total + part);
      }
      expect(got[r]).toBe(total);
    }
  });
  it('shares one element’s sum between workers with the same bits', async () => {
    const single = evaluate(compile(src), inputs).s.data;
    for (const workers of [1, 3]) {
      const { outputs, stats } = await runTensorVM({ source: src, inputs, workers, spawn: () => localTensorPort(), grain: 1, timeoutMs: 30_000 });
      expect(outputs.s.data).toEqual(single);
      expect(stats.grains).toBeGreaterThan(3);
    }
  }, 60_000);
  it('leaves short sums as written', () => {
    const c = compile('(dim N 1024) (input x [N]) (tensor s (sum [k N] (x k))) (output s)');
    expect(c.tensors.map((t) => t.name)).toEqual(['s']);
  });
});

describe('long sums in blocks on the GPU', () => {
  it('compiles a block to a loop from its block index that stops at the total', async () => {
    const { compileTensorGLSL } = await import('./glsl');
    const g = compileTensorGLSL('(dim N 3000) (input x [N]) (tensor s (sum [k N] (x k))) (output s)');
    expect(g.passes.map((p) => p.name)).toEqual(['s_sum1', 's']);
    expect(g.passes[0].fragment).toMatch(/\* 1024;/);
    expect(g.passes[0].fragment).toContain(', 3000)');
    expect(g.passes[0].fragment).not.toContain('block#');
  });
});

describe('views (another shape of the same elements)', () => {
  const viewed = `(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
(view qh [T H E] q) (view kh [T H E] k) (view vh [T H E] v)
(tensor s [h H] [i T] [j T] (if (<= j i) (/ (sum [c E] (* (qh i h c) (kh j h c))) (sqrt E)) (- inf)))
(tensor m [h H] [i T] (max [j T] (s h i j)))
(tensor p [h H] [i T] [j T] (if (<= j i) (exp (- (s h i j) (m h i))) 0))
(tensor z [h H] [i T] (sum [j T] (p h i j)))
(tensor yh [i T] [h H] [c E] (/ (sum [j T] (* (p h i j) (vh j h c))) (z h i)))
(view y [T D] yh)
(output y)`;
  const written = `(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
(tensor s [h H] [i T] [j T] (if (<= j i) (/ (sum [c E] (* (q i (+ (* h E) c)) (k j (+ (* h E) c)))) (sqrt E)) (- inf)))
(tensor m [h H] [i T] (max [j T] (s h i j)))
(tensor p [h H] [i T] [j T] (if (<= j i) (exp (- (s h i j) (m h i))) 0))
(tensor z [h H] [i T] (sum [j T] (p h i j)))
(tensor y [i T] [d D] (/ (sum [j T] (* (p (floor (/ d E)) i j) (v j d))) (z (floor (/ d E)) i)))
(output y)`;
  const task = findTask('attention');
  it('reads through a view with the same bits as the index arithmetic written out', () => {
    for (const [dims, seed] of [[task.dims, 4], [{ ...task.dims, H: 4, E: 4 }, 5]] as const) {
      const inputs = makeInputs(task, dims, seed);
      expect(evaluate(compile(viewed, dims), inputs).y.data).toEqual(evaluate(compile(written, dims), inputs).y.data);
    }
  });
  it('says when a view and its array differ in size', () => {
    expect(() => compile('(dim T 4) (input x [T T]) (view y [T] x) (tensor z [i T] (y i)) (output z)')).toThrow(/View 'y' has 4 elements but 'x' has 16/);
  });
  it('compiles to GLSL', async () => {
    const { compileTensorGLSL } = await import('./glsl');
    expect(compileTensorGLSL(viewed, task.dims).passes.map((p) => p.name)).toEqual(['s', 'm', 'p', 'z', 'yh', 'y']);
  });
});

describe('tensor bodies compiled to JavaScript (jit.ts)', () => {
  it('give the closures\' bits on every task\'s programs, right and wrong', async () => {
    const { ML_TASKS } = await import('./tasks');
    const both = (src: string, dims: Record<string, number>, inputs: ReturnType<typeof makeInputs>) => {
      const jit = evaluate(compile(src, dims), inputs);
      process.env.GFL_TENSOR_CLOSURES = '1';
      try { return [jit, evaluate(compile(src, dims), inputs)]; } finally { delete process.env.GFL_TENSOR_CLOSURES; }
    };
    let checked = 0;
    for (const task of ML_TASKS) {
      const inputs = makeInputs(task, task.dims, 11);
      for (const src of [task.gfl, ...task.wrong.map((w) => w.gfl).filter((g): g is string => !!g)]) {
        let pair;
        try { pair = both(src, task.dims, inputs); } catch { continue; }
        const [a, b] = pair;
        for (const name of Object.keys(b)) {
          const ua = new Uint32Array(a[name].data.buffer), ub = new Uint32Array(b[name].data.buffer);
          expect(ua).toEqual(ub);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(15);
  }, 120_000);
  it('says which index is out of bounds, as before', () => {
    expect(() => runTensorProgram('(dim N 3) (input x [N]) (tensor y [i N] (x (+ i 1))) (output y)', { x: { shape: [3], data: new Float32Array(3) } })).toThrow(/Index 1 of 'x' is 3, outside 0..2 at line 1/);
  });
});
