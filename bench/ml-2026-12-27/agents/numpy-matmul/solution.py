import numpy as np


def solve(x, w, heads):
    x = np.asarray(x, dtype=np.float32)
    w = np.asarray(w, dtype=np.float32)
    return np.matmul(x, w).astype(np.float32)
