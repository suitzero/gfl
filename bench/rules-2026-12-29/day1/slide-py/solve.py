import json
from collections import deque
import game

MOVES = "udlr"
s0 = game.start()
dist = {s0: 0}
q = deque([s0])
while q:
    s = q.popleft()
    for m in MOVES:
        t = game.move(s, m)
        if t not in dist:
            dist[t] = dist[s] + 1
            q.append(t)

shortest = min((d for s, d in dist.items() if game.won(s)), default=None)

def run(s, seq):
    for m in seq.split():
        if m != "-":
            s = game.move(s, m)
    return s

pairs = [("u d", "-"), ("l l l", "l l"), ("r l r l", "r l"),
         ("u l d r", "l u r d"), ("u u", "u"), ("l r", "r l")]
same = [all(run(s, a) == run(s, b) for s in dist) for a, b in pairs]
target = (2, 1, 3, 4, 5, 0)
ans = {"shortest": shortest, "reachable": len(dist), "same": same,
       "canReach": target in dist}
print(ans)
json.dump(ans, open("answers.json", "w"))
