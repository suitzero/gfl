/**
 * Runs a NumPy solution (`def solve(...)` in a .py file) on a batch of cases in
 * one Python process, passing float32 arrays exactly (little-endian bytes in
 * base64) both ways, so the judge grades NumPy and GFL answers the same way.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Values } from './run';

export interface PyCase { inputs: Values; extra: Record<string, number> }
export type PyResult = { ok: true; shape: number[]; data: Float32Array } | { ok: false; error: string };

const HARNESS = String.raw`
import sys, json, base64, inspect, importlib.util
import numpy as np
spec = importlib.util.spec_from_file_location('solution', sys.argv[1])
mod = importlib.util.module_from_spec(spec)
try:
    spec.loader.exec_module(mod)
    params = inspect.signature(mod.solve).parameters
    wild = any(p.kind == p.VAR_KEYWORD for p in params.values())
    load_error = None
except Exception as e:
    load_error = f'{type(e).__name__}: {e}'
req = json.load(sys.stdin)
out = []
for case in req['cases']:
    if load_error:
        out.append({'error': load_error}); continue
    try:
        kw = {}
        for name, v in case['inputs'].items():
            if wild or name in params:
                kw[name] = np.frombuffer(base64.b64decode(v['b64']), dtype='<f4').reshape(v['shape']).copy()
        for name, v in case['extra'].items():
            if wild or name in params:
                kw[name] = v
        y = np.ascontiguousarray(np.asarray(mod.solve(**kw), dtype=np.float32))
        out.append({'shape': list(y.shape), 'b64': base64.b64encode(y.astype('<f4').tobytes()).decode()})
    except Exception as e:
        out.append({'error': f'{type(e).__name__}: {e}'})
json.dump(out, sys.stdout)
`;

let harnessPath: string | null = null;

function b64(data: Float32Array): string {
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64');
}

function fromB64(text: string): Float32Array {
  const buf = Buffer.from(text, 'base64');
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return new Float32Array(copy.buffer);
}

/** Runs `solution` on every case. `threads` sets the BLAS thread count. */
export function runPython(solution: string, cases: PyCase[], { threads = 1, python = process.env.GFL_PYTHON ?? 'python3', timeoutMs = 120_000 } = {}): PyResult[] {
  if (!harnessPath) {
    harnessPath = join(mkdtempSync(join(tmpdir(), 'gfl-ml-')), 'harness.py');
    writeFileSync(harnessPath, HARNESS);
  }
  const payload = JSON.stringify({
    cases: cases.map((c) => ({
      inputs: Object.fromEntries(Object.entries(c.inputs).map(([k, v]) => [k, { shape: v.shape, b64: b64(Float32Array.from(v.data)) }])),
      extra: c.extra,
    })),
  });
  const t = String(threads);
  const res = spawnSync(python, ['-I', harnessPath, solution], {
    input: payload,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 1 << 28,
    env: { ...process.env, OPENBLAS_NUM_THREADS: t, OMP_NUM_THREADS: t, MKL_NUM_THREADS: t },
  });
  if (res.error || res.status !== 0) {
    const why = res.error?.message ?? (res.stderr || `exit ${res.status}`).trim().split('\n').slice(-3).join(' ');
    return cases.map(() => ({ ok: false, error: `python failed: ${why}` }));
  }
  const parsed = JSON.parse(res.stdout) as ({ shape: number[]; b64: string } | { error: string })[];
  return parsed.map((r) => ('error' in r ? { ok: false, error: r.error } : { ok: true, shape: r.shape, data: fromB64(r.b64) }));
}
