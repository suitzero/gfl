# Cyclic Tower of Hanoi, 11 disks, pegs 0/1/2, disks may only move "down" one peg (2->1->0->2).
# Position x: base-3 number, digit i (from the low end) = peg of disk i (disk 0 smallest).
# Digit 11 is a fixed 2: a wall that stops the scan below (it never moves).
# Move 1: move the smallest disk one peg down.
# Move 3: move the smallest disk that is not on the smallest disk's peg one peg down
#         (the only other move); it is refused when the disk below would go onto a smaller one.
MOVES = 1, 3
start = lambda: 531440  # all disks on peg 2
def move(x, k):
    # d = peg of the disk at k, relative to the smallest disk's peg
    while (d := (x // k - x) % 3) < 1 < k: k *= 3
    # d == 1: the disk would land on the smallest disk's peg (illegal); else step down, wrapping 0 -> 2
    return x if d == 1 else x - k if x // k % 3 else x + 2 * k
won = 354294 .__eq__  # all disks on peg 0
