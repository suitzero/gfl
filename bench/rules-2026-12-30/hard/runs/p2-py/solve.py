import json, heapq
from collections import deque
from itertools import product

# ---------- brute-force BFS for verification ----------
def bfs_lamps(cells, nbrs):
    start = frozenset(); seen = {start}; q = deque([start])
    while q:
        s = q.popleft()
        for c in cells:
            if c in s: t = s - {c}
            elif any(x in s for x in nbrs[c]): continue
            else: t = s | {c}
            if t not in seen: seen.add(t); q.append(t)
    return len(seen)

def ring_nbrs(n):
    return {k: {(k+d) % n for d in (-2,-1,1,2) if (k+d) % n != k} for k in range(n)}

def grid_nbrs(n):
    cells = [(r,c) for r in range(3) for c in range(n)]
    nb = {(r,c): {(r+dr,c+dc) for dr,dc in ((1,0),(-1,0),(0,1),(0,-1))
                  if 0 <= r+dr < 3 and 0 <= c+dc < n} for r,c in cells}
    return cells, nb

# ---------- Game 1: cyclic strings, 1s pairwise >=3 apart (closed form via transfer) ----------
def ring_count(n):
    # count cyclic binary strings length n with no two 1s at cyclic distance <=2
    # fix first two bits, run linear DP on last-two-bits state, check wrap
    total = 0
    for a, b in product((0,1), repeat=2):
        if a and b: continue
        dp = {(a, b): 1}
        for i in range(2, n):
            nd = {}
            for (x, y), v in dp.items():
                for z in (0, 1):
                    if z and (x or y): continue
                    nd[(y, z)] = nd.get((y, z), 0) + v
            dp = nd
        for (x, y), v in dp.items():
            # wrap: seq ... x y | a b ; check pairs (x,a),(y,a),(y,b)
            if (x and a) or (y and a) or (y and b): continue
            total += v
    return total

# ---------- Game 3: independent sets of 3 x n grid ----------
def board_count(n):
    states = [s for s in range(8) if not (s & (s >> 1))]
    dp = {s: 1 for s in states}
    for _ in range(n - 1):
        dp = {t: sum(v for s, v in dp.items() if not (s & t)) for t in states}
    return sum(dp.values())

# ---------- Game 2: directed Hanoi ----------
MOVES = [(0,1),(1,2),(2,0),(1,0)]
def hanoi_rec(n):
    # T[(a,b)] = fewest moves for tower of k discs from peg a to peg b
    T = {(a,b): 0 for a in range(3) for b in range(3)}  # k = 0
    for k in range(1, n+1):
        new = {}
        for a in range(3):
            # Dijkstra over (disc k peg, tower k-1 peg)
            dist = {(a,a): 0}; pq = [(0,a,a)]
            while pq:
                d, x, y = heapq.heappop(pq)
                if dist.get((x,y)) != d: continue
                nxt = [((x, z), T[(y, z)]) for z in range(3) if z != y]
                for (u, v) in MOVES:
                    if u == x and y != u and y != v:
                        nxt.append(((v, y), 1))
                for st, w in nxt:
                    if d + w < dist.get(st, float('inf')):
                        dist[st] = d + w; heapq.heappush(pq, (d+w,) + st)
            for b in range(3):
                new[(a,b)] = dist[(b,b)]
        T = new
    return T[(0,2)]

def hanoi_bfs(n):
    start = tuple([0]*n); goal = tuple([2]*n)  # state[i] = peg of disc i (0 smallest)
    dist = {start: 0}; q = deque([start])
    while q:
        s = q.popleft()
        if s == goal: return dist[s]
        tops = [None]*3
        for i in range(n-1, -1, -1): tops[s[i]] = i
        for u, v in MOVES:
            if tops[u] is None: continue
            if tops[v] is not None and tops[v] < tops[u]: continue
            t = list(s); t[tops[u]] = v; t = tuple(t)
            if t not in dist: dist[t] = dist[s] + 1; q.append(t)

if __name__ == "__main__":
    for n in range(3, 13):
        assert ring_count(n) == bfs_lamps(range(n), ring_nbrs(n)), n
    for n in range(1, 6):
        c, nb = grid_nbrs(n); assert board_count(n) == bfs_lamps(c, nb), n
    for n in range(1, 11):
        assert hanoi_rec(n) == hanoi_bfs(n), n
    print("verified")
    ans = {"ring": {str(n): ring_count(n) for n in (30,45,60)},
           "hanoi": {str(n): hanoi_rec(n) for n in (20,30,40)},
           "board": {str(n): board_count(n) for n in (12,20,30)}}
    print(ans)
    json.dump(ans, open("answers.json","w"))
