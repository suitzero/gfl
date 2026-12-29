# verify the "s and r generate all of S_n" claim by full BFS for small n
import math
for n in range(2,9):
    st=tuple(range(n)); seen={st}; fr=[st]
    while fr:
        nf=[]
        for x in fr:
            for y in ((x[1],x[0])+x[2:], x[1:]+x[:1], x[-1:]+x[:-1]):
                if y not in seen: seen.add(y); nf.append(y)
        fr=nf
    print(n, len(seen), math.factorial(n))
