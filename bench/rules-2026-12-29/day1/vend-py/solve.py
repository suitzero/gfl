import json
from collections import deque
import game

MOVES = ['n', 'd', 'r', 'p']
key = lambda s: tuple(sorted(game.observe(s).items()))

s0 = game.start()
dist = {key(s0): 0}; states = {key(s0): s0}
q = deque([s0]); shortest = None
while q:
    s = q.popleft(); k = key(s)
    if game.won(s) and shortest is None: shortest = dist[k]
    for m in MOVES:
        t = game.move(s, m); kt = key(t)
        if kt not in dist:
            dist[kt] = dist[k] + 1; states[kt] = t; q.append(t)

def run(s, seq):
    for m in seq.split():
        if m != '-': s = game.move(s, m)
    return s

pairs = [("n n", "d"), ("r r", "r"), ("p r", "r p"), ("d d d", "d d d d"),
         ("d n p", "n d p"), ("r n", "n r n")]
same = [all(key(run(s, a)) == key(run(s, b)) for s in states.values()) for a, b in pairs]
canReach = (('credit', 25), ('stock', 0)) in dist
ans = {"shortest": shortest, "reachable": len(dist), "same": same, "canReach": canReach}
print(ans)
json.dump(ans, open('answers.json', 'w'))
