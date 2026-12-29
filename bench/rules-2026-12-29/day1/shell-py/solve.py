import json
from collections import deque
import game

MOVES = ["a", "b"]
key = lambda s: tuple(sorted(game.observe(s).items()))

def bfs(moves):
    s0 = game.start()
    dist = {key(s0): 0}; states = {key(s0): s0}
    q = deque([s0]); shortest = None
    while q:
        s = q.popleft(); d = dist[key(s)]
        if game.won(s) and shortest is None:
            shortest = d
        for m in moves:
            t = game.move(s, m)
            if key(t) not in dist:
                dist[key(t)] = d + 1; states[key(t)] = t; q.append(t)
    return shortest, states

shortest, states = bfs(MOVES)

def run(s, seq):
    for m in seq.split():
        if m != "-":
            s = game.move(s, m)
    return key(s)

pairs = [("a b a", "b a b"), ("a a", "-"), ("a b", "b a"),
         ("a b a b", "b a"), ("a b a b a b", "-"), ("a b b a", "b a a b")]
same = [all(run(s, x) == run(s, y) for s in states.values()) for x, y in pairs]

_, only_a = bfs(["a"])
target = (("p1", 3), ("p2", 2), ("p3", 1))
ans = {"shortest": shortest, "reachable": len(states), "same": same,
       "canReach": target in only_a}
json.dump(ans, open("answers.json", "w"))
print(ans)
