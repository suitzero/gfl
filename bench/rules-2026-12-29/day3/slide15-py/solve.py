import json, sys, math
import game

S = game.start()

def parity_ok(s):
    a = [x for x in s if x]
    inv = sum(1 for i in range(len(a)) for j in range(i+1, len(a)) if a[i] > a[j])
    row_from_bottom = 4 - s.index(0) // 4
    return (inv + row_from_bottom) % 2 == 1  # 4-wide rule: solvable iff inv + blank row from bottom is odd

print("start solvable", parity_ok(S))
target = (1,2,3,4,5,6,7,8,9,10,11,12,13,15,14,0)
print("target solvable", parity_ok(target))

def run(s, seq):
    for m in seq:
        s = game.move(s, m)
    return s

pairs = [("llll","lll"),("ud",""),("lurdruld","uldrdlur"),("rdlu"*3,""),("uuuud","uuud"),("lrlr","lr")]
same = []
for a, b in pairs:
    ok = True
    for bpos in range(16):
        labels = [t for t in range(1, 16)]
        s = labels[:bpos] + [0] + labels[bpos:]
        s = tuple(s)
        if run(s, a) != run(s, b):
            ok = False
    same.append(ok)
print("same", same)
