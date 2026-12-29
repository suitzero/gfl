import json, game
from sympy.combinatorics import Permutation, PermutationGroup
M = ['r','l','t']
# position permutations: apply move to identity state of indices 0..19
def perm(name):
    s = game.move(tuple(range(20)), name)  # s[k] = old index at new position k
    return list(s)
gens = [Permutation(perm(m)) for m in M]
G = PermutationGroup(gens)
order = G.order()
def run(seq, st):
    for m in seq: st = game.move(st, m)
    return st
# same: compare on start and on a set of random reachable states (and as permutations)
import random
def reach_rand(k):
    st = game.start()
    for _ in range(k): st = game.move(st, random.choice(M))
    return st
pairs = [("t t","-"),("r l","-"),(" ".join(["r"]*20),"-"),("t r t l","r t l t"),("t r r r r t l l l l","r r r r t l l l l t"),("r t","t r")]
same = []
probe = [tuple(range(20))] + [reach_rand(200) for _ in range(50)]
for a,b in pairs:
    A = [] if a=="-" else a.split(); B = [] if b=="-" else b.split()
    same.append(all(run(A,p)==run(B,p) for p in probe))
# canReach: target perm in group
target = [2,1]+list(range(3,21))
tp = Permutation([x-1 for x in target])
can = G.contains(tp)
# shortest: bidirectional BFS
start = game.start()
goal = tuple([5,1,2,6]+list(range(7,21))+[3,4])
inv = {'r':'l','l':'r','t':'t'}
fa = {start:0}; fb = {goal:0}; qa=[start]; qb=[goal]; best=None
while best is None:
    if len(qa) <= len(qb): F,O,q = fa,fb,qa
    else: F,O,q = fb,fa,qb
    nq=[]
    for s in q:
        for m in M:
            n = game.move(s,m)  # moves self-inverse set: inverse of r is l, both in M
            if n not in F:
                F[n]=F[s]+1; nq.append(n)
                if n in O:
                    c = F[n]+O[n]
                    best = c if best is None else min(best,c)
    q[:] = nq
print(order, same, can, best)
json.dump({"shortest":best,"reachable":str(order),"same":same,"canReach":bool(can)}, open("answers.json","w"))
