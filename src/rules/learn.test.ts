import { describe, expect, it } from 'vitest';
import { learnability, learntDepth } from './learn';
import type { CheapGraph } from './cheap';

const graph = (n: number, M: number, next: (s: number, m: number) => number, won: (s: number) => boolean, vec: (s: number) => number[]): CheapGraph => {
  const edges = new Int32Array(n * M);
  for (let s = 0; s < n; s++) for (let m = 0; m < M; m++) edges[s * M + m] = won(s) ? -1 : next(s, m);
  return { moves: Array.from({ length: M }, (_, m) => `m${m}`), edges, won: Uint8Array.from({ length: n }, (_, s) => (won(s) ? 1 : 0)), count: n, vecs: Array.from({ length: n }, (_, s) => vec(s)) };
};

describe('what experience buys (day 12)', () => {
  it('a scrambled dial teaches nothing: gain near 0', () => {
    const P = 4099;
    const g = graph(P, 3, (x, m) => (m === 0 ? (2 * x) % P : m === 1 ? (3 * x + 1) % P : (5 * x + 2) % P), (x) => x === 1234, (x) => [x]);
    const l = learnability(g)!;
    expect(l.gain).toBeLessThan(0.1);
  });
  it('a grid walk with a goal teaches a rule: gain near 1 against a fixed move', () => {
    const N = 40;
    const g = graph(N * N, 4, (s, m) => { let x = Math.floor(s / N), y = s % N; if (m === 0) x = Math.min(N - 1, x + 1); else if (m === 1) x = Math.max(0, x - 1); else if (m === 2) y = Math.min(N - 1, y + 1); else y = Math.max(0, y - 1); return x * N + y; },
      (s) => s === 20 * N + 20, (s) => [Math.floor(s / N), s % N]);
    const l = learnability(g)!;
    expect(l.gain).toBeGreaterThan(0.9);
    expect(learntDepth(1, l)).toBe(0);
  });
});

describe('learning in GFL expressions (day 13)', () => {
  it('reads a packed number by its digits, where splitting the raw number cannot', () => {
    // Chinese rings on 12 bits packed in one number: a flips bit 0, b flips the bit above the lowest set bit
    const n = 1 << 12;
    const low = (x: number) => x & -x;
    const g = graph(n, 2, (x, m) => { if (m === 0) return x ^ 1; const up = low(x) << 1; return x !== 0 && up < n ? x ^ up : x; }, (x) => x === 0, (x) => [x]);
    const raw = learnability(g, 1, 'raw')!;
    const gfl = learnability(g, 1, 'gfl')!;
    expect(gfl.gain).toBeGreaterThan(raw.gain + 0.2);
    expect(gfl.rule).toContain('(mod (floor (/ p1');
  });
  it('a scrambled dial stays near zero with GFL expressions too', () => {
    const P = 4099;
    const g = graph(P, 3, (x, m) => (m === 0 ? (2 * x) % P : m === 1 ? (3 * x + 1) % P : (5 * x + 2) % P), (x) => x === 1234, (x) => [x]);
    expect(learnability(g, 1, 'gfl')!.gain).toBeLessThan(0.1);
  });
});

describe('whole-board features (day 14)', () => {
  it('say how many cells are home, how far from the won position, and how many pairs are out of order', async () => {
    const { boardFeatures } = await import('./learn');
    const f = boardFeatures([[3, 1, 2, 0]], [0, 1, 2, 3]);
    const by = (start: string) => f.find((x) => x.text.startsWith(start))!.at([3, 1, 2, 0]);
    expect(by('(count (= p<k> (at')).toBe(2);
    expect(by('(sum (abs (- p<k> (at')).toBe(6);
    expect(by('(sum (> p<i> p<j>)')).toBe(5);
  });
});

describe('lets the learner builds itself (day 18)', () => {
  it('a scrambled dial still teaches nothing', () => {
    const P = 4099;
    const g = graph(P, 3, (x, m) => (m === 0 ? (2 * x) % P : m === 1 ? (3 * x + 1) % P : (5 * x + 2) % P), (x) => x === 1234, (x) => [x]);
    expect(learnability(g, 1, 'own')!.gain).toBeLessThan(0.1);
  });
  it('names a sum of two things that matter together: walking to the diagonal x + y = 40', () => {
    // From (x, y), the best move depends on x + y alone: below 40 step up, above it step down.
    const N = 41;
    const g = graph(N * N, 4, (s, m) => { let x = Math.floor(s / N), y = s % N; if (m === 0) x = Math.min(N - 1, x + 1); else if (m === 1) x = Math.max(0, x - 1); else if (m === 2) y = Math.min(N - 1, y + 1); else y = Math.max(0, y - 1); return x * N + y; },
      (s) => Math.floor(s / N) + (s % N) === 40, (s) => [Math.floor(s / N), s % N]);
    const own = learnability(g, 1, 'own')!;
    expect(own.gain).toBeGreaterThan(0.9);
    expect(own.rule).toContain('(+ ');
  });
});

describe('the skill ladder (day 21)', () => {
  // A row of 10 lamps; button k flips lamp k and lamp k+1 (the last flips alone); all must go off.
  // The perfect rule is one sentence: press the button of the first lit lamp.
  const L = 10;
  const lamps = graph(1 << L, L, (s, m) => s ^ (1 << m) ^ (m + 1 < L ? 1 << (m + 1) : 0), (s) => s === 0, (s) => Array.from({ length: L }, (_, k) => (s >> k) & 1));
  it('says a one-sentence trick as a pointer: no questions at all', async () => {
    const { learnability, skillLadder } = await import('./learn');
    const l = learnability(lamps, 1, 'skill', 0)!;
    expect(l.gain).toBeGreaterThan(0.95);
    expect(l.rule).toContain('move number');
    const sk = skillLadder(lamps)!;
    expect(sk.questions).toBe(0);
    expect(sk.bits).toBe(0);
    expect(sk.rule).toContain('move number'); // day 56: the scoring rule is written out for round 9 too
  });
  it('gives noise no depth', async () => {
    const { skillLadder } = await import('./learn');
    const P = 4099;
    const g = graph(P, 3, (x, m) => (m === 0 ? (2 * x) % P : m === 1 ? (3 * x + 1) % P : (5 * x + 2) % P), (x) => x === 1234, (x) => [x]);
    expect(skillLadder(g)!.bits).toBe(0);
  });
});

describe('move order and pointer slope (day 26)', () => {
  it('numbers moves by name and points with a negative slope', async () => {
    const { depthGFL } = await import('./depth');
    // a dial whose buttons are declared in a scrambled order; the best button is 101 - x
    const src = `(game d
  (state x 5 :mod 101)
  (move r<j*j*j%101> :for j 1 100 x (+ x (* j j j)))
  (won (= x 0)))`;
    expect(depthGFL(src).skill!.bits).toBe(0);
  }, 60_000);
});

describe('positions a rule plays wrongly (day 33)', () => {
  it('lists tested positions whose chosen move is not a best move', async () => {
    const { depthGFL } = await import('./depth');
    const d = depthGFL(`(game ring
  (state p<k> (- 7 k) :for k 1 6)
  (move r (for k 1 6 p<k> p<k%6+1>))
  (move s p1 p2 p2 p1)
  (won (all (= p<k> k) :for k 1 6)))`);
    const w = d.skill!.wrong!;
    expect(w.length).toBeGreaterThan(0);
    for (const x of w) { expect(x.values).toHaveLength(6); expect(x.best).not.toContain(x.chose); }
  }, 60_000);
});

describe('day 58: presses that win, solved modulo a prime', () => {
  it('on wired lamps (each button flips its own lamp and both neighbours on a ring of 7), the first press it names is a best move', async () => {
    const { linearFeatures } = await import('./questions');
    const L = 7;
    const flip = (s: number, m: number) => s ^ (1 << m) ^ (1 << ((m + 1) % L)) ^ (1 << ((m + L - 1) % L));
    const ring = graph(1 << L, L, flip, (s) => s === 0, (s) => Array.from({ length: L }, (_, k) => (s >> k) & 1));
    ring.moves = Array.from({ length: L }, (_, m) => `b${m + 1}`);
    const sample = Array.from({ length: (1 << L) - 1 }, (_, i) => i + 1);
    const raw = sample.map((s) => ring.vecs![s]!);
    const [first, presses] = linearFeatures(ring, sample, raw, new Array(L).fill(0));
    expect(first.text).toContain('mod 2');
    // breadth-first distances to the won position, to check the named press brings it one step closer
    const dist = new Map<number, number>([[0, 0]]);
    for (let frontier = [0], d = 1; frontier.length; d++) {
      const next: number[] = [];
      for (const s of frontier) for (let m = 0; m < L; m++) { const t = flip(s, m); if (!dist.has(t)) { dist.set(t, d); next.push(t); } }
      frontier = next;
    }
    sample.forEach((s, i) => {
      const m = first.at(raw[i]);
      expect(dist.get(flip(s, m))).toBe(dist.get(s)! - 1);
      expect(presses.at(raw[i])).toBe(dist.get(s));
    });
  });
  it('asks nothing of a game whose moves are not sums', async () => {
    const { linearFeatures } = await import('./questions');
    const g = graph(30, 2, (s, m) => (m === 0 ? Math.min(29, s + 1) : Math.max(0, s - 1)), (s) => s === 0, (s) => [s]);
    expect(linearFeatures(g, [1, 2, 3, 4], [[1], [2], [3], [4]], [0])).toEqual([]);
  });
});

describe('day 59: the member that moves a value most, and a number read as bits', () => {
  it('names the button that raises the position the most', async () => {
    const { skillQuestions } = await import('./questions');
    // a track of 4 sections of 5 steps: button k jumps a whole section from section k, else one step
    const N = 20, K = 4;
    const g = graph(N + 1, K, (s, m) => Math.min(N, s + (Math.floor(s / 5) === m ? 5 : 1)), (s) => s === N, (s) => [s]);
    g.moves = Array.from({ length: K }, (_, m) => `b${m}`);
    const sample = Array.from({ length: N }, (_, i) => i), raw = sample.map((s) => g.vecs![s]!);
    const feats: { text: string; at: (x: number[]) => number }[] = [];
    skillQuestions(g, sample, raw, [N], feats as never, []);
    const most = feats.find((f) => f.text.includes('raises p1 the most'))!;
    sample.forEach((s, i) => { if (s < 16) expect(most.at(raw[i])).toBe(Math.floor(s / 5)); }); // near the end every button reaches the win
  });
  it('reads a number changed one bit at a time as bits, with the parity below and from each bit', async () => {
    const { bitFeatures } = await import('./questions');
    const n = 7;
    const low = (v: number) => v & -v;
    const g = graph(1 << n, 2, (s, m) => (m === 0 ? s ^ 1 : low(s) && low(s) < 1 << (n - 1) ? s ^ (low(s) << 1) : s), (s) => s === 0, (s) => [s]);
    const sample = Array.from({ length: (1 << n) - 1 }, (_, i) => i + 1), raw = sample.map((s) => [s]);
    const f = bitFeatures(g, sample, raw);
    const up3 = f.find((x) => x.text === '(odd number of 1 bits in p1 from bit 3 up)')!;
    expect(up3.at([0b1011000])).toBe(1);
    expect(up3.at([0b0011000])).toBe(0);
    expect(f.find((x) => x.text === '(the lowest 1 bit of p1)')!.at([0b101000])).toBe(3);
  });
});

describe('day 61: a target carried along a family', () => {
  it('on the Tower of Hanoi, the move that puts the first disk off its carried target on it is a best move', async () => {
    const { foldFeatures } = await import('./questions');
    const n = 5, P = 3, N = P ** n;
    const peg = (s: number, k: number) => Math.floor(s / P ** k) % P; // disk k (0 = smallest) sits on peg(s, k)
    const moves: string[] = [], effect: [number, number][] = [];
    for (let k = 0; k < n; k++) for (let b = 0; b < P; b++) { moves.push(`m${k + 1}${b}`); effect.push([k, b]); }
    const legal = (s: number, k: number, b: number) => peg(s, k) !== b && Array.from({ length: k }, (_, j) => peg(s, j)).every((p) => p !== peg(s, k) && p !== b);
    const g = graph(N, moves.length, (s, m) => { const [k, b] = effect[m]; return legal(s, k, b) ? s + (b - peg(s, k)) * P ** k : s; }, (s) => s === N - 1, (s) => Array.from({ length: n }, (_, k) => peg(s, k)));
    g.moves = moves;
    g.names = Array.from({ length: n }, (_, k) => `d${k + 1}`);
    const sample = Array.from({ length: N - 1 }, (_, i) => i), raw = sample.map((s) => g.vecs![s]!);
    const feats = foldFeatures(g, sample, raw, new Array(n).fill(2));
    const fix = feats.find((f) => f.text.startsWith('(the move that puts the first d# off its target on it, d# carried down from the last, a cell off it passing on the third value'))!;
    // distances to the win, to check that the named move brings it one step closer
    const dist = new Int32Array(N).fill(-1);
    dist[N - 1] = 0;
    for (let q = [N - 1], d = 1; q.length; d++) {
      const nq: number[] = [];
      for (const s of q) for (let t = 0; t < N; t++) if (dist[t] < 0 && g.edges.subarray(t * moves.length, (t + 1) * moves.length).includes(s)) { dist[t] = d; nq.push(t); }
      q = nq;
    }
    const order = moves.map((_, m) => m); // names already in natural order
    sample.forEach((s, i) => {
      const r = fix.at(raw[i]);
      expect(dist[g.edges[s * moves.length + order[r]]]).toBe(dist[s] - 1);
    });
  });
});

describe('day 63: a carried target restarts where a family is cut', () => {
  it('offers the family cut in two at each place that leaves three cells a side', async () => {
    const { foldFeatures } = await import('./questions');
    const L = 6;
    const g = graph(3 ** L, 2, (s) => s, (s) => s === 0, (s) => Array.from({ length: L }, (_, k) => Math.floor(s / 3 ** k) % 3));
    g.names = Array.from({ length: L }, (_, k) => `d${k + 1}`);
    const sample = Array.from({ length: 3 ** L - 1 }, (_, i) => i + 1), raw = sample.map((s) => g.vecs![s]!);
    const texts = foldFeatures(g, sample, raw, new Array(L).fill(0)).map((f) => f.text);
    expect(texts.some((t) => t.includes('cut before member 4'))).toBe(true);
    expect(texts.some((t) => t.includes('cut before member 3') || t.includes('cut before member 5'))).toBe(false);
    // the second tower's first disk (member 4) is off its own target, which starts again from the won value
    const first = foldFeatures(g, sample, raw, new Array(L).fill(0)).find((f) => f.text.startsWith('(the first d# off its target, d# cut before member 4 carried down from the last, a cell off it passing on the third value'))!;
    const x = raw.find((v) => v.join() === "0,0,0,1,0,0")!; // features are read for the sampled positions themselves
    expect(first.at(x)).toBe(4);
  });
});

describe('day 64: presses counted in clicks along the cycle of each cell', () => {
  it('on dials whose faces run 0, 2, 3, 1 (mod 4), names a best move everywhere', async () => {
    const { cyclicFeatures, linearFeatures } = await import('./questions');
    const L = 4, next = [2, 0, 3, 1]; // face v turns to next[v]: 0 -> 2 -> 3 -> 1 -> 0
    const enc = (f: number[]) => f.reduce((a, v, k) => a + v * 4 ** k, 0);
    const dec = (s: number) => Array.from({ length: L }, (_, k) => Math.floor(s / 4 ** k) % 4);
    // pressing dial k turns every other dial one click
    const press = (s: number, k: number) => enc(dec(s).map((v, j) => (j === k ? v : next[v])));
    const g = graph(4 ** L, L, press, (s) => s === 0, dec);
    g.moves = Array.from({ length: L }, (_, k) => `p${k + 1}`);
    const sample = Array.from({ length: 4 ** L - 1 }, (_, i) => i + 1), raw = sample.map((s) => g.vecs![s]!);
    const goal = new Array(L).fill(0);
    expect(linearFeatures(g, sample, raw, goal)).toEqual([]);
    const [first, presses] = cyclicFeatures(g, sample, raw, goal);
    const dist = new Map<number, number>([[0, 0]]);
    for (let q = [0], d = 1; q.length; d++) {
      const nq: number[] = [];
      for (const s of q) for (let t = 0; t < 4 ** L; t++) if (!dist.has(t) && Array.from({ length: L }, (_, k) => press(t, k)).includes(s)) { dist.set(t, d); nq.push(t); }
      q = nq;
    }
    sample.forEach((s, i) => {
      expect(presses.at(raw[i])).toBe(dist.get(s));
      expect(dist.get(press(s, first.at(raw[i])))).toBe(dist.get(s)! - 1);
    });
  });
});

describe('day 65: red team 14', () => {
  it('pulls a card to the front by the last fall in the goal order, and matches the dial under a marker', async () => {
    const { depthGFL } = await import('./depth');
    const deck = `(game deck (state p<k> [3 1 4 2 5] :for k 1 5) (move f<j> :for j 2 5 p1 p<j> (for i 2 j p<i> p<i-1>)) (won (= [p<k> :for k 1 5] [2 5 1 4 3])))`;
    const dials = `(game dials (state c<k> [3 1 2] :for k 1 3 :mod 8) (state m 1) (move key<(k*3+1)%8> :for k 0 7 c<m> (+ c<m> k) m (+ (% m 3) 1)) (won (= c1 c2 c3)))`;
    for (const src of [deck, dials]) {
      expect(depthGFL(src).skill!.bits).toBeLessThan(1.1);
    }
  });
});

describe('day 68: red team 15', () => {
  it('counts cells as in the nearest of several won positions, and 1 bits of numbers moved by powers of two', async () => {
    const { depthGFL } = await import('./depth');
    const vanes = `(game vanes (state c<k> 1 :for k 1 4) (move set<k><v> :for k 1 4 v 0 4 c<k> (% (- v k) 5)) (won (all (= (% (- c<k> c<k+1>) 5) 1) :for k 1 3)))`;
    const pop = `(game pop (state r<i> 7 :for i 1 3) (move c<i><k> :for i 1 3 k 0 2 :if (> r<i> 0) r<i> (- r<i> (pow 2 k))) (won (= (* r1 r2 r3) 0)))`;
    for (const src of [vanes, pop]) expect(depthGFL(src).skill!.bits).toBeLessThan(1.1);
  });
});

describe('day 69: red team 16', () => {
  it('reads grid rows as their sums, and an arrow family as loops (4.17 and 4.00 before)', async () => {
    const { depthGFL } = await import('./depth');
    const bars = `(game b (state c<i><k> [0 0 0 1 1 1 0 0 0 0 0 1 0 1 1 1 1 1 0 0 0 0 1 1 1 1 1 1 1 1 0 0 1 1 1 1] :for i 1 6 k 1 6) (move t<r> :for r 2 6 (for i 1 r k 1 6 c<i><k> c<(i-2)%r+1><k>)) (won (all c<i><7-i> :for i 1 6)))`;
    const loops = `(game loop (state p<k> [2 1 3 4 5 6 7 8] :for k 1 8) (state b 8) (let p<k> p<p<k-1>> :for k 9 14) (move s<k> :for k 2 8 p<b> p<k> p<k> 8 b k) (won (not (in 8 p11 p12 p13 p14))))`;
    for (const src of [bars, loops]) expect(depthGFL(src).skill!.bits).toBeLessThan(1.1);
  }, 60_000);
});

describe('day 71: red team 17', () => {
  it('reads how far each cell is from its values in won positions (5.78 and 5.62 before)', async () => {
    const { depthGFL } = await import('./depth');
    const primes = `(game primes (state a 40 b 37 :mod 97) (move m<i><j> :for i 0 2 j 0 2 :where (not (= i j 1)) a (+ a i -1) b (+ b j -1)) (won (all (* (mod a d) (mod b d)) :for d 2 7)))`;
    const zone = `(game zone (state n 200 t 1) (state f<k> [0 1 2 3 5 8 13 21 34 55 89 144 -1 -2 -3 -5 -8 -13 -21 -34 -55 -89 -144] :for k 0 22) (move j<k> :for k 0 22 :if (<= (* (+ t 1) (abs (+ n f<k>))) 1600) n (+ n f<k>) t (+ t 1)) (won (= n 0)))`;
    for (const src of [primes, zone]) expect(depthGFL(src).skill!.bits).toBeLessThan(1.1);
  }, 120_000);
});
