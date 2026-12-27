import numpy as np


def _mm(a, b):
    # Plain einsum (no BLAS) keeps results bit-identical across thread counts.
    return np.einsum("ik,kj->ij", a, b)


def _layernorm(x, g, b, eps=1e-5):
    mean = x.mean(axis=-1, keepdims=True)
    c = x - mean
    var = (c * c).mean(axis=-1, keepdims=True)
    return c / np.sqrt(var + eps) * g + b


def _attention(q, k, v, H):
    T, D = q.shape
    E = D // H
    qh = q.reshape(T, H, E).transpose(1, 0, 2)
    kh = k.reshape(T, H, E).transpose(1, 0, 2)
    vh = v.reshape(T, H, E).transpose(1, 0, 2)
    s = np.einsum("hie,hje->hij", qh, kh) / np.sqrt(E)
    mask = np.triu(np.ones((T, T), dtype=bool), k=1)
    s = np.where(mask[None], -np.inf, s)
    s = s - s.max(axis=-1, keepdims=True)
    p = np.exp(s)
    p = p / p.sum(axis=-1, keepdims=True)
    o = np.einsum("hij,hje->hie", p, vh)
    return o.transpose(1, 0, 2).reshape(T, D)


def solve(tok, emb, pos, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, gf, bf, heads):
    f = lambda a: np.asarray(a, dtype=np.float64)
    emb, pos = f(emb), f(pos)
    g1, b1, wq, wk, wv, wo = f(g1), f(b1), f(wq), f(wk), f(wv), f(wo)
    g2, b2, w1, c1, w2, c2 = f(g2), f(b2), f(w1), f(c1), f(w2), f(c2)
    gf, bf = f(gf), f(bf)
    ids = np.rint(np.asarray(tok, dtype=np.float64)).astype(np.int64).reshape(-1)
    T = ids.shape[0]
    H = int(heads)

    x = emb[ids] + pos[:T]

    a = _layernorm(x, g1, b1)
    att = _attention(_mm(a, wq), _mm(a, wk), _mm(a, wv), H)
    x = x + _mm(att, wo)

    m = _layernorm(x, g2, b2)
    u = _mm(m, w1) + c1
    hid = 0.5 * u * (1.0 + np.tanh(np.sqrt(2.0 / np.pi) * (u + 0.044715 * u ** 3)))
    x = x + _mm(hid, w2) + c2

    y = _mm(_layernorm(x, gf, bf), emb.T)
    return y.astype(np.float32)
