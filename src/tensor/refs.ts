/**
 * Reference implementations for the ML tasks, written as plain float64 loops,
 * independently of the tensor language. The judge compares answers with these.
 */

export type Mat = Float64Array;
export type Ins = Record<string, { shape: number[]; data: ArrayLike<number> }>;

export function matmul(a: ArrayLike<number>, b: ArrayLike<number>, n: number, k: number, m: number): Mat {
  const out = new Float64Array(n * m);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    let s = 0;
    for (let t = 0; t < k; t++) s += a[i * k + t] * b[t * m + j];
    out[i * m + j] = s;
  }
  return out;
}

export function addRow(a: Mat, b: ArrayLike<number>, n: number, m: number): Mat {
  const out = new Float64Array(a.length);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) out[i * m + j] = a[i * m + j] + b[j];
  return out;
}

export function softmaxRows(a: ArrayLike<number>, n: number, m: number): Mat {
  const out = new Float64Array(n * m);
  for (let i = 0; i < n; i++) {
    let mx = -Infinity;
    for (let j = 0; j < m; j++) mx = Math.max(mx, a[i * m + j]);
    let s = 0;
    for (let j = 0; j < m; j++) { const e = mx === -Infinity ? 0 : Math.exp(a[i * m + j] - mx); out[i * m + j] = e; s += e; }
    for (let j = 0; j < m; j++) out[i * m + j] /= s;
  }
  return out;
}

export function layernorm(x: ArrayLike<number>, g: ArrayLike<number>, b: ArrayLike<number>, n: number, d: number, eps = 1e-5): Mat {
  const out = new Float64Array(n * d);
  for (let i = 0; i < n; i++) {
    let mean = 0;
    for (let j = 0; j < d; j++) mean += x[i * d + j];
    mean /= d;
    let v = 0;
    for (let j = 0; j < d; j++) v += (x[i * d + j] - mean) ** 2;
    v /= d;
    const r = 1 / Math.sqrt(v + eps);
    for (let j = 0; j < d; j++) out[i * d + j] = (x[i * d + j] - mean) * r * g[j] + b[j];
  }
  return out;
}

export const gelu = (v: number): number => 0.5 * v * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (v + 0.044715 * v * v * v)));

export function mlp(x: ArrayLike<number>, w1: ArrayLike<number>, b1: ArrayLike<number>, w2: ArrayLike<number>, b2: ArrayLike<number>, t: number, d: number, f: number): Mat {
  const h = addRow(matmul(x, w1, t, d, f), b1, t, f).map(gelu);
  return addRow(matmul(h, w2, t, f, d), b2, t, d);
}

/** Causal attention over `heads` heads; q, k, v are [T, H*E], head h uses columns h*E .. h*E+E-1. */
export function attention(q: ArrayLike<number>, k: ArrayLike<number>, v: ArrayLike<number>, t: number, heads: number, e: number, causal = true): Mat {
  const d = heads * e;
  const out = new Float64Array(t * d);
  const scale = 1 / Math.sqrt(e);
  for (let h = 0; h < heads; h++) {
    const s = new Float64Array(t * t);
    for (let i = 0; i < t; i++) for (let j = 0; j < t; j++) {
      if (causal && j > i) { s[i * t + j] = -Infinity; continue; }
      let acc = 0;
      for (let c = 0; c < e; c++) acc += q[i * d + h * e + c] * k[j * d + h * e + c];
      s[i * t + j] = acc * scale;
    }
    const p = softmaxRows(s, t, t);
    for (let i = 0; i < t; i++) for (let c = 0; c < e; c++) {
      let acc = 0;
      for (let j = 0; j < t; j++) acc += p[i * t + j] * v[j * d + h * e + c];
      out[i * d + h * e + c] = acc;
    }
  }
  return out;
}

/** A pre-norm transformer block: h = x + attn(ln1 x) wo; out = h + mlp(ln2 h). */
export function block(x: ArrayLike<number>, p: Ins, t: number, d: number, heads: number, e: number, f: number): Mat {
  const a = layernorm(x, p.g1.data, p.b1.data, t, d);
  const q = matmul(a, p.wq.data, t, d, d), k = matmul(a, p.wk.data, t, d, d), v = matmul(a, p.wv.data, t, d, d);
  const att = matmul(attention(q, k, v, t, heads, e), p.wo.data, t, d, d);
  const h = new Float64Array(t * d);
  for (let i = 0; i < h.length; i++) h[i] = x[i] + att[i];
  const m = mlp(layernorm(h, p.g2.data, p.b2.data, t, d), p.w1.data, p.c1.data, p.w2.data, p.c2.data, t, d, f);
  for (let i = 0; i < h.length; i++) h[i] += m[i];
  return h;
}

/** Token and position embeddings, one block, a final norm, and logits tied to the embedding. */
export function tinyLM(p: Ins, t: number, d: number, heads: number, e: number, f: number, vocab: number): Mat {
  const x = new Float64Array(t * d);
  for (let i = 0; i < t; i++) {
    const tok = p.tok.data[i];
    for (let j = 0; j < d; j++) x[i * d + j] = p.emb.data[tok * d + j] + p.pos.data[i * d + j];
  }
  const h = layernorm(block(x, p, t, d, heads, e, f), p.gf.data, p.bf.data, t, d);
  const out = new Float64Array(t * vocab);
  for (let i = 0; i < t; i++) for (let w = 0; w < vocab; w++) {
    let s = 0;
    for (let j = 0; j < d; j++) s += h[i * d + j] * p.emb.data[w * d + j];
    out[i * vocab + w] = s;
  }
  return out;
}
