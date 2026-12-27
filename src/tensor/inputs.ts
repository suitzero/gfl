/** Seeded inputs for the ML tasks, drawn the same way for every stack. */
import type { InputSpec, MLTask } from './tasks';
import type { Values } from './run';

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shapeOf(names: string[], dims: Record<string, number>): number[] {
  return names.map((n) => {
    if (!(n in dims)) throw new Error(`No size for dim '${n}'`);
    return dims[n];
  });
}

function draw(spec: InputSpec, dims: Record<string, number>, next: () => number): Float32Array {
  const shape = shapeOf(spec.shape, dims);
  const n = shape.reduce((a, b) => a * b, 1);
  const out = new Float32Array(n);
  const normal = () => {
    const u = Math.max(next(), 1e-12), v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  for (let i = 0; i < n; i++) {
    switch (spec.init) {
      case 'normal': out[i] = normal(); break;
      case 'weight': out[i] = normal() / Math.sqrt(shape[0]); break;
      case 'gain': out[i] = 1 + 0.1 * normal(); break;
      case 'bias': out[i] = 0.1 * normal(); break;
      case 'tokens': out[i] = Math.floor(next() * dims.V); break;
    }
  }
  return out;
}

/** The task's inputs at `dims`, from `seed`. Seed 0 at the task's own dims is the example the agent sees. */
export function makeInputs(task: MLTask, dims: Record<string, number>, seed: number): Values {
  const next = rng(hashText(task.id) ^ Math.imul(seed + 1, 0x9e3779b1));
  const out: Values = {};
  for (const spec of task.inputs) out[spec.name] = { shape: shapeOf(spec.shape, dims), data: draw(spec, dims, next) };
  return out;
}

/**
 * The same inputs with every position after `cut` along the first axis redrawn
 * (for the arrays named), so a causal model must give the same rows up to `cut`.
 */
export function perturbAfter(task: MLTask, base: Values, names: string[], cut: number, dims: Record<string, number>, seed: number): Values {
  const fresh = makeInputs(task, dims, seed);
  const out: Values = { ...base };
  for (const name of names) {
    const b = base[name], f = fresh[name];
    const row = b.shape.slice(1).reduce((a, c) => a * c, 1);
    const data = Float32Array.from(b.data);
    for (let i = (cut + 1) * row; i < data.length; i++) data[i] = f.data[i];
    out[name] = { shape: b.shape, data };
  }
  return out;
}
