import numpy as np

# Rows are cut into fixed-size blocks that do not depend on the number of
# shards. Each block is summed in a fixed order; shards own whole blocks;
# block partials are combined in block order. So the bits never depend on
# how many workers shared the rows.
BLOCK = 256


def _block_sums(p, t, lo, hi):
    """Partial sums (float64, one [C] row per block) for blocks lo..hi-1."""
    n = p.shape[0]
    out = []
    for b in range(lo, hi):
        r0, r1 = b * BLOCK, min((b + 1) * BLOCK, n)
        d = p[r0:r1].astype(np.float64) - t[r0:r1].astype(np.float64)
        sq = d * d
        acc = np.zeros(p.shape[1], dtype=np.float64)
        for row in sq:  # fixed sequential order within a block
            acc = acc + row
        out.append(acc)
    return out


def solve(p, t, shards):
    p = np.asarray(p, dtype=np.float32)
    t = np.asarray(t, dtype=np.float32)
    n, c = p.shape
    shards = max(1, int(shards))
    if n == 0:
        return np.zeros(c, dtype=np.float32)
    nblocks = (n + BLOCK - 1) // BLOCK

    # Each worker gets a contiguous range of whole blocks.
    bounds = [(nblocks * s) // shards for s in range(shards + 1)]
    partials = []
    for s in range(shards):
        partials.extend(_block_sums(p, t, bounds[s], bounds[s + 1]))

    # Gather: combine block partials in block order (same for any shards).
    total = np.zeros(c, dtype=np.float64)
    for part in partials:
        total = total + part
    return (total / n).astype(np.float32)
