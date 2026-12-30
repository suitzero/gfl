import sys
from collections import deque
from math import factorial
def count(n, w):
    start = tuple(range(1, n+1))
    seen = {start}; q = deque([start])
    while q:
        s = q.popleft()
        for t in (s[1:]+s[:1], s[-1:]+s[:-1], s[:w][::-1]+s[w:]):
            if t not in seen:
                seen.add(t); q.append(t)
    return len(seen)
for w in (3, 4):
    for n in range(6, 11):
        c = count(n, w)
        print(w, n, c, factorial(n)//c)
