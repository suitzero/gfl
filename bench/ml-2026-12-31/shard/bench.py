import sys, time, importlib.util, numpy as np
spec = importlib.util.spec_from_file_location('a', '/tmp/shard_ref.py'); a = importlib.util.module_from_spec(spec); spec.loader.exec_module(a)
rng = np.random.default_rng(0)
N, C = 1_000_000, 4
p = rng.standard_normal((N, C), dtype=np.float32); t = rng.standard_normal((N, C), dtype=np.float32)
def naive(p, t, shards): return ((p - t) ** 2).sum(axis=0, dtype=np.float32) / np.float32(len(p))
for name, f in [('naive', naive), ('ours', a.solve)]:
    ts = []
    for _ in range(3):
        t0 = time.perf_counter(); y = f(p, t, 4); ts.append(time.perf_counter() - t0)
    print(name, f'{1000*sorted(ts)[1]:.0f} ms', y[:2])
