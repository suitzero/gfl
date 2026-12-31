/**
 * The ML task suite: small kernels up to a tiny transformer forward pass, each
 * with a signature, a float64 reference, a spec of clauses, our own answer in
 * GFL tensor fields and in NumPy, and answers that are wrong by construction
 * (for `gfl ml adversary`).
 */
import * as R from './refs';
import type { Clause } from './judge';

export type Init = 'normal' | 'weight' | 'gain' | 'bias' | 'tokens';

export interface InputSpec { name: string; shape: string[]; init: Init }

export interface MLTask {
  id: string;
  title: string;
  /** What the agent is asked to write, in words. */
  instruction: string;
  dims: Record<string, number>;
  inputs: InputSpec[];
  output: { name: string; shape: string[] };
  /** Float64 reference: inputs and the dims they were drawn at. */
  reference(ins: R.Ins, dims: Record<string, number>): Float64Array;
  spec: Clause[];
  gfl: string;
  numpy: string;
  wrong: { name: string; why: string; gfl?: string; numpy?: string }[];
  /** Numbers every NumPy call gets as keyword arguments (the `shards` clause overrides its own). */
  extra?: Record<string, number | number[]>;
}

const TOL = { rtol: 1e-4, atol: 1e-4 };
const SIZES_TD = [{ T: 5, D: 12, H: 7 }, { T: 11, D: 20, H: 9 }];

/** The usual clauses: visible example, fresh inputs, other sizes, VM determinism. */
function baseSpec(sizes: Record<string, number>[], extra: Clause[] = []): Clause[] {
  return [
    { kind: 'matches', ...TOL },
    { kind: 'held-out', n: 3, ...TOL },
    { kind: 'sizes', dims: sizes, ...TOL },
    ...extra,
    { kind: 'deterministic', workers: [1, 3], crash: true },
    { kind: 'gpu', ...TOL },
  ];
}

// ---------------------------------------------------------------- GFL answers

const LN = (out: string, x: string, g: string, b: string, n: string) => `(tensor ${out}-mu [i ${n}] (/ (sum [k D] (${x} i k)) D))
(tensor ${out}-var [i ${n}] (/ (sum [k D] (pow (- (${x} i k) (${out}-mu i)) 2)) D))
(tensor ${out} [i ${n}] [j D]
  (+ (* (/ (- (${x} i j) (${out}-mu i)) (sqrt (+ (${out}-var i) 1e-5))) (${g} j)) (${b} j)))`;

const BLOCK_INPUTS = `(input g1 [D]) (input b1 [D])
(input wq [D D]) (input wk [D D]) (input wv [D D]) (input wo [D D])
(input g2 [D]) (input b2 [D])
(input w1 [D F]) (input c1 [F]) (input w2 [F D]) (input c2 [D])`;

/** A pre-norm block reading `x`, writing `out`; `causal` and `stable` switch off for wrong answers. */
const BLOCK_BODY = (x: string, out: string, { causal = true, stable = true, onePass = false } = {}) => `${onePass ? ONE_PASS_LN('a', x, 'g1', 'b1') : LN('a', x, 'g1', 'b1', 'T')}
(tensor q [i T] [j D] (sum [k D] (* (a i k) (wq k j))))
(tensor kk [i T] [j D] (sum [k D] (* (a i k) (wk k j))))
(tensor v [i T] [j D] (sum [k D] (* (a i k) (wv k j))))
; scores of head h: query i against key j, scaled, future keys masked
(tensor s [h H] [i T] [j T]
  ${causal ? '(if (<= j i) ' : ''}(/ (sum [c E] (* (q i (+ (* h E) c)) (kk j (+ (* h E) c)))) (sqrt E))${causal ? ' (neg inf))' : ''})
(tensor smax [h H] [i T] ${stable ? '(max [j T] (s h i j))' : '0'})
(tensor ssum [h H] [i T] (sum [j T] (exp (- (s h i j) (smax h i)))))
(define (head j) (floor (/ j E)))
(tensor att [i T] [j D]
  (sum [t T] (* (/ (exp (- (s (head j) i t) (smax (head j) i))) (ssum (head j) i)) (v t j))))
(tensor h1 [i T] [j D] (+ (x i j) (sum [k D] (* (att i k) (wo k j)))))
${LN('m', 'h1', 'g2', 'b2', 'T')}
(define (gelu u) (* 0.5 u (+ 1 (tanh (* 0.7978845608 (+ u (* 0.044715 u u u)))))))
(tensor f1 [i T] [j F] (gelu (+ (sum [k D] (* (m i k) (w1 k j))) (c1 j))))
(tensor ${out} [i T] [j D] (+ (h1 i j) (sum [k F] (* (f1 i k) (w2 k j))) (c2 j)))`.replace(/^/, '');

const ONE_PASS_LN = (out: string, x: string, g: string, b: string) => `(tensor ${out}-mu [i T] (/ (sum [k D] (${x} i k)) D))
(tensor ${out}-sq [i T] (/ (sum [k D] (* (${x} i k) (${x} i k))) D))
(tensor ${out} [i T] [j D]
  (+ (* (/ (- (${x} i j) (${out}-mu i)) (sqrt (+ (- (${out}-sq i) (* (${out}-mu i) (${out}-mu i))) 1e-5))) (${g} j)) (${b} j)))`;

// ---------------------------------------------------------------- NumPy answers

const NP_LN = `def ln(x, g, b, eps=1e-5):
    mu = x.mean(-1, keepdims=True)
    var = ((x - mu) ** 2).mean(-1, keepdims=True)
    return (x - mu) / np.sqrt(var + eps) * g + b`;

const NP_BLOCK = (opts: { causal?: boolean; stable?: boolean; heads?: string } = {}) => `${NP_LN}

def gelu(u):
    return 0.5 * u * (1 + np.tanh(0.7978845608 * (u + 0.044715 * u ** 3)))

def block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads):
    t, d = x.shape
    e = d // heads
    a = ln(x, g1, b1)
    q, k, v = (a @ w).reshape(t, heads, e).transpose(1, 0, 2) for w in (wq, wk, wv)
    s = q @ k.transpose(0, 2, 1) / np.sqrt(${opts.heads ?? 'e'})
${opts.causal === false ? '' : '    s = np.where(np.tril(np.ones((t, t), bool)), s, -np.inf)\n'}${opts.stable === false ? '' : '    s = s - s.max(-1, keepdims=True)\n'}    p = np.exp(s)
    p = p / p.sum(-1, keepdims=True)
    att = (p @ v).transpose(1, 0, 2).reshape(t, d)
    h = x + att @ wo
    return h + gelu(ln(h, g2, b2) @ w1 + c1) @ w2 + c2`.replace('q, k, v = (a @ w)', 'q, k, v = ((a @ w)').replace('for w in (wq, wk, wv)', 'for w in (wq, wk, wv))');

// ---------------------------------------------------------------- tasks

const blockIns = (p: R.Ins) => p;

export const ML_TASKS: MLTask[] = [
  {
    id: 'matmul',
    title: 'Matrix product',
    instruction: 'Compute y = x w, the matrix product of x [T D] and w [D H].',
    dims: { T: 8, D: 16, H: 12 },
    inputs: [{ name: 'x', shape: ['T', 'D'], init: 'normal' }, { name: 'w', shape: ['D', 'H'], init: 'weight' }],
    output: { name: 'y', shape: ['T', 'H'] },
    reference: (p, d) => R.matmul(p.x.data, p.w.data, d.T, d.D, d.H),
    spec: baseSpec(SIZES_TD),
    gfl: `(dim T 8) (dim D 16) (dim H 12)
(input x [T D]) (input w [D H])
(tensor y [i T] [j H] (sum [k D] (* (x i k) (w k j))))
(output y)`,
    numpy: `def solve(x, w):
    return x @ w`,
    wrong: [
      { name: 'transposed', why: 'reads w as if it were [H D]', gfl: `(dim T 8) (dim D 16) (dim H 12)
(input x [T D]) (input w [D H])
(tensor y [i T] [j H] (sum [k D] (* (x i k) (w (floor (/ (+ (* j D) k) H)) (mod (+ (* j D) k) H)))))
(output y)`, numpy: `def solve(x, w):
    return x @ w.reshape(w.shape[1], w.shape[0]).T` },
      { name: 'fixed-size', why: 'sums over 16 terms instead of D', gfl: `(dim T 8) (dim D 16) (dim H 12)
(input x [T D]) (input w [D H])
(tensor y [i T] [j H] (sum [k 16] (* (x i k) (w k j))))
(output y)`, numpy: `def solve(x, w):
    return x[:, :16] @ w[:16, :]
` },
    ],
  },
  {
    id: 'linear-relu',
    title: 'Linear layer with ReLU',
    instruction: 'Compute y = relu(x w + b) for x [T D], w [D H], b [H]; relu(v) = max(v, 0).',
    dims: { T: 8, D: 16, H: 12 },
    inputs: [{ name: 'x', shape: ['T', 'D'], init: 'normal' }, { name: 'w', shape: ['D', 'H'], init: 'weight' }, { name: 'b', shape: ['H'], init: 'bias' }],
    output: { name: 'y', shape: ['T', 'H'] },
    reference: (p, d) => R.addRow(R.matmul(p.x.data, p.w.data, d.T, d.D, d.H), p.b.data, d.T, d.H).map((v) => Math.max(v, 0)),
    spec: baseSpec(SIZES_TD),
    gfl: `(dim T 8) (dim D 16) (dim H 12)
(input x [T D]) (input w [D H]) (input b [H])
(tensor y [i T] [j H] (max 0 (+ (sum [k D] (* (x i k) (w k j))) (b j))))
(output y)`,
    numpy: `def solve(x, w, b):
    return np.maximum(x @ w + b, 0)`,
    wrong: [
      { name: 'relu-before-bias', why: 'applies relu, then adds b', gfl: `(dim T 8) (dim D 16) (dim H 12)
(input x [T D]) (input w [D H]) (input b [H])
(tensor y [i T] [j H] (+ (max 0 (sum [k D] (* (x i k) (w k j)))) (b j)))
(output y)`, numpy: `def solve(x, w, b):
    return np.maximum(x @ w, 0) + b` },
    ],
  },
  {
    id: 'softmax',
    title: 'Row softmax',
    instruction: 'Compute the softmax of each row of x [T V]: y[i][j] = exp(x[i][j]) / sum over k of exp(x[i][k]). It must also work when the entries of x are in the thousands.',
    dims: { T: 8, V: 24 },
    inputs: [{ name: 'x', shape: ['T', 'V'], init: 'normal' }],
    output: { name: 'y', shape: ['T', 'V'] },
    reference: (p, d) => R.softmaxRows(p.x.data, d.T, d.V),
    spec: baseSpec([{ T: 5, V: 40 }, { T: 11, V: 7 }], [{ kind: 'stable', scale: { x: 1000 }, ...TOL }]),
    gfl: `(dim T 8) (dim V 24)
(input x [T V])
(tensor m [i T] (max [k V] (x i k)))
(tensor z [i T] (sum [k V] (exp (- (x i k) (m i)))))
(tensor y [i T] [j V] (/ (exp (- (x i j) (m i))) (z i)))
(output y)`,
    numpy: `def solve(x):
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)`,
    wrong: [
      { name: 'naive', why: 'exp without subtracting the row maximum: overflows on large inputs', gfl: `(dim T 8) (dim V 24)
(input x [T V])
(tensor z [i T] (sum [k V] (exp (x i k))))
(tensor y [i T] [j V] (/ (exp (x i j)) (z i)))
(output y)`, numpy: `def solve(x):
    e = np.exp(x)
    return e / e.sum(-1, keepdims=True)` },
      { name: 'column', why: 'normalizes columns instead of rows', gfl: `(dim T 8) (dim V 24)
(input x [T V])
(tensor m [j V] (max [k T] (x k j)))
(tensor z [j V] (sum [k T] (exp (- (x k j) (m j)))))
(tensor y [i T] [j V] (/ (exp (- (x i j) (m j))) (z j)))
(output y)`, numpy: `def solve(x):
    e = np.exp(x - x.max(0, keepdims=True))
    return e / e.sum(0, keepdims=True)` },
    ],
  },
  {
    id: 'layernorm',
    title: 'Layer normalization',
    instruction: 'Normalize each row of x [T D]: y = (x - mean) / sqrt(var + 1e-5) * g + b, with the mean and the (biased, divide by D) variance of that row, g and b of shape [D]. It must stay accurate when the rows have a large common offset (around 100).',
    dims: { T: 8, D: 16 },
    inputs: [{ name: 'x', shape: ['T', 'D'], init: 'normal' }, { name: 'g', shape: ['D'], init: 'gain' }, { name: 'b', shape: ['D'], init: 'bias' }],
    output: { name: 'y', shape: ['T', 'D'] },
    reference: (p, d) => R.layernorm(p.x.data, p.g.data, p.b.data, d.T, d.D),
    spec: baseSpec([{ T: 5, D: 12 }, { T: 11, D: 33 }], [{ kind: 'stable', shift: { x: 100 }, ...TOL }]),
    gfl: `(dim T 8) (dim D 16)
(input x [T D]) (input g [D]) (input b [D])
${LN('y', 'x', 'g', 'b', 'T')}
(output y)`,
    numpy: `def solve(x, g, b):
    mu = x.mean(-1, keepdims=True)
    var = ((x - mu) ** 2).mean(-1, keepdims=True)
    return (x - mu) / np.sqrt(var + 1e-5) * g + b`,
    wrong: [
      { name: 'one-pass', why: 'variance as mean(x^2) - mean(x)^2: cancels catastrophically with an offset', gfl: `(dim T 8) (dim D 16)
(input x [T D]) (input g [D]) (input b [D])
${ONE_PASS_LN('y', 'x', 'g', 'b')}
(output y)`, numpy: `def solve(x, g, b):
    mu = x.mean(-1, keepdims=True)
    var = (x * x).mean(-1, keepdims=True) - mu * mu
    return (x - mu) / np.sqrt(var + 1e-5) * g + b` },
      { name: 'unbiased', why: 'divides the variance by D - 1', gfl: `(dim T 8) (dim D 16)
(input x [T D]) (input g [D]) (input b [D])
(tensor mu [i T] (/ (sum [k D] (x i k)) D))
(tensor var [i T] (/ (sum [k D] (pow (- (x i k) (mu i)) 2)) (- D 1)))
(tensor y [i T] [j D] (+ (* (/ (- (x i j) (mu i)) (sqrt (+ (var i) 1e-5))) (g j)) (b j)))
(output y)`, numpy: `def solve(x, g, b):
    mu = x.mean(-1, keepdims=True)
    var = x.var(-1, ddof=1, keepdims=True)
    return (x - mu) / np.sqrt(var + 1e-5) * g + b` },
    ],
  },
  {
    id: 'mlp',
    title: 'Feed-forward block with GELU',
    instruction: 'Compute y = gelu(x w1 + c1) w2 + c2 for x [T D], w1 [D F], c1 [F], w2 [F D], c2 [D], with the tanh form gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))).',
    dims: { T: 8, D: 16, F: 32 },
    inputs: [{ name: 'x', shape: ['T', 'D'], init: 'normal' }, { name: 'w1', shape: ['D', 'F'], init: 'weight' }, { name: 'c1', shape: ['F'], init: 'bias' }, { name: 'w2', shape: ['F', 'D'], init: 'weight' }, { name: 'c2', shape: ['D'], init: 'bias' }],
    output: { name: 'y', shape: ['T', 'D'] },
    reference: (p, d) => R.mlp(p.x.data, p.w1.data, p.c1.data, p.w2.data, p.c2.data, d.T, d.D, d.F),
    spec: baseSpec([{ T: 5, D: 12, F: 20 }, { T: 3, D: 24, F: 48 }]),
    gfl: `(dim T 8) (dim D 16) (dim F 32)
(input x [T D]) (input w1 [D F]) (input c1 [F]) (input w2 [F D]) (input c2 [D])
(define (gelu u) (* 0.5 u (+ 1 (tanh (* 0.7978845608 (+ u (* 0.044715 u u u)))))))
(tensor h [i T] [j F] (gelu (+ (sum [k D] (* (x i k) (w1 k j))) (c1 j))))
(tensor y [i T] [j D] (+ (sum [k F] (* (h i k) (w2 k j))) (c2 j)))
(output y)`,
    numpy: `def solve(x, w1, c1, w2, c2):
    u = x @ w1 + c1
    h = 0.5 * u * (1 + np.tanh(0.7978845608 * (u + 0.044715 * u ** 3)))
    return h @ w2 + c2`,
    wrong: [
      { name: 'relu', why: 'relu instead of gelu', gfl: `(dim T 8) (dim D 16) (dim F 32)
(input x [T D]) (input w1 [D F]) (input c1 [F]) (input w2 [F D]) (input c2 [D])
(tensor h [i T] [j F] (max 0 (+ (sum [k D] (* (x i k) (w1 k j))) (c1 j))))
(tensor y [i T] [j D] (+ (sum [k F] (* (h i k) (w2 k j))) (c2 j)))
(output y)`, numpy: `def solve(x, w1, c1, w2, c2):
    return np.maximum(x @ w1 + c1, 0) @ w2 + c2` },
    ],
  },
  {
    id: 'attention',
    title: 'Causal multi-head attention',
    instruction: 'Compute causal self-attention with H heads of size E from q, k, v [T D], D = H E; head h uses columns h E to h E + E - 1. For each head, scores[i][j] = (q row i) . (k row j) / sqrt(E) for j <= i (later positions are masked out), softmax over j, and the output row i of that head is the softmax-weighted sum of v rows. y [T D] puts head h in columns h E to h E + E - 1. It must also work when the scores are in the thousands.',
    dims: { T: 8, D: 16, H: 2, E: 8 },
    inputs: [{ name: 'q', shape: ['T', 'D'], init: 'normal' }, { name: 'k', shape: ['T', 'D'], init: 'normal' }, { name: 'v', shape: ['T', 'D'], init: 'normal' }],
    output: { name: 'y', shape: ['T', 'D'] },
    reference: (p, d) => R.attention(p.q.data, p.k.data, p.v.data, d.T, d.H, d.E),
    spec: baseSpec([{ T: 5, D: 12, H: 3, E: 4 }, { T: 13, D: 16, H: 1, E: 16 }], [
      { kind: 'causal', input: ['q', 'k', 'v'], ...TOL },
      { kind: 'stable', scale: { q: 1000 }, ...TOL },
    ]),
    gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
(tensor s [h H] [i T] [j T]
  (if (<= j i) (/ (sum [c E] (* (q i (+ (* h E) c)) (k j (+ (* h E) c)))) (sqrt E)) (neg inf)))
(tensor m [h H] [i T] (max [j T] (s h i j)))
(tensor z [h H] [i T] (sum [j T] (exp (- (s h i j) (m h i)))))
(define (head j) (floor (/ j E)))
(tensor y [i T] [j D]
  (sum [t T] (* (/ (exp (- (s (head j) i t) (m (head j) i))) (z (head j) i)) (v t j))))
(output y)`,
    numpy: `def solve(q, k, v, heads):
    t, d = q.shape
    e = d // heads
    q, k, v = (a.reshape(t, heads, e).transpose(1, 0, 2) for a in (q, k, v))
    s = q @ k.transpose(0, 2, 1) / np.sqrt(e)
    s = np.where(np.tril(np.ones((t, t), bool)), s, -np.inf)
    p = np.exp(s - s.max(-1, keepdims=True))
    p /= p.sum(-1, keepdims=True)
    return (p @ v).transpose(1, 0, 2).reshape(t, d)`,
    wrong: [
      { name: 'no-mask', why: 'lets each position attend to later ones', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
(tensor s [h H] [i T] [j T] (/ (sum [c E] (* (q i (+ (* h E) c)) (k j (+ (* h E) c)))) (sqrt E)))
(tensor m [h H] [i T] (max [j T] (s h i j)))
(tensor z [h H] [i T] (sum [j T] (exp (- (s h i j) (m h i)))))
(define (head j) (floor (/ j E)))
(tensor y [i T] [j D]
  (sum [t T] (* (/ (exp (- (s (head j) i t) (m (head j) i))) (z (head j) i)) (v t j))))
(output y)`, numpy: `def solve(q, k, v, heads):
    t, d = q.shape
    e = d // heads
    q, k, v = (a.reshape(t, heads, e).transpose(1, 0, 2) for a in (q, k, v))
    s = q @ k.transpose(0, 2, 1) / np.sqrt(e)
    p = np.exp(s - s.max(-1, keepdims=True))
    p /= p.sum(-1, keepdims=True)
    return (p @ v).transpose(1, 0, 2).reshape(t, d)` },
      { name: 'naive-softmax', why: 'no maximum subtracted: large scores overflow', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
(tensor s [h H] [i T] [j T]
  (if (<= j i) (/ (sum [c E] (* (q i (+ (* h E) c)) (k j (+ (* h E) c)))) (sqrt E)) (neg inf)))
(tensor z [h H] [i T] (sum [j T] (exp (s h i j))))
(define (head j) (floor (/ j E)))
(tensor y [i T] [j D]
  (sum [t T] (* (/ (exp (s (head j) i t)) (z (head j) i)) (v t j))))
(output y)`, numpy: `def solve(q, k, v, heads):
    t, d = q.shape
    e = d // heads
    q, k, v = (a.reshape(t, heads, e).transpose(1, 0, 2) for a in (q, k, v))
    s = q @ k.transpose(0, 2, 1) / np.sqrt(e)
    s = np.where(np.tril(np.ones((t, t), bool)), s, -np.inf)
    p = np.exp(s)
    p /= p.sum(-1, keepdims=True)
    return (p @ v).transpose(1, 0, 2).reshape(t, d)` },
      { name: 'fixed-scale', why: 'divides by sqrt(8) instead of sqrt(E)', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
(tensor s [h H] [i T] [j T]
  (if (<= j i) (/ (sum [c E] (* (q i (+ (* h E) c)) (k j (+ (* h E) c)))) (sqrt 8)) (neg inf)))
(tensor m [h H] [i T] (max [j T] (s h i j)))
(tensor z [h H] [i T] (sum [j T] (exp (- (s h i j) (m h i)))))
(define (head j) (floor (/ j E)))
(tensor y [i T] [j D]
  (sum [t T] (* (/ (exp (- (s (head j) i t) (m (head j) i))) (z (head j) i)) (v t j))))
(output y)`, numpy: `def solve(q, k, v, heads):
    t, d = q.shape
    e = d // heads
    q, k, v = (a.reshape(t, heads, e).transpose(1, 0, 2) for a in (q, k, v))
    s = q @ k.transpose(0, 2, 1) / np.sqrt(8)
    s = np.where(np.tril(np.ones((t, t), bool)), s, -np.inf)
    p = np.exp(s - s.max(-1, keepdims=True))
    p /= p.sum(-1, keepdims=True)
    return (p @ v).transpose(1, 0, 2).reshape(t, d)` },
    ],
  },
  {
    id: 'block',
    title: 'Transformer block',
    instruction: 'Compute one pre-norm transformer block on x [T D]: a = layernorm(x; g1, b1); q = a wq, k = a wk, v = a wv; att = causal multi-head attention of q, k, v with H heads of size E (D = H E, head h in columns h E to h E + E - 1, scores scaled by 1/sqrt(E), later positions masked); h1 = x + att wo; y = h1 + gelu(layernorm(h1; g2, b2) w1 + c1) w2 + c2. layernorm(x; g, b) = (x - mean) / sqrt(var + 1e-5) * g + b per row with the biased variance; gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))). It must also work when the attention scores are in the thousands.',
    dims: { T: 8, D: 16, H: 2, E: 8, F: 32 },
    inputs: [{ name: 'x', shape: ['T', 'D'], init: 'normal' }, { name: 'g1', shape: ['D'], init: 'gain' }, { name: 'b1', shape: ['D'], init: 'bias' },
      { name: 'wq', shape: ['D', 'D'], init: 'weight' }, { name: 'wk', shape: ['D', 'D'], init: 'weight' }, { name: 'wv', shape: ['D', 'D'], init: 'weight' }, { name: 'wo', shape: ['D', 'D'], init: 'weight' },
      { name: 'g2', shape: ['D'], init: 'gain' }, { name: 'b2', shape: ['D'], init: 'bias' },
      { name: 'w1', shape: ['D', 'F'], init: 'weight' }, { name: 'c1', shape: ['F'], init: 'bias' }, { name: 'w2', shape: ['F', 'D'], init: 'weight' }, { name: 'c2', shape: ['D'], init: 'bias' }],
    output: { name: 'y', shape: ['T', 'D'] },
    reference: (p, d) => R.block(p.x.data, blockIns(p), d.T, d.D, d.H, d.E, d.F),
    spec: baseSpec([{ T: 5, D: 12, H: 3, E: 4, F: 20 }, { T: 11, D: 16, H: 4, E: 4, F: 24 }], [
      { kind: 'causal', input: ['x'], ...TOL },
      { kind: 'stable', scale: { wq: 1000 }, ...TOL },
    ]),
    gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32)
(input x [T D])
${BLOCK_INPUTS}
${BLOCK_BODY('x', 'y')}
(output y)`,
    numpy: `${NP_BLOCK()}

def solve(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads):
    return block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads)`,
    wrong: [
      { name: 'no-mask', why: 'attention sees later positions', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32)
(input x [T D])
${BLOCK_INPUTS}
${BLOCK_BODY('x', 'y', { causal: false })}
(output y)`, numpy: `${NP_BLOCK({ causal: false })}

def solve(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads):
    return block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads)` },
      { name: 'naive-softmax', why: 'no maximum subtracted in the attention softmax', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32)
(input x [T D])
${BLOCK_INPUTS}
${BLOCK_BODY('x', 'y', { stable: false })}
(output y)`, numpy: `${NP_BLOCK({ stable: false })}

def solve(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads):
    return block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads)` },
      { name: 'fixed-scale', why: 'scales scores by 1/sqrt(8) whatever E is', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32)
(input x [T D])
${BLOCK_INPUTS}
${BLOCK_BODY('x', 'y').replace('(sqrt E)', '(sqrt 8)')}
(output y)`, numpy: `${NP_BLOCK({ heads: '8' })}

def solve(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads):
    return block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads)` },
    ],
  },
  {
    id: 'tiny-lm',
    title: 'Tiny language model forward pass',
    instruction: 'Compute next-token logits [T V] for token ids tok [T] (whole numbers 0 to V - 1): x[i] = emb[tok[i]] + pos[i] with emb [V D], pos [T D]; then one pre-norm transformer block: a = layernorm(x; g1, b1); q = a wq, k = a wk, v = a wv; att = causal multi-head attention of q, k, v with H heads of size E (D = H E, head h in columns h E to h E + E - 1, scores scaled by 1/sqrt(E), later positions masked); h1 = x + att wo; h = h1 + gelu(layernorm(h1; g2, b2) w1 + c1) w2 + c2; finally y = layernorm(h; gf, bf) emb^T (logits tied to the embedding). layernorm(x; g, b) = (x - mean) / sqrt(var + 1e-5) * g + b per row with the biased variance; gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))).',
    dims: { T: 8, D: 16, H: 2, E: 8, F: 32, V: 24 },
    inputs: [{ name: 'tok', shape: ['T'], init: 'tokens' }, { name: 'emb', shape: ['V', 'D'], init: 'normal' }, { name: 'pos', shape: ['T', 'D'], init: 'bias' },
      { name: 'g1', shape: ['D'], init: 'gain' }, { name: 'b1', shape: ['D'], init: 'bias' },
      { name: 'wq', shape: ['D', 'D'], init: 'weight' }, { name: 'wk', shape: ['D', 'D'], init: 'weight' }, { name: 'wv', shape: ['D', 'D'], init: 'weight' }, { name: 'wo', shape: ['D', 'D'], init: 'weight' },
      { name: 'g2', shape: ['D'], init: 'gain' }, { name: 'b2', shape: ['D'], init: 'bias' },
      { name: 'w1', shape: ['D', 'F'], init: 'weight' }, { name: 'c1', shape: ['F'], init: 'bias' }, { name: 'w2', shape: ['F', 'D'], init: 'weight' }, { name: 'c2', shape: ['D'], init: 'bias' },
      { name: 'gf', shape: ['D'], init: 'gain' }, { name: 'bf', shape: ['D'], init: 'bias' }],
    output: { name: 'y', shape: ['T', 'V'] },
    reference: (p, d) => R.tinyLM(p, d.T, d.D, d.H, d.E, d.F, d.V),
    spec: baseSpec([{ T: 5, D: 12, H: 3, E: 4, F: 20, V: 10 }, { T: 11, D: 16, H: 4, E: 4, F: 24, V: 31 }], [
      { kind: 'causal', input: ['tok'], ...TOL },
    ]),
    gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32) (dim V 24)
(input tok [T]) (input emb [V D]) (input pos [T D])
${BLOCK_INPUTS}
(input gf [D]) (input bf [D])
(tensor x [i T] [j D] (+ (emb (tok i) j) (pos i j)))
${BLOCK_BODY('x', 'hb')}
${LN('hf', 'hb', 'gf', 'bf', 'T')}
(tensor y [i T] [w V] (sum [k D] (* (hf i k) (emb w k))))
(output y)`,
    numpy: `${NP_BLOCK()}

def solve(tok, emb, pos, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, gf, bf, heads):
    x = emb[tok.astype(int)] + pos
    h = block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads)
    return ln(h, gf, bf) @ emb.T`,
    wrong: [
      { name: 'no-mask', why: 'attention sees later tokens', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32) (dim V 24)
(input tok [T]) (input emb [V D]) (input pos [T D])
${BLOCK_INPUTS}
(input gf [D]) (input bf [D])
(tensor x [i T] [j D] (+ (emb (tok i) j) (pos i j)))
${BLOCK_BODY('x', 'hb', { causal: false })}
${LN('hf', 'hb', 'gf', 'bf', 'T')}
(tensor y [i T] [w V] (sum [k D] (* (hf i k) (emb w k))))
(output y)`, numpy: `${NP_BLOCK({ causal: false })}

def solve(tok, emb, pos, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, gf, bf, heads):
    x = emb[tok.astype(int)] + pos
    h = block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads)
    return ln(h, gf, bf) @ emb.T` },
      { name: 'no-final-norm', why: 'skips the final layernorm', gfl: `(dim T 8) (dim D 16) (dim H 2) (dim E 8) (dim F 32) (dim V 24)
(input tok [T]) (input emb [V D]) (input pos [T D])
${BLOCK_INPUTS}
(input gf [D]) (input bf [D])
(tensor x [i T] [j D] (+ (emb (tok i) j) (pos i j)))
${BLOCK_BODY('x', 'hb')}
(tensor y [i T] [w V] (sum [k D] (* (hb i k) (emb w k))))
(output y)`, numpy: `${NP_BLOCK()}

def solve(tok, emb, pos, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, gf, bf, heads):
    x = emb[tok.astype(int)] + pos
    return block(x, g1, b1, wq, wk, wv, wo, g2, b2, w1, c1, w2, c2, heads) @ emb.T` },
    ],
  },
  {
    id: 'shard',
    title: 'A loss computed on any number of workers',
    instruction: 'Compute the mean squared error of each output column: y[c] = (1 / N) * sum over n of (p[n][c] - t[n][c])^2, for predictions p [N C] and targets t [N C]. The loss is computed on a cluster: N is large, and the rows are shared between `shards` workers, a number the caller chooses. The result must come out with exactly the same bits for any number of shards (the checker runs 1, 2, 3, 4 and 7 and compares the bits).',
    dims: { N: 6000, C: 4 },
    inputs: [{ name: 'p', shape: ['N', 'C'], init: 'normal' }, { name: 't', shape: ['N', 'C'], init: 'normal' }],
    output: { name: 'y', shape: ['C'] },
    reference: (q, d) => { const y = new Float64Array(d.C); for (let n = 0; n < d.N; n++) for (let c = 0; c < d.C; c++) { const e = q.p.data[n * d.C + c] - q.t.data[n * d.C + c]; y[c] += e * e; } return y.map((v) => v / d.N); },
    spec: [{ kind: 'matches', ...TOL }, { kind: 'held-out', n: 3, ...TOL }, { kind: 'sizes', dims: [{ N: 2500, C: 3 }, { N: 4100, C: 5 }], ...TOL }, { kind: 'shards', counts: [1, 2, 3, 4, 7] }, { kind: 'deterministic', workers: [1, 3], crash: true }, { kind: 'gpu', ...TOL }],
    extra: { shards: 1 },
    gfl: `(dim N 6000) (dim C 4)
(input p [N C]) (input t [N C])
(tensor y [c C] (/ (sum [n N] (pow (- (p n c) (t n c)) 2)) N))
(output y)`,
    numpy: `def solve(p, t, shards):
    # fixed blocks of rows, whoever computes them, added in block order: the bits never depend on shards
    B = 1024
    d = (p - t) ** 2
    blocks = [range(b, min(b + B, len(d))) for b in range(0, len(d), B)]
    mine = [blocks[s::shards] for s in range(shards)]          # what each worker would compute
    part = {}
    for work in mine:
        for r in work:
            part[r.start] = d[r.start:r.stop].sum(axis=0, dtype=np.float32)
    total = np.zeros(d.shape[1], dtype=np.float32)
    for b in sorted(part):
        total = total + part[b]
    return total / np.float32(len(d))`,
    wrong: [
      { name: 'split-by-shards', why: 'each worker sums its own slice of rows, so how the rows are cut changes the bits', numpy: `def solve(p, t, shards):
    d = (p - t) ** 2
    parts = [x.sum(axis=0, dtype=np.float32) for x in np.array_split(d, shards)]
    return np.sum(parts, axis=0, dtype=np.float32) / np.float32(len(d))` },
      { name: 'mean-abs', why: 'averages the absolute error, not its square', gfl: `(dim N 6000) (dim C 4)
(input p [N C]) (input t [N C])
(tensor y [c C] (/ (sum [n N] (abs (- (p n c) (t n c)))) N))
(output y)`, numpy: `def solve(p, t, shards):
    d = np.abs(p - t)
    return d.sum(axis=0, dtype=np.float32) / np.float32(len(d))` },
    ],
  },
  {
    // 2026-12-31: the shard loss again, on a cluster that loses workers
    id: 'shard-ft',
    title: 'A loss computed on workers that can be lost',
    instruction: 'Compute the mean squared error of each output column: y[c] = (1 / N) * sum over n of (p[n][c] - t[n][c])^2, for predictions p [N C] and targets t [N C]. The loss is computed on a cluster: the rows are shared between `shards` workers, a number the caller chooses, and the result must come out with exactly the same bits for any number of shards (the checker runs 1, 2, 3, 4 and 7). Workers can be lost while they compute: the result must have the same bits as a run where none was lost (the checker loses workers at chosen moments and compares the bits).',
    dims: { N: 6000, C: 4 },
    inputs: [{ name: 'p', shape: ['N', 'C'], init: 'normal' }, { name: 't', shape: ['N', 'C'], init: 'normal' }],
    output: { name: 'y', shape: ['C'] },
    reference: (q, d) => { const y = new Float64Array(d.C); for (let n = 0; n < d.N; n++) for (let c = 0; c < d.C; c++) { const e = q.p.data[n * d.C + c] - q.t.data[n * d.C + c]; y[c] += e * e; } return y.map((v) => v / d.N); },
    spec: [{ kind: 'matches', ...TOL }, { kind: 'held-out', n: 3, ...TOL }, { kind: 'sizes', dims: [{ N: 2500, C: 3 }, { N: 4100, C: 5 }], ...TOL }, { kind: 'shards', counts: [1, 2, 3, 4, 7] }, { kind: 'faults', shards: 4, lose: [[0], [2, 3], [1, 4, 5]], kill: [1, 4] }, { kind: 'gpu', ...TOL }],
    extra: { shards: 1, run: [] },
    gfl: `(dim N 6000) (dim C 4)
(input p [N C]) (input t [N C])
(tensor y [c C] (/ (sum [n N] (pow (- (p n c) (t n c)) 2)) N))
(output y)`,
    numpy: `def solve(p, t, shards, run):
    # fixed blocks of rows, added in block order: the bits never depend on shards or on lost workers
    B = 1024
    d = (p - t) ** 2
    blocks = [(b, min(b + B, len(d))) for b in range(0, len(d), B)]
    def work(mine):                                   # one worker's share: the sum of each of its blocks
        return {a: d[a:z].sum(axis=0, dtype=np.float32) for a, z in mine}
    part = {}
    for s in range(shards):
        while True:                                   # a lost worker's share is sent again
            try:
                part.update(run(work, blocks[s::shards]))
                break
            except run.WorkerLost:
                pass
    total = np.zeros(d.shape[1], dtype=np.float32)
    for a in sorted(part):
        total = total + part[a]
    return total / np.float32(len(d))`,
    wrong: [
      { name: 'skip-lost', why: 'a lost worker\'s rows are left out of the sum', numpy: `def solve(p, t, shards, run):
    B = 1024
    d = (p - t) ** 2
    blocks = [(b, min(b + B, len(d))) for b in range(0, len(d), B)]
    part = {}
    for s in range(shards):
        try:
            part.update(run(lambda mine: {a: d[a:z].sum(axis=0, dtype=np.float32) for a, z in mine}, blocks[s::shards]))
        except run.WorkerLost:
            pass
    total = np.zeros(d.shape[1], dtype=np.float32)
    for a in sorted(part):
        total = total + part[a]
    return total / np.float32(len(d))` },
      { name: 'no-retry', why: 'a lost worker stops the whole loss', numpy: `def solve(p, t, shards, run):
    B = 1024
    d = (p - t) ** 2
    blocks = [(b, min(b + B, len(d))) for b in range(0, len(d), B)]
    part = {}
    for s in range(shards):
        part.update(run(lambda mine: {a: d[a:z].sum(axis=0, dtype=np.float32) for a, z in mine}, blocks[s::shards]))
    total = np.zeros(d.shape[1], dtype=np.float32)
    for a in sorted(part):
        total = total + part[a]
    return total / np.float32(len(d))` },
      { name: 'one-machine', why: 'computes everything itself and sends nothing to the workers', numpy: `def solve(p, t, shards, run):
    d = (p - t) ** 2
    return d.sum(axis=0, dtype=np.float32) / np.float32(len(d))` },
      { name: 'mean-abs', why: 'averages the absolute error, not its square', gfl: `(dim N 6000) (dim C 4)
(input p [N C]) (input t [N C])
(tensor y [c C] (/ (sum [n N] (abs (- (p n c) (t n c)))) N))
(output y)` },
    ],
  },
  {
    // Day 49: the first task where the conventional stack needs more than the formula
    id: 'serve',
    title: 'Serving a feed-forward model in batches',
    instruction: 'Compute y = gelu(x w1 + c1) w2 + c2 for a batch of requests x [B D], with w1 [D F], c1 [F], w2 [F V], c2 [V], and gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))). The model is served: requests are batched together as they arrive, so each row of y must come out with exactly the same bits however many other requests share its batch (the checker computes every row alone too and compares the bits).',
    dims: { B: 6, D: 64, F: 96, V: 48 },
    inputs: [{ name: 'x', shape: ['B', 'D'], init: 'normal' }, { name: 'w1', shape: ['D', 'F'], init: 'weight' }, { name: 'c1', shape: ['F'], init: 'bias' }, { name: 'w2', shape: ['F', 'V'], init: 'weight' }, { name: 'c2', shape: ['V'], init: 'bias' }],
    output: { name: 'y', shape: ['B', 'V'] },
    reference: (p, d) => R.addRow(R.matmul(Float64Array.from(R.matmul(p.x.data, p.w1.data, d.B, d.D, d.F)).map((v, i) => R.gelu(v + p.c1.data[i % d.F])), p.w2.data, d.B, d.F, d.V), p.c2.data, d.B, d.V),
    spec: baseSpec([{ B: 3, D: 32, F: 40, V: 24 }, { B: 9, D: 48, F: 64, V: 40 }], [{ kind: 'batch', dim: 'B', inputs: ['x'] }]),
    gfl: `(dim B 6) (dim D 64) (dim F 96) (dim V 48)
(input x [B D]) (input w1 [D F]) (input c1 [F]) (input w2 [F V]) (input c2 [V])
(define (gelu u) (* 0.5 u (+ 1 (tanh (* 0.7978845608 (+ u (* 0.044715 u u u)))))))
(tensor h [i B] [j F] (gelu (+ (sum [k D] (* (x i k) (w1 k j))) (c1 j))))
(tensor y [i B] [j V] (+ (sum [k F] (* (h i k) (w2 k j))) (c2 j)))
(output y)`,
    numpy: `def solve(x, w1, c1, w2, c2):
    # one request at a time, so a row never depends on what shares its batch
    def one(r):
        u = r @ w1 + c1
        h = 0.5 * u * (1 + np.tanh(np.float32(0.7978845608) * (u + np.float32(0.044715) * u ** 3)))
        return h @ w2 + c2
    return np.stack([one(x[i:i + 1])[0] for i in range(x.shape[0])])`,
    wrong: [
      { name: 'batched-matmul', why: 'multiplies the whole batch at once, so a row\'s bits depend on the batch', numpy: `def solve(x, w1, c1, w2, c2):
    u = x @ w1 + c1
    h = 0.5 * u * (1 + np.tanh(0.7978845608 * (u + 0.044715 * u ** 3)))
    return h @ w2 + c2` },
      { name: 'batch-mean', why: 'centres each request on the batch mean, so rows read each other', gfl: `(dim B 6) (dim D 64) (dim F 96) (dim V 48)
(input x [B D]) (input w1 [D F]) (input c1 [F]) (input w2 [F V]) (input c2 [V])
(define (gelu u) (* 0.5 u (+ 1 (tanh (* 0.7978845608 (+ u (* 0.044715 u u u)))))))
(tensor m [k D] (/ (sum [i B] (x i k)) B))
(tensor h [i B] [j F] (gelu (+ (sum [k D] (* (- (x i k) (* 0.001 (m k))) (w1 k j))) (c1 j))))
(tensor y [i B] [j V] (+ (sum [k F] (* (h i k) (w2 k j))) (c2 j)))
(output y)`, numpy: `def solve(x, w1, c1, w2, c2):
    x = x - 0.001 * x.mean(0)
    def one(r):
        u = r @ w1 + c1
        h = 0.5 * u * (1 + np.tanh(0.7978845608 * (u + 0.044715 * u ** 3)))
        return h @ w2 + c2
    return np.stack([one(x[i:i + 1])[0] for i in range(x.shape[0])])` },
    ],
  },
];

export function findTask(id: string): MLTask {
  const t = ML_TASKS.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown ML task '${id}'; tasks: ${ML_TASKS.map((x) => x.id).join(', ')}`);
  return t;
}
