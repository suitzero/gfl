from collections import deque
def bfs(n):
    start=(0,)*n  # peg of each disc (index 0 = smallest)
    goal=(1,)*n
    dist={start:0}; q=deque([start])
    while q:
        s=q.popleft()
        if s==goal: return dist[s]
        for p in range(3):
            d=next((i for i in range(n) if s[i]==p),None)
            if d is None: continue
            t=(p+1)%3
            top=next((i for i in range(n) if s[i]==t),None)
            if top is not None and top<d: continue
            u=list(s); u[d]=t; u=tuple(u)
            if u not in dist: dist[u]=dist[s]+1; q.append(u)
def rec(n):
    Q,R=0,0
    for _ in range(n): Q,R=2*R+1,2*R+Q+2
    return Q
def formula(n):
    return round(((1+3**0.5)**(n+1) - (1-3**0.5)**(n+1))/(4*3**0.5))-1
if __name__=="__main__":
  for n in range(1,11): print(n,bfs(n),rec(n))
  print({k:rec(k) for k in (14,18,22,30)})
