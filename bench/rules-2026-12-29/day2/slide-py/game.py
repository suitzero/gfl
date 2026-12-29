"""Sliding puzzle, 2 rows by 3 columns. State: tuple of 6 tiles, cells 1..6, 0 = blank."""

ROWS, COLS = 2, 3
DELTA = {"u": (-1, 0), "d": (1, 0), "l": (0, -1), "r": (0, 1)}
WIN = (1, 2, 3, 4, 5, 0)


def start():
    return (4, 1, 3, 0, 2, 5)


def move(state, name):
    b = state.index(0)
    r, c = divmod(b, COLS)
    dr, dc = DELTA[name]
    nr, nc = r + dr, c + dc
    if not (0 <= nr < ROWS and 0 <= nc < COLS):
        return state
    n = nr * COLS + nc
    s = list(state)
    s[b], s[n] = s[n], s[b]
    return tuple(s)


def observe(state):
    return {f"t{i + 1}": v for i, v in enumerate(state)}


def won(state):
    return state == WIN
