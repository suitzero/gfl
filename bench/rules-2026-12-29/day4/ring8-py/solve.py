import json, random, itertools
import game

N, M = 8, 12
T = game.TARGET

def counts_for(target, c1):
    # move counts c (c[i]=times a{i+1}); wheel i gets c[i] + c[i-1]
    c = [0]*N
    c[0] = c1 % M
    for i in range(1, N):
        c[i] = (target[i] - c[i-1]) % M
    ok = (c[0] + c[N-1]) % M == target[0] % M
    return c if ok else None

def apply(seq, s):
    for m in seq:
        s = game.move(s, m)
    return s

# shortest: moves commute, so a solution is a count vector; enumerate the 12 free choices
best = None
for c1 in range(M):
    c = counts_for(T, c1)
    if c:
        seq = [f"a{i+1}" for i in range(N) for _ in range(c[i])]
        assert game.won(apply(seq, game.start()))
        best = sum(c) if best is None else min(best, sum(c))

# reachable: image of Z12^8 under c -> (c[i]+c[i-1]); kernel has 12 elements (c1 free, alt sum constraint)
ker = sum(1 for c1 in range(M) if counts_for((0,)*N, c1))
reachable = M**N // ker

# sanity: BFS on a smaller analogue (mod 4) to confirm formula style
def bfs(mod):
    from collections import deque
    st = (0,)*N; seen = {st}; q = deque([st])
    while q:
        s = q.popleft()
        for i in range(N):
            t = list(s); t[i]=(t[i]+1)%mod; t[(i+1)%N]=(t[(i+1)%N]+1)%mod; t=tuple(t)
            if t not in seen: seen.add(t); q.append(t)
    return len(seen)
assert bfs(4) == 4**7 and bfs(3) == 3**7

pairs = [("a1 a2","a2 a1"),("a1 a3 a5 a7","a2 a4 a6 a8"),(" ".join(["a1"]*12),"-"),
         ("a1 a2 a3 a4 a5 a6 a7 a8","a1 a1 a3 a3 a5 a5 a7 a7"),("a1 a3","a2 a4"),("a1 a1","a2 a8")]
def parse(s): return [] if s.strip()=="-" else s.split()
same = []
for a, b in pairs:
    A, B = parse(a), parse(b)
    # each sequence is a translation, so one start state decides it; also spot-check random reachable states
    r = apply(A, game.start()) == apply(B, game.start())
    for _ in range(200):
        s = apply(random.choices(game.MOVES, k=random.randint(0,60)), game.start())
        assert (apply(A,s)==apply(B,s)) == r
    same.append(r)

goal = (1,0,0,0,0,0,0,0)
canReach = any(counts_for(goal, c1) for c1 in range(M))

ans = {"shortest": best, "reachable": reachable, "same": same, "canReach": canReach}
print(ans)
json.dump(ans, open("answers.json","w"))
