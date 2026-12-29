# Chinese rings (Baguenaudier). The position is a row of rings, bit i = ring i+1 is on the bar.
# Move 0: slide ring 1 on or off (always allowed).
# Move 1: slide on or off the ring just above the lowest ring that is on.
#   (p ^ p-1) + 1 is twice the lowest set bit; for p == 0 it is 0, so the move does nothing.
# Start with the rings set as 83421, win when they read 449120.
MOVES=0,1
start=lambda:83421
move=lambda p,m:p^(p^p-m)+1
won=449120 .__eq__
