# Clockwise Tower of Hanoi on a board: three columns 0 -> 1 -> 2 -> 0 in a ring,
# twelve discs. A position is a string giving the column of each disc, smallest
# disc first (so the top disc of column c is the first c in the string).
# Move 'xy' lifts the top disc of column x onto column y (only clockwise
# neighbours), and only if no smaller disc is on top of y; replace(..., False)
# leaves the position unchanged.
# Win: the six largest discs stand on columns 2,0,1,2,0,1 (largest on 1).
MOVES = '01 12 20'.split()
start = lambda: '000000000000'
move = lambda p, m: p.replace(*m, m[1] not in p.split(m[0])[0])
won = lambda p: p.endswith('201201')
