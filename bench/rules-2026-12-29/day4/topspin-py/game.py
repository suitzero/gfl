N = 20
TURN = 4

def start():
    return tuple(range(1, N + 1))

def move(state, name):
    s = list(state)
    if name == 'r':
        return tuple(s[1:] + s[:1])
    if name == 'l':
        return tuple(s[-1:] + s[:-1])
    if name == 't':
        return tuple(s[:TURN][::-1] + s[TURN:])
    raise ValueError(name)

def observe(state):
    return {f"p{i+1}": state[i] for i in range(N)}

def won(state):
    return list(state) == [5, 1, 2, 6] + list(range(7, 21)) + [3, 4]
