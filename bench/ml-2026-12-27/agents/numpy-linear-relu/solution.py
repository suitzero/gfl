import numpy as np


def solve(x, w, b, heads):
    x = np.asarray(x, dtype=np.float32)
    w = np.asarray(w, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    y = x @ w + b
    return np.maximum(y, 0).astype(np.float32)
