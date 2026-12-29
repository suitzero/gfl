/**
 * Permutation groups by the Schreier-Sims method: a chain of stabilizers with
 * a transversal of each level's orbit, so a group's order is the product of
 * the orbit sizes and membership is a sift through the chain. Small and
 * deterministic, for the few dozen points that rule games move.
 *
 * A permutation is an array p of the points 0..n-1, p[i] being where i goes.
 * `mul(a, b)` is "a, then b".
 */
export type Perm = Int32Array;

export const identity = (n: number): Perm => Int32Array.from({ length: n }, (_, i) => i);
export const mul = (a: Perm, b: Perm): Perm => a.map((x) => b[x]);
export function inverse(a: Perm): Perm {
  const r = new Int32Array(a.length);
  a.forEach((x, i) => { r[x] = i; });
  return r;
}
export const isIdentity = (a: Perm) => a.every((x, i) => x === i);

/** Even or odd, by the number of cycles of even length. */
export function isEven(a: Perm): boolean {
  const seen = new Uint8Array(a.length);
  let odd = 0;
  for (let i = 0; i < a.length; i++) {
    if (seen[i]) continue;
    let len = 0;
    for (let j = i; !seen[j]; j = a[j]) { seen[j] = 1; len++; }
    if (len % 2 === 0) odd++;
  }
  return odd % 2 === 0;
}

interface Level {
  base: number;
  gens: Perm[];
  /** point -> a group element sending the base point there */
  orbit: Map<number, Perm>;
}

export class PermGroup {
  readonly n: number;
  private levels: Level[] = [];
  private strong: Perm[] = [];
  private base: number[] = [];

  constructor(n: number, gens: Perm[]) {
    this.n = n;
    for (const g of gens) if (!isIdentity(g)) this.addStrong(g);
    // Repeat until every Schreier generator of every level sifts to the identity through the levels below.
    for (;;) {
      this.rebuild();
      let grew = false;
      for (let l = this.levels.length - 1; l >= 0 && !grew; l--) {
        const L = this.levels[l];
        for (const [p, u] of L.orbit) {
          for (const s of L.gens) {
            const sch = mul(mul(u, s), inverse(L.orbit.get(s[p])!));
            if (isIdentity(sch)) continue;
            const [h] = this.sift(sch, l + 1);
            if (!isIdentity(h)) { this.addStrong(h); grew = true; break; }
          }
          if (grew) break;
        }
      }
      if (!grew) break;
    }
  }

  private addStrong(g: Perm) {
    this.strong.push(g);
    if (this.base.every((b) => g[b] === b)) this.base.push(g.findIndex((x, k) => x !== k));
  }

  /** Level l: the strong generators that fix the base points before it, and the orbit of its base point. */
  private rebuild() {
    this.levels = this.base.map((b, l) => {
      const gens = this.strong.filter((g) => this.base.slice(0, l).every((c) => g[c] === c));
      const orbit = new Map([[b, identity(this.n)]]);
      const queue = [b];
      for (let q = 0; q < queue.length; q++) {
        const p = queue[q];
        for (const s of gens) {
          const x = s[p];
          if (!orbit.has(x)) { orbit.set(x, mul(orbit.get(p)!, s)); queue.push(x); }
        }
      }
      return { base: b, gens, orbit };
    });
  }

  /** Divides g by transversal elements from level `from` on; returns what is left and the level where it stopped. */
  private sift(g: Perm, from: number): [Perm, number] {
    let h = g;
    for (let j = from; j < this.levels.length; j++) {
      const L = this.levels[j];
      const t = L.orbit.get(h[L.base]);
      if (!t) return [h, j];
      h = mul(h, inverse(t));
    }
    return [h, this.levels.length];
  }

  order(): bigint {
    return this.levels.reduce((a, L) => a * BigInt(L.orbit.size), 1n);
  }

  has(g: Perm): boolean {
    const [h] = this.sift(g, 0);
    return isIdentity(h);
  }

  /** True when every element is even: then an odd permutation is a proof that something is out of reach. */
  allEven(): boolean {
    return this.strong.every(isEven);
  }
}
