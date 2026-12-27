import numpy as np


def solve(x, g, b):
    x64 = np.asarray(x, dtype=np.float64)
    g64 = np.asarray(g, dtype=np.float64)
    b64 = np.asarray(b, dtype=np.float64)
    mean = x64.mean(axis=-1, keepdims=True)
    centered = x64 - mean
    var = (centered * centered).mean(axis=-1, keepdims=True)
    y = centered / np.sqrt(var + 1e-5) * g64 + b64
    return y.astype(np.float32)
