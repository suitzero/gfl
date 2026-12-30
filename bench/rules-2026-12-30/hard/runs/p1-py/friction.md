# Friction

- No matrix/linear-algebra library in the stdlib: wrote my own Gaussian elimination over Fraction to fit recurrences (numpy/sympy would be one line).
- No built-in Berlekamp-Massey / recurrence finder: my ad-hoc fit with a constant column returned order 4 for the board (singular at order 3), and the order-3 recurrence I recalled from memory turned out wrong when checked, costing two extra runs.
- Wrote the BFS move-generator pattern (closure per move that tests neighbours and flips a bit) twice, once for the ring and once for the board, with only the neighbour list differing.
- Hanoi BFS over tuples of pegs is slow-ish (n=13 took most of 7 s); a packed-int state would be faster but I didn't bother.
- Had to guess a bound (walk length <= 6) for the largest disc's path in the Hanoi tower recursion; justified only by the BFS cross-check, not proved.
