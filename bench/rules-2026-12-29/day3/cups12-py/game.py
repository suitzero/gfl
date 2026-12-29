N = 12


def start():
    return tuple(range(1, N + 1))


def move(state, name):
    if name == 's':
        return (state[1], state[0]) + state[2:]
    if name == 'r':
        return state[1:] + state[:1]
    if name == 'q':
        return state[-1:] + state[:-1]
    raise ValueError(name)


def observe(state):
    return {'p%d' % (i + 1): c for i, c in enumerate(state)}


WIN = (12, 1, 2, 3, 4, 6, 5, 8, 7, 9, 11, 10)


def won(state):
    return tuple(state) == WIN
