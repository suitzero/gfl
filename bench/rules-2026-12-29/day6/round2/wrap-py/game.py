# A dial of 1000000 notches. Each move turns it back one notch, wrapping at the move's own
# modulus: move 1000000 is an ordinary step back, move 1 wraps at 1, which snaps the dial to 0.
# Start at 100000; reach 800020.
MOVES = 1000000, 1
start = lambda: 100000
move = lambda p, m: ~-p % m
won = 800020 .__eq__
