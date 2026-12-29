# Chinese rings / Gray-code walk on one number (bits 1..18).
# Move 1 toggles bit 1; move 0 toggles the bit just above the lowest set bit
# (only while that bit stays below bit 19).
MOVES = 1, 0
start = int
move = lambda x, m: x ^ (m or x & -x) % 4 ** 9 * 2
won = (4 ** 9).__eq__
