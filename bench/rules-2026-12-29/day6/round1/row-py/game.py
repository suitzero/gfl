# A row of 18 cells: bit i of the integer is cell i+1 (1 = filled). The row starts empty.
# Every move toggles cell 1, and also:
#   move 1: toggles the first filled cell;
#   move 2: toggles the cell just after the first filled cell (nothing happens past cell 18).
# (Both "first filled cell" lookups use the row as it was before the move.)
# Win: exactly cells 1 and 2 are filled.
MOVES = 1, 2
start = int
move = lambda p, m: p ^ (p & -p) * m % 4**9 ^ 1
won = 3 .__eq__
