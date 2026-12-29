N = 12
MOVES = {"m12": (1, 2), "m13": (1, 3), "m21": (2, 1), "m23": (2, 3), "m31": (3, 1), "m32": (3, 2)}

def start():
    return (1,) * N  # state[i] = peg of disc i+1

def _top(state, peg):
    for i, p in enumerate(state):
        if p == peg:
            return i
    return None

def move(state, name):
    a, b = MOVES[name]
    da = _top(state, a)
    if da is None:
        return state
    db = _top(state, b)
    if db is not None and db < da:
        return state
    s = list(state)
    s[da] = b
    return tuple(s)

def observe(state):
    return {"d%d" % (i + 1): p for i, p in enumerate(state)}

def won(state):
    return all(p == 3 for p in state)
