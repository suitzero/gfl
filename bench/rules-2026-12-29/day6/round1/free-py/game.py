# Chinese rings (baguenaudier) with 18 rings.
# Position p: ring k is on the bar when bit k of p is set (k = 1..18; bit 0 is never used).
# Start: only the 18th ring (bit 18 = 4**9) is on.  Goal: take the rings off down to (at most) nothing.
#
# move -2 : slide the first ring (bit 1) on or off          (-(p ^ -2-p) == 2 for even p)
# move  0 : slide on or off the ring just above the lowest
#           ring that is on                                (-(p ^ -p) == 2 * lowest set bit)
# "% p": a ring may only move if it is below the highest ring on, so the bar never grows
#        (this also stops the very last ring-1 move, hence the win at p < 3).
MOVES = -2, 0
start = lambda: 4**9
move = lambda p, m: p ^ -(p ^ m - p) % p
won = 3 .__gt__
