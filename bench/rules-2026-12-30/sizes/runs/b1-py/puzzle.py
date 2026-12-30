import json
from collections import deque
from math import factorial

D = {"u": (-1, 0), "d": (1, 0), "l": (0, -1), "r": (0, 1)}
def step(s, m):
    e = s.index(0); r, c = divmod(e, 3)
    dr, dc = D[m]; nr, nc = r + dr, c + dc
    if not (0 <= nr < 3 and 0 <= nc < 3): return s
    j = nr * 3 + nc
    t = list(s); t[e], t[j] = t[j], 0
    return tuple(t)
def run(s, seq):
    for m in seq.split():
        if m != "-": s = step(s, m)
    return s

start = (1, 2, 3, 4, 5, 6, 7, 8, 0)
parent = {start: None}; order = [start]; q = deque([start])
while q:
    s = q.popleft()
    for m in "udlr":
        t = step(s, m)
        if t not in parent: parent[t] = (s, m); order.append(t); q.append(t)
def path(s):
    ms = []
    while parent[s]: s, m = parent[s]; ms.append(m)
    return list(reversed(ms))

claims = [("S1", "l r l", "l"), ("S2", "d d", "d"), ("S3", "d r", "r d"),
          ("S4", "u u u", "u u"), ("S5", "u d", "-")]
laws = []
for name, a, b in claims:
    bad = next((s for s in order if run(s, a) != run(s, b)), None)  # BFS order = fewest moves
    if bad is None: laws.append({"claim": name, "holds": True})
    else:
        p = path(bad)
        laws.append({"claim": name, "holds": False, "length": len(p), "moves": " ".join(p) or "-"})
print(len(order), laws)
