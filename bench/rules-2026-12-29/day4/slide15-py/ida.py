import sys, time
import game
S = list(game.start())
GOAL = game.GOAL
gr = {t: divmod(i, 4) for i, t in enumerate(GOAL) if t}
MD = [[0]*16 for _ in range(16)]
for t in range(1, 16):
    for p in range(16):
        r, c = divmod(p, 4); gr_, gc = gr[t]
        MD[t][p] = abs(r-gr_) + abs(c-gc)

def lc(s):
    # linear conflict
    tot = 0
    for r in range(4):
        row = [s[r*4+c] for c in range(4) if s[r*4+c] and gr[s[r*4+c]][0] == r]
        cols = [gr[t][1] for t in row]
        tot += 2 * _conf(cols)
    for c in range(4):
        col = [s[r*4+c] for r in range(4) if s[r*4+c] and gr[s[r*4+c]][1] == c]
        rows = [gr[t][0] for t in col]
        tot += 2 * _conf(rows)
    return tot

def _conf(seq):
    # min removals to make increasing = len - LIS
    n = len(seq)
    if n < 2: return 0
    lis = [1]*n
    for i in range(n):
        for j in range(i):
            if seq[j] < seq[i]: lis[i] = max(lis[i], lis[j]+1)
    return n - max(lis)

def h(s):
    return sum(MD[t][p] for p, t in enumerate(s) if t) + lc(s)

NB = []
for p in range(16):
    r, c = divmod(p, 4); l = []
    if r > 0: l.append((p-4, 'u'))
    if r < 3: l.append((p+4, 'd'))
    if c > 0: l.append((p-1, 'l'))
    if c < 3: l.append((p+1, 'r'))
    NB.append(l)
OPP = {'u':'d','d':'u','l':'r','r':'l'}

path = []
nodes = 0
def search(s, b, g, bound, last):
    global nodes
    nodes += 1
    f = g + h(s)
    if f > bound: return f
    if tuple(s) == GOAL: return -1
    mn = 10**9
    for n, m in NB[b]:
        if last and OPP[m] == last: continue
        s[b], s[n] = s[n], 0
        path.append(m)
        t = search(s, n, g+1, bound, m)
        if t == -1: return -1
        if t < mn: mn = t
        path.pop()
        s[n], s[b] = s[b], 0
    return mn

bound = h(S); t0 = time.time()
print("h0", bound, flush=True)
while True:
    t = search(S, S.index(0), 0, bound, None)
    if t == -1: break
    print("bound", bound, "->", t, nodes, round(time.time()-t0,1), flush=True)
    bound = t
print("solution", len(path), ''.join(path))
