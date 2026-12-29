"""Nim with heaps 3 4 5. Last stone wins."""

MOVES = [h + str(k) for h, n in (("a", 3), ("b", 4), ("c", 5)) for k in range(1, n + 1)]
HEAP = {"a": 0, "b": 1, "c": 2}


def start():
    # (heaps, turn, winner)
    return ((3, 4, 5), 1, 0)


def move(state, name):
    heaps, turn, winner = state
    if winner != 0:
        return state
    i, k = HEAP[name[0]], int(name[1:])
    if k > heaps[i]:
        return state
    heaps = heaps[:i] + (heaps[i] - k,) + heaps[i + 1:]
    if sum(heaps) == 0:
        winner = turn
    return (heaps, 3 - turn, winner)


def observe(state):
    (x, y, z), turn, winner = state
    return {"x": x, "y": y, "z": z, "turn": turn, "winner": winner}


def won(state):
    return state[2] != 0
