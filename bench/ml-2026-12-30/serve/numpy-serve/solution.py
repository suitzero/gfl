import numpy as np


def _row(xr, w1, c1, w2, c2):
    # xr has shape [1, D]; every row goes through exactly the same shapes,
    # so its bits never depend on how many requests share the batch.
    f32 = np.float32
    u = xr @ w1 + c1
    inner = f32(0.7978845608) * (u + f32(0.044715) * (u * u * u))
    h = f32(0.5) * u * (f32(1.0) + np.tanh(inner))
    return h.astype(f32) @ w2 + c2


def solve(x, w1, c1, w2, c2):
    x = np.ascontiguousarray(x, dtype=np.float32)
    w1 = np.ascontiguousarray(w1, dtype=np.float32)
    c1 = np.ascontiguousarray(c1, dtype=np.float32)
    w2 = np.ascontiguousarray(w2, dtype=np.float32)
    c2 = np.ascontiguousarray(c2, dtype=np.float32)
    B = x.shape[0]
    V = w2.shape[1]
    y = np.empty((B, V), dtype=np.float32)
    for i in range(B):
        y[i] = _row(x[i:i + 1], w1, c1, w2, c2)[0]
    return y
