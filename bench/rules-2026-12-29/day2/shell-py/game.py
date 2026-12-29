"""Three cups: rules only."""

SWAPS = {"a": (0, 1), "b": (1, 2)}


def start():
    return (1, 2, 3)  # red, green, blue at positions 1, 2, 3


def move(state, name):
    i, j = SWAPS[name]
    s = list(state)
    s[i], s[j] = s[j], s[i]
    return tuple(s)


def observe(state):
    return {"p1": state[0], "p2": state[1], "p3": state[2]}


def won(state):
    return state == (3, 2, 1)
