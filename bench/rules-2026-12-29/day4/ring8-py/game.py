N = 8
MOD = 12
MOVES = [f"a{i}" for i in range(1, N + 1)]
TARGET = (3, 9, 1, 0, 7, 11, 5, 8)


def start():
    return (0,) * N


def move(state, name):
    i = int(name[1:]) - 1
    s = list(state)
    s[i] = (s[i] + 1) % MOD
    j = (i + 1) % N
    s[j] = (s[j] + 1) % MOD
    return tuple(s)


def observe(state):
    return {f"w{i + 1}": v for i, v in enumerate(state)}


def won(state):
    return tuple(state) == TARGET
