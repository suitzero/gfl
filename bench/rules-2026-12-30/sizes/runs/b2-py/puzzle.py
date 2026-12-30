from collections import deque
D = {'u': -3, 'd': 3, 'l': -1, 'r': 1}
def move(s, m):
    e = s.index(0); r, c = divmod(e, 3)
    if (m == 'u' and r == 0) or (m == 'd' and r == 2) or (m == 'l' and c == 0) or (m == 'r' and c == 2):
        return s
    t = list(s); n = e + D[m]; t[e], t[n] = t[n], t[e]; return tuple(t)
def run(s, seq):
    for m in seq.split():
        if m != '-': s = move(s, m)
    return s
start = (1,2,3,4,5,6,7,8,0)
par = {start: None}; order = [start]; q = deque([start])
while q:
    s = q.popleft()
    for m in 'udlr':
        t = move(s, m)
        if t not in par:
            par[t] = (s, m); order.append(t); q.append(t)
def path(s):
    ms = []
    while par[s]: s, m = par[s]; ms.append(m)
    return ms[::-1]
claims = [("S1","l r l","l"),("S2","d d","d"),("S3","d r","r d"),("S4","u u u","u u"),("S5","u d","-")]
out = []
for name, a, b in claims:
    bad = next((s for s in order if run(s, a) != run(s, b)), None)
    if bad is None: out.append({"claim": name, "holds": True})
    else:
        p = path(bad)
        out.append({"claim": name, "holds": False, "length": len(p), "moves": " ".join(p) or "-"})
print(len(order)); print(out)
import json
topspin = "(factorial(n) if n % 2 == 1 else 2*factorial(n//2)**2) if w == 3 else (factorial(n) if n % 2 == 0 else factorial(n)//2)"
json.dump({"topspin": topspin, "laws": out}, open("answers.json", "w"), indent=1)
