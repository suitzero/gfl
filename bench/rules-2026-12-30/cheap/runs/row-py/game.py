# A row of 18 lamps. A move names one cell, or two cells at most two apart;
# every OTHER lamp in the row flips. Goal: every lamp off.
MOVES = [(i, i + d) for i in range(18) for d in range(3)]

start = lambda: (0, 1, 0) * 6

def move(p, m):
    return tuple(c ^ (k not in m) for k, c in enumerate(p))

won = lambda p: not any(p)
