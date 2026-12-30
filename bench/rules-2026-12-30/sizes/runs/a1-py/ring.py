from collections import deque
def reach(n, m):
    start = (0,)*n
    seen = {start}; q = deque([start])
    while q:
        s = q.popleft()
        for i in range(n):
            t = list(s); t[i] = (t[i]+1) % m; t[(i+1) % n] = (t[(i+1) % n]+1) % m
            t = tuple(t)
            if t not in seen: seen.add(t); q.append(t)
    return len(seen)
f = lambda n, m: m**(n-1) if n % 2 == 0 else (m**n//2 if m % 2 == 0 else m**n)
ok = True
for n in range(2, 8):
    for m in range(2, 7):
        if m**n > 300000: continue
        r = reach(n, m)
        if r != f(n, m): ok = False; print("MISMATCH", n, m, r, f(n, m))
print("all match" if ok else "fail")
