import numpy as np


def _f(a):
    return np.asarray(a, dtype=np.float32)


def _layernorm(x, g, b):
    mean = np.mean(x, axis=-1, keepdims=True)
    d = x - mean
    var = np.mean(d * d, axis=-1, keepdims=True)
    return d / np.sqrt(var + np.float32(1e-5)) * g + b


def _gelu(u):
    k = np.float32(0.7978845608)
    a = np.float32(0.044715)
    return np.float32(0.5) * u * (np.float32(1.0) + np.tanh(k * (u + a * u * u * u)))


def solve(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads):
    x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2 = map(
        _f, (x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2)
    )
    T, D = x.shape
    H = int(heads)
    E = D // H

    a = _layernorm(x, g1, b1)
    q = a @ wq
    k = a @ wk
    v = a @ wv

    # [H T E]
    qh = q.reshape(T, H, E).transpose(1, 0, 2)
    kh = k.reshape(T, H, E).transpose(1, 0, 2)
    vh = v.reshape(T, H, E).transpose(1, 0, 2)

    scores = np.matmul(qh, kh.transpose(0, 2, 1)) * np.float32(1.0 / np.sqrt(E))
    mask = np.triu(np.ones((T, T), dtype=bool), k=1)
    scores = np.where(mask[None, :, :], np.float32(-np.inf), scores)
    m = np.max(scores, axis=-1, keepdims=True)
    e = np.exp(scores - m)
    p = e / np.sum(e, axis=-1, keepdims=True)
    oh = np.matmul(p.astype(np.float32), vh)  # [H T E]
    att = oh.transpose(1, 0, 2).reshape(T, D)

    h1 = x + att @ wo
    f = _gelu(_layernorm(h1, g2, b2) @ w1 + c1) @ w2 + c2
    y = h1 + f
    return y.astype(np.float32)
