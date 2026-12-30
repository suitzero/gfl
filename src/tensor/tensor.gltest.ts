import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShaderRunner, runTensorGL } from '../gfl/browserGL';
import { compileTensorGLSL } from './glsl';
import { makeInputs } from './inputs';
import { compile, evaluate } from './run';
import { ML_TASKS } from './tasks';

let gl: ShaderRunner;
beforeAll(async () => { gl = await ShaderRunner.launch(); });
afterAll(() => gl?.close());

// Day 39: every ML task's reference answer, run on the GPU, against the interpreter.
describe('tensor programs on the GPU match the interpreter', () => {
  it.each(ML_TASKS.map((t) => [t.id, t] as const))('%s', async (_id, task) => {
    for (const [dims, seed] of [[task.dims, 0], [task.dims, 1]] as const) {
      const inputs = makeInputs(task, dims, seed);
      const want = evaluate(compile(task.gfl, dims), inputs);
      const got = await runTensorGL(gl, compileTensorGLSL(task.gfl, dims), Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, Float32Array.from(v.data)])));
      for (const name of Object.keys(want)) {
        const w = want[name].data, g = got[name] ?? Float32Array.from(inputs[name]?.data ?? []);
        expect(g.length).toBe(w.length);
        let worst = 0, same = 0;
        for (let i = 0; i < w.length; i++) { worst = Math.max(worst, Math.abs(g[i] - w[i]) / (1e-4 + 1e-4 * Math.abs(w[i]))); if (Object.is(g[i], w[i])) same++; }
        console.log(`${task.id} ${name} seed ${seed}: worst error ${worst.toFixed(3)} of the judge's tolerance; ${same} of ${w.length} elements the same bits`);
        expect(worst).toBeLessThanOrEqual(1);
      }
    }
  });
});
