import json
from collections import deque
import game
s0 = game.start()
dist = {s0: 0}; q = deque([s0])
while q:
    s = q.popleft()
    for m in game.MOVES:
        t = game.move(s, m)
        if t not in dist:
            dist[t] = dist[s] + 1; q.append(t)
shortest = min(d for s, d in dist.items() if game.won(s))
reach = len({tuple(sorted(game.observe(s).items())) for s in dist})
def run(s, seq):
    for m in seq.split():
        if m != "-": s = game.move(s, m)
    return s
pairs = [("m12 m12","m12"),("m13 m31","-"),("m12 m23 m31","m13 m32 m21"),
         ("m12 m13 m12 m13","m12 m13"),("m12 m21 m12","m12"),("m13 m12 m32","m12 m13 m23")]
same = [all(run(s,a)==run(s,b) for s in dist) for a,b in pairs]
target = (2,) + (3,)*11
ans = {"shortest": shortest, "reachable": reach, "same": same, "canReach": target in dist}
print(ans); json.dump(ans, open("answers.json","w"))
