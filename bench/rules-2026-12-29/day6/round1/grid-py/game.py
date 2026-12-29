# DOMINO LAMPS - a 6x3 board of lamps (6 rows, 3 columns).
# A position is a number: bit i is the lamp at row i//3, column i%3
# (row 0 on top), so 8**6 is one past the whole board.
# All lamps start dark; win by lighting only the bottom-right lamp.
MOVES=0,1
start=int
# A vertical domino is a lamp plus the lamp directly below it.
# Move 0: flip the domino at the top-left corner.
# Move 1: find the first lit lamp in reading order and flip the domino
#   that starts on the next cell. Halves that fall off the bottom are ignored.
# ((p^p-m)*9+9 is 9 for move 0 and 18 times the first lit lamp for move 1.)
move=lambda p,m:(p^(p^p-m)*9+9)%8**6
won=(8**6//2).__eq__
