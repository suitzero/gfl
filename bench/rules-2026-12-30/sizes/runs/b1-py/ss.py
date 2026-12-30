# Group order by (plain, restart-on-change) Schreier-Sims, to check the TopSpin
# formula at sizes too big for BFS. Perm p: i -> p[i]; mul(a, b) = apply a, then b.
import sys
from math import factorial
from topspin import moves, count

def mul(a, b): return tuple(b[x] for x in a)
def inv(a):
    r = [0] * len(a)
    for i, x in enumerate(a): r[x] = i
    return tuple(r)

def order(gens, n):
    ident = tuple(range(n))
    S = [g for g in gens if g != ident]
    base = []
    def ensure_base(g):
        if all(g[b] == b for b in base):
            base.append(next(p for p in range(n) if g[p] != p))
    for g in S: ensure_base(g)
    while True:
        Ts = []
        for i, b in enumerate(base):
            Si = [s for s in S if all(s[c] == c for c in base[:i])]
            T = {b: ident}; q = [b]
            for p in q:
                for s in Si:
                    y = s[p]
                    if y not in T: T[y] = mul(T[p], s); q.append(y)
            Ts.append((T, Si))
        def sift(g):
            for i, b in enumerate(base):
                x = g[b]
                T = Ts[i][0]
                if x not in T: return g
                g = mul(g, inv(T[x]))
            return g
        added = None
        for i, b in enumerate(base):
            T, Si = Ts[i]
            for u in T.values():
                for s in Si:
                    us = mul(u, s)
                    h = mul(us, inv(T[us[b]]))
                    r = sift(h)
                    if r != ident: added = r; break
                if added: break
            if added: break
        if not added:
            o = 1
            for T, _ in Ts: o *= len(T)
            return o
        S.append(added); ensure_base(added)

def formula(n, w):
    if w == 3:
        return factorial(n) if n % 2 else 2 * factorial(n // 2) ** 2
    return factorial(n) if n % 2 == 0 else factorial(n) // 2

if __name__ == "__main__":
    for w in (3, 4):
        for n in range(6, int(sys.argv[1]) + 1):
            o = order(moves(n, w), n)
            extra = (" bfs=%d" % count(n, w)) if n <= 9 else ""
            print(w, n, o == formula(n, w), o, extra)
