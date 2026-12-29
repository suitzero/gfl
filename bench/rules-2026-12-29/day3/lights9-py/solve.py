import itertools, json, game
names = game.NAMES
idx = {k: i for i, k in enumerate(names)}
def vec_of_state(s):
    return sum(1 << idx[k] for k in s)
empty = frozenset()
col = {m: vec_of_state(game.move(empty, "t" + m)) for m in names}  # effect of each move
def seqvec(seq):
    v = 0
    for m in seq:
        v ^= col[m[1:]]
    return v
# Gaussian elimination: express target as combination of moves
def solve(target):
    rows = [(col[m], 1 << i) for i, m in enumerate(names)]  # (effect, which moves)
    basis = {}  # pivot bit -> (effect, combo)
    kernel = []
    for e, comb in rows:
        for p in sorted(basis, reverse=True):
            if e >> p & 1:
                e ^= basis[p][0]; comb ^= basis[p][1]
        if e:
            basis[e.bit_length() - 1] = (e, comb)
        else:
            kernel.append(comb)
    t, comb = target, 0
    for p in sorted(basis, reverse=True):
        if t >> p & 1:
            t ^= basis[p][0]; comb ^= basis[p][1]
    return (comb if t == 0 else None), kernel, len(basis)
s0 = vec_of_state(game.start())
part, kernel, rank = solve(s0)
best = None
for bits in itertools.product([0, 1], repeat=len(kernel)):
    c = part
    for b, k in zip(bits, kernel):
        if b: c ^= k
    w = bin(c).count("1")
    best = w if best is None else min(best, w)
# verify a shortest via game
reachable = 2 ** rank
pairs = [("t11 t11", "-"), ("t11 t22 t33", "t33 t11 t22"), ("t11 t12", "t21 t22"),
         ("t11 t13 t15 t17 t19 t31 t33 t35 t37 t39 t51 t53 t55 t57 t59 t71 t73 t75 t77 t79 t91 t93 t95 t97 t99", "-"),
         ("t12 t21 t23 t32", "t22 t22"), ("t11 t19 t91 t99", "t55")]
def sp(x): return [] if x == "-" else x.split()
same = [seqvec(sp(a)) == seqvec(sp(b)) for a, b in pairs]
target = 1 << idx["11"]
can = solve(s0 ^ target)[0] is not None
print(rank, len(kernel), best, reachable, same, can)
ans = {"shortest": best, "reachable": str(reachable) if reachable > 2**53 else reachable, "same": same, "canReach": can}
json.dump(ans, open("answers.json", "w"))
print(ans)
