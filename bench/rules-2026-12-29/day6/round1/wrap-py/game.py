# Two mirrors on a clock with 9**5*5 = 295245 hours (an odd number).
# Move 0 reflects the hand across hour 0, move 2 reflects it across hour 1:
# p -> -p (mod N), then shifted by the mirror offset m.
# Each mirror is its own undo and has one fixed hour on an odd clock, so the
# positions form a single line from 0 (fixed by mirror 0) to 1 (fixed by mirror 2).
MOVES = 0,2
start = int          # the hand starts at hour 0
move = lambda p,m:-p%(9**5*5)+m
won = 1 .__eq__      # win: the hand rests on hour 1
