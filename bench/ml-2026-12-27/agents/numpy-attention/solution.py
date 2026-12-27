import numpy as np


def solve(q, k, v, heads):
    q = np.asarray(q, dtype=np.float64)
    k = np.asarray(k, dtype=np.float64)
    v = np.asarray(v, dtype=np.float64)
    T, D = q.shape
    H = int(heads)
    E = D // H
    # [H, T, E]
    qh = q.reshape(T, H, E).transpose(1, 0, 2)
    kh = k.reshape(T, H, E).transpose(1, 0, 2)
    vh = v.reshape(T, H, E).transpose(1, 0, 2)
    # Plain einsum (no BLAS) keeps results bit-identical across thread counts.
    scores = np.einsum("hie,hje->hij", qh, kh) / np.sqrt(E)
    mask = np.triu(np.ones((T, T), dtype=bool), k=1)
    scores = np.where(mask[None, :, :], -np.inf, scores)
    scores = scores - scores.max(axis=-1, keepdims=True)
    p = np.exp(scores)
    p = p / p.sum(axis=-1, keepdims=True)
    out = np.einsum("hij,hje->hie", p, vh)
    y = out.transpose(1, 0, 2).reshape(T, D)
    return y.astype(np.float32)
