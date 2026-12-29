A Chinese-rings-style puzzle on a row of 18 binary cells (an int's bits): each move toggles cell 1 plus either the first filled cell or the cell right after it; start empty, win with exactly cells 1 and 2 filled.
Every move is its own inverse, so the 2^18 rows form one single path (a Gray-code walk); start and goal sit at its two ends, so the only solution visits every row: 262,143 moves.
Score: 262143 moves / 41 tokens = 6393.732 (262,144 positions).
