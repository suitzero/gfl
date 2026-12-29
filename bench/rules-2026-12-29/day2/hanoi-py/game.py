"""Tower of Hanoi, 3 discs. State: tuple (peg of d1, peg of d2, peg of d3)."""

MOVES = ("m12", "m13", "m21", "m23", "m31", "m32")


def start():
    return (1, 1, 1)


def _top(state, peg):
    # discs are indexed by size (0 = smallest), so the first one on the peg is on top
    for disc, p in enumerate(state):
        if p == peg:
            return disc
    return None


def move(state, name):
    a, b = int(name[1]), int(name[2])
    disc = _top(state, a)
    if disc is None:
        return state
    top_b = _top(state, b)
    if top_b is not None and top_b < disc:
        return state
    s = list(state)
    s[disc] = b
    return tuple(s)


def observe(state):
    return {"d1": state[0], "d2": state[1], "d3": state[2]}


def won(state):
    return all(p == 3 for p in state)
