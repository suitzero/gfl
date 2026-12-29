"""Robot in a walled 4x4 grid."""

SIZE = 4
GOAL = (3, 3)
# heading -> (dx, dy): 0 north, 1 east, 2 south, 3 west
STEP = {0: (0, 1), 1: (1, 0), 2: (0, -1), 3: (-1, 0)}
WALLS = {
    frozenset(p) for p in [
        ((1, 0), (1, 1)), ((2, 1), (3, 1)), ((2, 0), (3, 0)), ((1, 2), (2, 2)),
        ((1, 3), (2, 3)), ((3, 1), (3, 2)), ((0, 2), (1, 2)),
    ]
}


def start():
    return (0, 0, 0)


def move(state, name):
    x, y, h = state
    if name == "l":
        return (x, y, (h - 1) % 4)
    if name == "r":
        return (x, y, (h + 1) % 4)
    if name == "f":
        dx, dy = STEP[h]
        nx, ny = x + dx, y + dy
        if not (0 <= nx < SIZE and 0 <= ny < SIZE):
            return state
        if frozenset(((x, y), (nx, ny))) in WALLS:
            return state
        return (nx, ny, h)
    raise ValueError("unknown move: %r" % name)


def observe(state):
    x, y, h = state
    return {"x": x, "y": y, "h": h}


def won(state):
    return (state[0], state[1]) == GOAL
