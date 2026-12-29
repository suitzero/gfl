MOVES = range(3)

def start():
    return 0, 4095, 0

move = lambda p, r: tuple(v ^ 4095 - p[r] & p[r] - 4095 & (k != r and -r | 1) for k, v in enumerate(p))

won = lambda p: p[1] == 1183
