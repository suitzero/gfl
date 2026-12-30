from collections import deque
def reach(n, m):
    start = (0,)*n
    seen = {start}; q = deque([start])
    while q:
        s = q.popleft()
        for i in range(n):
            t = list(s); t[i] = (t[i]+1) % m; t[(i+1)%n] = (t[(i+1)%n]+1) % m
            t = tuple(t)
            if t not in seen: seen.add(t); q.append(t)
    return len(seen)
def formula(n, m):
    return m**(n-1) if n % 2 == 0 else (m**n//2 if m % 2 == 0 else m**n)
bad = 0
for n in range(2, 8):
    for m in range(2, 8):
        if m**n > 300000: continue
        r = reach(n, m); f = formula(n, m)
        print(n, m, r, f, "OK" if r == f else "MISMATCH")
        bad += r != f
print("mismatches", bad)
