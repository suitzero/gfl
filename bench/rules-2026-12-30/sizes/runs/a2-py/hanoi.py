from collections import deque
import json
MOVES = ["m12","m13","m21","m23","m31","m32"]
def apply(s, mv):
    a, b = int(mv[1])-1, int(mv[2])-1
    pegs = [list(p) for p in s]
    if not pegs[a]: return s
    d = pegs[a][-1]
    if pegs[b] and pegs[b][-1] < d: return s
    pegs[a].pop(); pegs[b].append(d)
    return tuple(tuple(p) for p in pegs)
def run(s, seq):
    for mv in seq: s = apply(s, mv)
    return s
start = ((4,3,2,1),(),())
# BFS with paths
path = {start: []}; q = deque([start])
while q:
    s = q.popleft()
    for mv in MOVES:
        t = apply(s, mv)
        if t not in path: path[t] = path[s] + [mv]; q.append(t)
print("reachable", len(path))
claims = {"H1": ("m23 m23","m23"), "H2": ("m21 m31","m31 m21"), "H3": ("m23 m32","-"),
          "H4": ("m13 m31 m13","m13"), "H5": ("m32 m31","m31 m32")}
def parse(x): return [] if x == "-" else x.split()
laws = []
order = sorted(path, key=lambda s: len(path[s]))  # BFS order -> shortest
for c, (l, r) in claims.items():
    L, R = parse(l), parse(r)
    w = next((s for s in order if run(s, L) != run(s, R)), None)
    if w is None: laws.append({"claim": c, "holds": True})
    else:
        laws.append({"claim": c, "holds": False, "length": len(path[w]), "moves": " ".join(path[w]) or "-"})
    print(laws[-1])
ring = "m**(n-1) if n % 2 == 0 else (m**n // 2 if m % 2 == 0 else m**n)"
json.dump({"ring": ring, "laws": laws}, open("answers.json","w"), indent=1)
