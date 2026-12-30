# Broken calculator on a 299993-hour clock: key m sends p to m*p+1.
# Hidden mode: pressing 2 on 1 opens a secret countdown far away (in the millions);
# in it, 2 counts down by a million and any other key drops you back on the clock.
# The goal, -1, is only at the bottom of the countdown.
MOVES = range(2, 52)
def start(): return 1
def move(p, m):
    if m == 2 and p == 1: return 3999999
    if m == 2 and p > 299993: return p - 10**6
    return (m * p + 1) % 299993
def won(p): return p == -1
