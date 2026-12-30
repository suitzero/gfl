from math import gcd
from collections import deque

def skip_count(n, m):
    start = (0,)*n
    seen = {start}; q = deque([start])
    while q:
        s = q.popleft()
        for i in range(n):
            t = list(s); t[i] = (t[i]+1) % m; j = (i+2) % n; t[j] = (t[j]+1) % m
            t = tuple(t)
            if t not in seen: seen.add(t); q.append(t)
    return len(seen)

SKIP = "m**n//gcd(2,m) if n % 2 == 1 else (m**n//gcd(2,m)**2 if (n//2) % 2 == 1 else m**(n-2))"
def skip_formula(n, m): return eval(SKIP, {"gcd": gcd, "n": n, "m": m})

for n in range(3, 10):
    for m in range(2, 7):
        if m**n > 3_000_000: continue
        a, b = skip_count(n, m), skip_formula(n, m)
        assert a == b, (n, m, a, b)
print("skip formula ok")

def hanoi_bfs(n):
    start = (tuple(range(n, 0, -1)), (), ())
    goal = ((), tuple(range(n, 0, -1)), ())
    dist = {start: 0}; q = deque([start])
    while q:
        s = q.popleft()
        if s == goal: return dist[s]
        for a in range(3):
            b = (a+1) % 3
            if not s[a]: continue
            d = s[a][-1]
            if s[b] and s[b][-1] < d: continue
            t = list(s); t[a] = s[a][:-1]; t[b] = s[b] + (d,); t = tuple(t)
            if t not in dist: dist[t] = dist[s]+1; q.append(t)

ONEWAY = "(4**(n+2))**(n+2)//((4**(n+2))**2-2*4**(n+2)-2) % 4**(n+2) - 1"
def oneway(n): return eval(ONEWAY, {"n": n})

def rec(n):
    Q, R = 0, 0
    for _ in range(n): Q, R = 2*R+1, 2*R+Q+2
    return Q

for n in range(1, 9):
    assert hanoi_bfs(n) == oneway(n) == rec(n), n
for n in range(1, 400):
    assert oneway(n) == rec(n), n
print("oneway ok")

import json
vals = {str(n): oneway(n) for n in (14, 18, 22, 30)}
json.dump({"skip": SKIP, "oneway": ONEWAY, "oneway_values": vals}, open("answers.json", "w"), indent=1)
print(vals)
