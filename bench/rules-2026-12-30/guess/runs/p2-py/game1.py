from math import gcd
def reach(n,m):
    start=(0,)*n; seen={start}; st=[start]
    while st:
        s=st.pop()
        for i in range(n):
            t=list(s); t[i]=(t[i]+1)%m; j=(i+2)%n; t[j]=(t[j]+1)%m; t=tuple(t)
            if t not in seen: seen.add(t); st.append(t)
    return len(seen)
f=lambda n,m: m**n//gcd(2,m) if n%2==1 else (m**n//gcd(2,m)**2 if n%4==2 else m**(n-2))
for n in range(3,9):
    for m in range(2,7):
        if m**n>2e6: continue
        r=reach(n,m); print(n,m,r,f(n,m),'OK' if r==f(n,m) else 'BAD')
