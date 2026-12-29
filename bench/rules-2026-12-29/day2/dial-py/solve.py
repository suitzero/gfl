import json
from collections import deque
import game

MOVES = ["a", "b", "c"]
key = lambda s: tuple(sorted(game.observe(s).items()))

s0 = game.start()
dist = {key(s0): 0}
states = {key(s0): s0}
q = deque([s0]); shortest = None
while q:
    s = q.popleft(); d = dist[key(s)]
    if game.won(s) and shortest is None:
        shortest = d
    for m in MOVES:
        t = game.move(s, m); k = key(t)
        if k not in dist:
            dist[k] = d + 1; states[k] = t; q.append(t)

def run(s, seq):
    for m in seq.split():
        if m != "-":
            s = game.move(s, m)
    return s

pairs = [("a b", "b a"), ("a b c", "-"), ("a a a a a a", "-"),
         ("a b c a b c a b c", "-"), ("a a b", "c b b b b b b"), ("a c", "b a a")]
same = [all(key(run(s, x)) == key(run(s, y)) for s in states.values()) for x, y in pairs]
canReach = (("w1", 1), ("w2", 0), ("w3", 0)) in dist
ans = {"shortest": shortest, "reachable": len(dist), "same": same, "canReach": canReach}
print(ans)
json.dump(ans, open("answers.json", "w"))
