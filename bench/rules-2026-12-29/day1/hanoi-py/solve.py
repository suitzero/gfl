import json
from collections import deque
import game

def key(s): return tuple(sorted(game.observe(s).items()))

start = game.start()
dist = {key(start): 0}
states = {key(start): start}
q = deque([start]); shortest = None
while q:
    s = q.popleft()
    if game.won(s) and shortest is None: shortest = dist[key(s)]
    for m in game.MOVES:
        t = game.move(s, m)
        if key(t) not in dist:
            dist[key(t)] = dist[key(s)] + 1; states[key(t)] = t; q.append(t)

def run(s, seq):
    for m in seq.split():
        if m != "-": s = game.move(s, m)
    return key(s)

pairs = [("m12 m21", "-"), ("m12 m12", "m12"), ("m12 m23", "m13"),
         ("m12 m13 m21", "m13 m12 m31"), ("m12 m21 m12", "m12"),
         ("m13 m31 m13 m31", "m13 m31")]
same = [all(run(s, a) == run(s, b) for s in states.values()) for a, b in pairs]
target = (("d1", 2), ("d2", 2), ("d3", 1))
ans = {"shortest": shortest, "reachable": len(states), "same": same, "canReach": target in dist}
print(ans)
json.dump(ans, open("answers.json", "w"))
