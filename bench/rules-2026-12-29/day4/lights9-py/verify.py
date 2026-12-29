import itertools, game
from solve import part, kernel, names
best=None
for bits in itertools.product([0,1],repeat=len(kernel)):
    c=part
    for b,k in zip(bits,kernel):
        if b: c^=k
    if best is None or bin(c).count("1")<bin(best).count("1"): best=c
s=game.start()
seq=["t"+names[i] for i in range(81) if best>>i&1]
for m in seq: s=game.move(s,m)
print(len(seq), game.won(s))
