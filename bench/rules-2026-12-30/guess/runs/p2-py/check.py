import time
from math import gcd, factorial
from game2 import rec
skip="m**n//gcd(2,m) if n%2==1 else (m**n//gcd(2,m)**2 if n%4==2 else m**(n-2))"
oneway="2**(2*(n+2)**2)//(2**(4*n+8)-2**(2*n+5)-2)%2**(2*n+4)-1"
f=lambda n,m: m**n//gcd(2,m) if n%2==1 else (m**n//gcd(2,m)**2 if n%4==2 else m**(n-2))
for n in range(3,300):
    for m in range(2,12): assert eval(skip)==f(n,m),(n,m)
for n in range(1,600): assert eval(oneway)==rec(n),n
t=time.time(); n=2000; eval(oneway); print('n=2000 secs',time.time()-t)
