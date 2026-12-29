import itertools, json, game
N=6; n=36
names=[f"t{r}{c}" for r in range(1,7) for c in range(1,7)]
cells=[f"c{r}{c}" for r in range(1,7) for c in range(1,7)]
zero=tuple(tuple(0 for _ in range(6)) for _ in range(6))
def vec(st): o=game.observe(st); return [o[k] for k in cells]
cols=[vec(game.move(zero,m)) for m in names]  # effect of each move
# Gaussian elim mod 3 on augmented A x = b
def solve(b):
    A=[[cols[j][i] for j in range(n)]+[b[i]%3] for i in range(n)]
    piv=[];row=0
    for col in range(n):
        p=next((i for i in range(row,n) if A[i][col]),None)
        if p is None: continue
        A[row],A[p]=A[p],A[row]
        inv=A[row][col]  # 1 or 2, self-inverse mod 3
        A[row]=[(x*inv)%3 for x in A[row]]
        for i in range(n):
            if i!=row and A[i][col]:
                f=A[i][col]; A[i]=[(A[i][k]-f*A[row][k])%3 for k in range(n+1)]
        piv.append(col); row+=1
    rank=row
    if any(A[i][n] for i in range(rank,n)): return rank,None,None
    free=[c for c in range(n) if c not in piv]
    x0=[0]*n
    for i,c in enumerate(piv): x0[c]=A[i][n]
    basis=[]
    for f in free:
        v=[0]*n; v[f]=1
        for i,c in enumerate(piv): v[c]=(-A[i][f])%3
        basis.append(v)
    return rank,x0,basis
s=vec(game.start())
rank,x0,basis=solve([(-v)%3 for v in s])
best=None
for coefs in itertools.product(range(3),repeat=len(basis)):
    x=[(x0[k]+sum(c*b[k] for c,b in zip(coefs,basis)))%3 for k in range(n)]
    t=sum(x)
    if best is None or t<best[0]: best=(t,x)
# verify
st=game.start()
for k,m in enumerate(names):
    for _ in range(best[1][k]): st=game.move(st,m)
assert game.won(st)
print("rank",rank,"nullity",len(basis),"shortest",best[0])
def eff(seq):
    v=[0]*n
    for m in seq.split():
        if m=='-': continue
        j=names.index(m); v=[(a+b)%3 for a,b in zip(v,cols[j])]
    return v
pairs=[("t11 t11 t11","-"),("t11 t22","t22 t11"),("t11 t11","t11 t11 t11 t11 t11"),("t11 t12","t21 t22"),
("t11 t13 t15 t31 t33 t35 t51 t53 t55","t22 t24 t26 t42 t44 t46 t62 t64 t66"),("t12 t21","t11 t11 t22 t22")]
same=[eff(a)==eff(b) for a,b in pairs]
tgt=[1]+[0]*35
_,xr,_=solve([(t-v)%3 for t,v in zip(tgt,s)])
ans={"shortest":best[0],"reachable":3**rank,"same":same,"canReach":xr is not None}
print(ans); json.dump(ans,open("answers.json","w"))
