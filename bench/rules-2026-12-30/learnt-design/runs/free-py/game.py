# Switchboard. Lamp 0 is the pilot lamp; lamps 1-18 are the board.
# Pressing switch m (1-18) flips every lamp except lamp m, the pilot included.
# Goal: every lamp off.
MOVES = range(1, 19)
def start():
    return (0,) + (0, 1) * 8 + (1, 1)
def move(p, m):
    return tuple(x ^ (i != m) for i, x in enumerate(p))
def won(p):
    return sum(p) == 0
