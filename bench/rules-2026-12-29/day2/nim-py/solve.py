import json
from collections import deque
import game

M = game.MOVES
key = lambda s: tuple(sorted(game.observe(s).items()))
s0 = game.start()
dist = {key(s0): 0}; states = {key(s0): s0}; q = deque([s0]); shortest = None
while q:
    s = q.popleft(); d = dist[key(s)]
    if game.won(s) and shortest is None: shortest = d
    for m in M:
        t = game.move(s, m)
        if key(t) not in dist:
            dist[key(t)] = d + 1; states[key(t)] = t; q.append(t)

def run(s, seq):
    for m in seq.split():
        if m != "-": s = game.move(s, m)
    return s
pairs = [("a1 b1","b1 a1"),("a1 a1","a2"),("c5 c5","c5"),("a3 a1","a3"),("b2 b2","b4"),("a1 a2","a2 a1")]
same = [all(key(run(s,a)) == key(run(s,b)) for s in states.values()) for a,b in pairs]
target = tuple(sorted({"x":0,"y":0,"z":0,"turn":1,"winner":2}.items()))

from functools import lru_cache
@lru_cache(None)
def p1wins(s):
    # player 1 can force a win from s (only real moves change state)
    if game.won(s): return s[2] == 1
    succ = [game.move(s, m) for m in M]; succ = [t for t in succ if t != s]
    if s[1] == 1: return any(p1wins(t) for t in succ)
    return all(p1wins(t) for t in succ)
wm = [m for m in M if game.move(s0, m) != s0 and p1wins(game.move(s0, m))]
print(wm)
ans = {"shortest": shortest, "reachable": len(dist), "same": same,
       "canReach": target in dist, "winningMove": wm[0] if wm else None}
print(ans)
json.dump(ans, open("answers.json", "w"))
