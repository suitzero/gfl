import json
from collections import deque
import game

MOVES = ["f", "l", "r"]
s0 = game.start()
key = lambda s: tuple(sorted(game.observe(s).items()))
dist = {key(s0): 0}; states = {key(s0): s0}; q = deque([s0]); shortest = None
while q:
    s = q.popleft()
    if game.won(s) and shortest is None:
        shortest = dist[key(s)]
    for m in MOVES:
        t = game.move(s, m)
        if key(t) not in dist:
            dist[key(t)] = dist[key(s)] + 1; states[key(t)] = t; q.append(t)

def run(s, seq):
    for m in seq.split():
        if m != "-":
            s = game.move(s, m)
    return s

pairs = [("l r", "-"), ("l l", "r r"), ("l l l l", "-"), ("f l", "l f"),
         ("f f f f", "f f f"), ("l l f l l f", "f l l f l l")]
same = [all(key(run(s, a)) == key(run(s, b)) for s in states.values()) for a, b in pairs]
target = (("h", 0), ("x", 3), ("y", 0))
ans = {"shortest": shortest, "reachable": len(states), "same": same, "canReach": target in dist}
print(ans)
json.dump(ans, open("answers.json", "w"))
