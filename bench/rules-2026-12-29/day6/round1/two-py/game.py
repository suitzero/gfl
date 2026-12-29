# Lever Hanoi: a linear Tower of Hanoi with 7 pegs in a row and 6 disks, plus a lever.
# Pegs are numbered by reflection pairs: line order  -3  3  -2  2  -1  1  0  (neighbours differ by one step).
# Position = (peg of disk 0 (smallest), ..., peg of disk 5, lever o), lever o is 0 or -1.
# Move 1: flip the lever (o -> ~o).
# Move 0: the smallest disk not on the lever's end peg (0 for o=0, -3 for o=-1) jumps to its partner peg:
#   lever 0: x -> -x  (pairs -3|3, -2|2, -1|1)      lever -1: x -> 1-x  (pairs 3|-2, 2|-1, 1|0)
#   (always a legal move between neighbouring pegs; with no such disk nothing happens).
# Start: all disks on -3, lever 0.  Win: all disks on 0, lever 0.
MOVES = 0, 1
start = lambda: (*[-3] * 6, 0)
def move(p, m): x, *q, o = p; return (*p[:-1], ~o) if m else (-x - o, *q, o) if x - 3 * o else q and (x, *move(p[1:], 0)) or p
won = lambda p: not any(p)
