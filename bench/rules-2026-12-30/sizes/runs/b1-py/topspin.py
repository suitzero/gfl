import sys
from math import factorial
from collections import deque

def moves(n, w):
    r = tuple(list(range(1, n)) + [0])          # new[k] = old[k+1]
    l = tuple([n-1] + list(range(0, n-1)))
    t = tuple(list(range(w-1, -1, -1)) + list(range(w, n)))
    return [r, l, t]

def count(n, w):
    gens = moves(n, w)
    start = tuple(range(n))
    seen = {start}
    q = deque([start])
    while q:
        s = q.popleft()
        for g in gens:
            ns = tuple(s[i] for i in g)
            if ns not in seen:
                seen.add(ns); q.append(ns)
    return len(seen)

if __name__ == "__main__":
    for w in (3, 4):
        for n in range(6, int(sys.argv[1]) + 1):
            c = count(n, w)
            print(w, n, c, factorial(n) // c, c * 1.0 / factorial(n))
