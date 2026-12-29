# Chinese rings (Baguenaudier) on a row of cells: cell k is bit k of the position.
#   move  0: flip the cell just after the first lit cell
#   move -1: flip the first cell
# -(p ^ (m - p)) equals 2*(lowest lit bit) when m == 0 and 1 when m == -1.
# Start 90000 and goal 449120 sit 196256 steps apart on the 300k-long ring path;
# 103711 positions lie behind the start (wrong turns).
start,move,won,*MOVES=lambda:90000,lambda p,m:-(p^m-p)^p,449120 .__eq__,0,-1
