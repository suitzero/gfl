import numpy as np


def solve(x, w1, c1, w2, c2):
    x = np.asarray(x, dtype=np.float32)
    w1 = np.asarray(w1, dtype=np.float32)
    c1 = np.asarray(c1, dtype=np.float32)
    w2 = np.asarray(w2, dtype=np.float32)
    c2 = np.asarray(c2, dtype=np.float32)
    u = x @ w1 + c1
    k = np.float32(0.7978845608)
    a = np.float32(0.044715)
    g = np.float32(0.5) * u * (np.float32(1.0) + np.tanh(k * (u + a * u * u * u)))
    y = g @ w2 + c2
    return y.astype(np.float32)
