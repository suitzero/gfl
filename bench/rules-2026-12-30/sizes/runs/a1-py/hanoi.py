from collections import deque
N = 4
start = (tuple(range(N, 0, -1)), (), ())
def move(s, a, b):
    a -= 1; b -= 1
    if not s[a]: return s
    d = s[a][-1]
    if s[b] and s[b][-1] < d: return s
    p = [list(x) for x in s]
    p[a].pop(); p[b].append(d)
    return tuple(tuple(x) for x in p)
MOVES = ["m12","m13","m21","m23","m31","m32"]
def apply(s, seq):
    for mv in seq: s = move(s, int(mv[1]), int(mv[2]))
    return s
# BFS with paths
prev = {start: None}; order = [start]; q = deque([start])
while q:
    s = q.popleft()
    for mv in MOVES:
        t = apply(s, [mv])
        if t not in prev: prev[t] = (s, mv); order.append(t); q.append(t)
def path(s):
    out = []
    while prev[s]: s, mv = prev[s]; out.append(mv)
    return out[::-1]
claims = {"H1": ("m23 m23", "m23"), "H2": ("m21 m31", "m31 m21"), "H3": ("m23 m32", "-"),
          "H4": ("m13 m31 m13", "m13"), "H5": ("m32 m31", "m31 m32")}
parse = lambda x: [] if x == "-" else x.split()
laws = []
print("reachable", len(order))
for name, (l, r) in claims.items():
    for s in order:  # BFS order -> first found is shortest
        if apply(s, parse(l)) != apply(s, parse(r)):
            p = path(s)
            laws.append({"claim": name, "holds": False, "length": len(p), "moves": " ".join(p) or "-"}); break
    else:
        laws.append({"claim": name, "holds": True})
for x in laws: print(x)
import json
json.dump({"ring": "m**(n-1) if n % 2 == 0 else (m**n//2 if m % 2 == 0 else m**n)", "laws": laws},
          open("answers.json", "w"), indent=1)
