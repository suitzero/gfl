"""Solve the three games: brute-force BFS for small sizes, fast method for big sizes, cross-check."""
import json
from collections import deque
from itertools import product

def bfs(start, moves):
    seen = {start}; q = deque([start]); dist = {start: 0}
    while q:
        s = q.popleft()
        for m in moves:
            t = m(s)
            if t not in seen:
                seen.add(t); dist[t] = dist[s] + 1; q.append(t)
    return dist

# ---------- Game 1: ring ----------
def ring_bfs(n):
    def mk(k):
        nb = [(k + d) % n for d in (-2, -1, 1, 2)]
        def m(s):
            if s >> k & 1: return s & ~(1 << k)
            if any(s >> j & 1 for j in nb): return s
            return s | (1 << k)
        return m
    return len(bfs(0, [mk(k) for k in range(n)]))

def ring_count(n):
    # circular binary strings, any two 1s at ring distance >= 3.
    # state = last two bits; fix first two bits, run linear DP, close the ring.
    total = 0
    for a, b in product((0, 1), repeat=2):
        if a and b: continue
        dp = {(a, b): 1}
        for _ in range(n - 2):
            nd = {}
            for (x, y), c in dp.items():
                for z in (0, 1):
                    if z and (x or y): continue
                    nd[(y, z)] = nd.get((y, z), 0) + c
            dp = nd
        for (x, y), c in dp.items():
            # wrap: sequence ... x y | a b ; check pairs (x,a),(y,a),(y,b)
            if (x and a) or (y and a) or (y and b): continue
            total += c
    return total

# ---------- Game 3: 3 x n board ----------
def board_bfs(n):
    cells = [(r, k) for r in range(3) for k in range(n)]
    idx = {c: i for i, c in enumerate(cells)}
    def mk(r, k):
        i = idx[(r, k)]
        nb = [idx[(r + dr, k + dk)] for dr, dk in ((1,0),(-1,0),(0,1),(0,-1)) if (r + dr, k + dk) in idx]
        def m(s):
            if s >> i & 1: return s & ~(1 << i)
            if any(s >> j & 1 for j in nb): return s
            return s | (1 << i)
        return m
    return len(bfs(0, [mk(r, k) for r, k in cells]))

def board_count(n):
    cols = [c for c in range(8) if not (c & (c >> 1))]  # no vertical neighbours
    dp = {c: 1 for c in cols}
    for _ in range(n - 1):
        dp = {c: sum(v for p, v in dp.items() if not (p & c)) for c in cols}
    return sum(dp.values())

# ---------- Game 2: directed Hanoi ----------
EDGES = [(1, 2), (2, 3), (3, 1), (2, 1)]
def hanoi_bfs(n):
    # state: tuple peg of disc i (i=0 smallest)
    start = tuple([1] * n); goal = tuple([3] * n)
    def mk(a, b):
        def m(s):
            top = {}
            for i in range(n - 1, -1, -1): top[s[i]] = i  # smallest index wins
            if a not in top: return s
            d = top[a]
            if b in top and top[b] < d: return s
            return s[:d] + (b,) + s[d + 1:]
        return m
    dist = bfs(start, [mk(a, b) for a, b in EDGES])
    return dist[goal]

def hanoi_tower(N):
    # cost[a][b] for tower of k discs; largest disc walks a path, smaller tower parks on third peg before each step
    E = set(EDGES)
    cost = {(a, b): 0 for a in (1,2,3) for b in (1,2,3)}  # k = 0
    res = {}
    for k in range(1, N + 1):
        new = {}
        for a in (1, 2, 3):
            for b in (1, 2, 3):
                if a == b: new[(a, b)] = 0; continue
                best = None
                # enumerate walks of the largest disc up to length 6
                stack = [([a])]
                while stack:
                    path = stack.pop()
                    if path[-1] == b:
                        pos, c = a, 0
                        for i in range(len(path) - 1):
                            q = 6 - path[i] - path[i + 1]
                            c += cost[(pos, q)] + 1; pos = q
                        c += cost[(pos, b)]
                        if best is None or c < best: best = c
                    if len(path) <= 6:
                        for (x, y) in E:
                            if x == path[-1]: stack.append(path + [y])
                new[(a, b)] = best
        cost = new; res[k] = cost[(1, 3)]
    return res

if __name__ == "__main__":
    for n in range(5, 15):
        assert ring_bfs(n) == ring_count(n), n
    print("ring ok")
    for n in range(1, 7):
        assert board_bfs(n) == board_count(n), n
    print("board ok")
    ht = hanoi_tower(40)
    for n in range(1, 12):
        b = hanoi_bfs(n)
        assert b == ht[n], (n, b, ht[n])
    print("hanoi ok", [ht[n] for n in range(1, 12)])
    ans = {"ring": {str(n): ring_count(n) for n in (30, 45, 60)},
           "hanoi": {str(n): ht[n] for n in (20, 30, 40)},
           "board": {str(n): board_count(n) for n in (12, 20, 30)}}
    print(ans)
    with open("/tmp/runs-hard/p1/answers.json", "w") as f:
        json.dump(ans, f, indent=1)
