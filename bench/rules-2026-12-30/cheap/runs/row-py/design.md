A row of 18 lamps, pattern 010 repeated six times; a move names one cell or two cells at most two apart, and every *other* lamp in the row flips; win when all lamps are off (6 moves, unique shortest solution).
Each move flips 16-17 lamps, so the only positions next to the win have almost every lamp lit: lamp count points the wrong way (greedy expands all 262,144 positions), and with 54 moves and a diameter of 6 every position is distinct, so BFS sees ~254k and random DFS ~119k before winning.
Score: depth ratio 16939 (BFS 253592, DFS 118576, greedy 262144, best win 7 positions; 78 tokens).
