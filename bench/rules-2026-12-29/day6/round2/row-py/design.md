Chinese rings (Baguenaudier) on a row of cells: one move flips the first cell, the other flips the cell just after the first lit cell; get from row 90000 to row 449120 (cells = bits).
The two moves trace a reflected Gray code, so the positions form one 300k-step chain and start/goal are chosen 196256 steps apart with 103711 positions behind the start (every wrong move walks you backwards).
Score: 196256 moves / 35 tokens = 5607.3 (299968 positions, 34.6% on no shortest win, both moves used).
