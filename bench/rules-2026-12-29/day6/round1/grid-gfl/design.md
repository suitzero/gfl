Chinese-rings lamps on a 2x9 board: lamp (r,k) is number k-9r; move a flips the top-right lamp 9, move b flips the lamp just below the highest lit one; win when only the bottom-left lamp -8 is lit.
The two moves trace a reflected binary Gray code, so the 2^18 reachable boards form one path with no shortcuts, and the start (all dark) and the goal are its two ends.
Score 3360.808 = 262143 moves / 78 tokens (262144 positions, 0 of 200 random games won).
