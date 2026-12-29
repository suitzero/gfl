"""Lights out, 4 by 4."""

N = 4
LIT_AT_START = {(1, 1), (2, 1), (2, 2), (3, 1), (3, 2), (3, 4), (4, 1), (4, 2), (4, 4)}


def start():
    return frozenset(LIT_AT_START)


def move(state, name):
    r, c = int(name[1]), int(name[2])
    flips = {(r, c), (r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)}
    flips = {(i, j) for i, j in flips if 1 <= i <= N and 1 <= j <= N}
    return frozenset(state ^ flips)


def observe(state):
    return {f"c{r}{c}": int((r, c) in state) for r in range(1, N + 1) for c in range(1, N + 1)}


def won(state):
    return not state
