from collections import deque
import game

MOVES = [f"t{r}{c}" for r in range(1, 5) for c in range(1, 5)]
key = lambda s: tuple(sorted(game.observe(s).items()))

s0 = game.start()
dist = {key(s0): 0}
states = [s0]
q = deque([s0])
shortest = None
while q:
    s = q.popleft()
    if game.won(s) and shortest is None:
        shortest = dist[key(s)]
    for m in MOVES:
        t = game.move(s, m)
        if key(t) not in dist:
            dist[key(t)] = dist[key(s)] + 1
            states.append(t)
            q.append(t)

def run(s, seq):
    for m in seq.split():
        if m != "-":
            s = game.move(s, m)
    return s

pairs = [
    ("t11 t11", "-"),
    ("t11 t23", "t23 t23 t23 t11"),
    ("t11 t13 t22 t24 t31 t33 t42 t44", "t12 t14 t21 t23 t32 t34 t41 t43"),
    ("t11 t14 t22 t23 t32 t33 t41 t44", "-"),
    ("t11 t12", "t21 t22"),
    ("t12 t13 t21 t24 t31 t34 t42 t43", "-"),
]
same = [all(key(run(s, a)) == key(run(s, b)) for s in states) for a, b in pairs]
target = {f"c{r}{c}": 0 for r in range(1, 5) for c in range(1, 5)}
target["c11"] = 1
canReach = tuple(sorted(target.items())) in dist
import json
ans = {"shortest": shortest, "reachable": len(dist), "same": same, "canReach": canReach}
print(ans)
json.dump(ans, open("answers.json", "w"))
