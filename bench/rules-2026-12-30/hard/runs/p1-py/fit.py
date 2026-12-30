"""Extra checks: Hanoi BFS at n=12,13; fit linear recurrences (with constant) to each sequence."""
from fractions import Fraction
from solve import hanoi_bfs, hanoi_tower, ring_count, board_count

def solve_lin(A, b):
    n = len(A); M = [row[:] + [bb] for row, bb in zip(A, b)]
    for c in range(n):
        p = next((r for r in range(c, n) if M[r][c] != 0), None)
        if p is None: return None
        M[c], M[p] = M[p], M[c]
        for r in range(n):
            if r != c and M[r][c] != 0:
                f = M[r][c] / M[c][c]; M[r] = [x - f * y for x, y in zip(M[r], M[c])]
    return [M[i][n] / M[i][i] for i in range(n)]

def fit(seq, maxord=6):
    seq = [Fraction(x) for x in seq]
    for d in range(1, maxord + 1):
        rows = [[seq[i - j] for j in range(1, d + 1)] + [1] for i in range(d, d + d + 1)]
        coef = solve_lin(rows, [seq[i] for i in range(d, 2 * d + 1)])
        if coef is None: continue
        if all(sum(c * seq[i - j] for j, c in enumerate(coef[:d], 1)) + coef[d] == seq[i] for i in range(d, len(seq))):
            return [str(c) for c in coef]

ht = hanoi_tower(40)
for n in (12, 13):
    print(n, hanoi_bfs(n), ht[n])
print("hanoi rec", fit([ht[n] for n in range(1, 41)]))
print("ring rec", fit([ring_count(n) for n in range(6, 70)]))
print("board rec", fit([board_count(n) for n in range(1, 40)]))
