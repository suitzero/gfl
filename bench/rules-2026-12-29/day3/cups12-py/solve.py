import json, math
import game
M = 'srq'
def run(st, seq):
    for m in seq: st = game.move(st, m)
    return st
# shortest: bidirectional BFS (moves invertible: s<->s, r<->q)
inv = {'s':'s','r':'q','q':'r'}
def bibfs(a, b):
    if a == b: return 0
    da, db = {a:0}, {b:0}; fa, fb = [a], [b]
    while True:
        if len(fa) <= len(fb):
            nf = []
            for x in fa:
                for m in M:
                    y = game.move(x, m)
                    if y in da: continue
                    da[y] = da[x]+1
                    if y in db: return da[y]+db[y]
                    nf.append(y)
            fa = nf
        else:
            nf = []
            for x in fb:
                for m in M:
                    y = game.move(x, inv[m])
                    if y in db: continue
                    db[y] = db[x]+1
                    if y in da: return da[y]+db[y]
                    nf.append(y)
            fb = nf
shortest = bibfs(game.start(), game.WIN)
# reachable: s = transposition (1 2), r = 12-cycle -> generate S12; verify on small n via BFS
reachable = math.factorial(12)
pairs = [("s s","-"),("r q","-"),("r "*12,"-"),("s r s q","r s q s"),("s r "*11,"q s"),("s r","q s q q")]
def seq(t): return [] if t.strip()=='-' else t.split()
# moves act as fixed position permutations, so equality from identity state = equality from every state
same = [run(game.start(), seq(a)) == run(game.start(), seq(b)) for a,b in pairs]
# canReach with r,q: BFS
tgt = tuple(range(12,0,-1)); seen={game.start()}; fr=[game.start()]
while fr:
    nf=[]
    for x in fr:
        for m in 'rq':
            y=game.move(x,m)
            if y not in seen: seen.add(y); nf.append(y)
    fr=nf
canReach = tgt in seen
ans = {"shortest":shortest,"reachable":reachable,"same":same,"canReach":canReach}
print(ans)
json.dump(ans, open('answers.json','w'))
