"""4x4 sliding puzzle. State: tuple of 16 tiles, cells 1..16 row by row, 0 = blank."""

START = (10, 2, 0, 6, 7, 1, 12, 4, 13, 8, 15, 3, 9, 5, 14, 11)
GOAL = (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0)
DELTA = {'u': (-1, 0), 'd': (1, 0), 'l': (0, -1), 'r': (0, 1)}


def start():
    return START


def move(state, name):
    b = state.index(0)
    r, c = divmod(b, 4)
    dr, dc = DELTA[name]
    nr, nc = r + dr, c + dc
    if not (0 <= nr < 4 and 0 <= nc < 4):
        return state
    n = nr * 4 + nc
    s = list(state)
    s[b], s[n] = s[n], s[b]
    return tuple(s)


def observe(state):
    return {f"t{i + 1}": v for i, v in enumerate(state)}


def won(state):
    return state == GOAL
