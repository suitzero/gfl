N = 6
START = [[2,2,0,0,2,1],[0,0,2,0,1,2],[0,1,0,1,0,0],[0,1,0,1,0,2],[2,1,1,2,2,2],[1,2,0,0,1,2]]

def start():
    return tuple(tuple(row) for row in START)

def move(state, name):
    r, c = int(name[1]) - 1, int(name[2]) - 1
    g = [list(row) for row in state]
    for dr, dc in ((0,0),(1,0),(-1,0),(0,1),(0,-1)):
        rr, cc = r + dr, c + dc
        if 0 <= rr < N and 0 <= cc < N:
            g[rr][cc] = (g[rr][cc] + 1) % 3
    return tuple(tuple(row) for row in g)

def observe(state):
    return {f"c{r+1}{c+1}": state[r][c] for r in range(N) for c in range(N)}

def won(state):
    return all(v == 0 for row in state for v in row)
