"""Three-wheel lock: wheels 0-5, wrapping; a=w1+w2, b=w2+w3, c=w1+w3."""

TURNS = {"a": (1, 1, 0), "b": (0, 1, 1), "c": (1, 0, 1)}
GOAL = (3, 4, 5)


def start():
    return (0, 0, 0)


def move(state, name):
    return tuple((w + d) % 6 for w, d in zip(state, TURNS[name]))


def observe(state):
    return {"w1": state[0], "w2": state[1], "w3": state[2]}


def won(state):
    return state == GOAL
