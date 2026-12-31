import numpy as np

# Rows are cut into fixed blocks whose size does not depend on the number of
# shards. Each block's partial sum is computed the same way wherever it runs,
# and the coordinator adds the block sums in block order, so the bits never
# depend on how blocks are shared out or on which worker computes them.
BLOCK = 1024


def _block_sums(p, t, starts, block):
    out = []
    for s in starts:
        d = p[s:s + block].astype(np.float64) - t[s:s + block].astype(np.float64)
        sq = d * d
        acc = np.zeros(p.shape[1], dtype=np.float64)
        for r in range(sq.shape[0]):  # fixed sequential order inside a block
            acc = acc + sq[r]
        out.append(acc)
    return out


def _run_retry(run, f, *args):
    lost = getattr(run, "WorkerLost", None)
    while True:
        try:
            return run(f, *args)
        except Exception as e:
            if lost is not None and isinstance(e, lost):
                continue
            raise


def solve(p, t, shards, run):
    p = np.ascontiguousarray(p, dtype=np.float32)
    t = np.ascontiguousarray(t, dtype=np.float32)
    n, c = p.shape
    shards = max(1, int(shards))
    starts = list(range(0, n, BLOCK))
    nb = len(starts)

    # Give each shard a contiguous run of whole blocks.
    results = []
    for k in range(shards):
        lo = (nb * k) // shards
        hi = (nb * (k + 1)) // shards
        mine = starts[lo:hi]
        if not mine:
            results.append([])
            continue
        # Send the shard only its own rows; offsets are relative to them.
        r0 = mine[0]
        r1 = min(n, mine[-1] + BLOCK)
        rel = [s - r0 for s in mine]
        results.append(_run_retry(run, _block_sums, p[r0:r1], t[r0:r1], rel, BLOCK))

    total = np.zeros(c, dtype=np.float64)
    for part in results:  # block order
        for acc in part:
            total = total + acc
    if n > 0:
        total = total / n
    return total.astype(np.float32)
