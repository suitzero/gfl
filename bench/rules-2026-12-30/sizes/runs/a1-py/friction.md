# Friction

- Python has no built-in way to state a game's moves once and get a reachable-state search for free; I hand-wrote a BFS twice (ring.py and hanoi.py), nearly the same loop each time.
- Searching cannot give a formula for sizes I cannot enumerate; the general formula came from algebra done in my head (Smith normal form of I+P over Z: cokernel Z for even n, Z/2 for odd n), and Python only checked it on small n, m.
- No exact integer-matrix tool (Smith normal form, lattice index) in the standard library, so I could not ask Python to derive the formula symbolically, only to test it.
- Had to write my own move-string parser and the "-" empty-sequence case for the claims; the claims are given as text, not as something runnable.
- Finding the shortest counterexample relied on knowing that iterating states in BFS order gives the minimum; nothing checks that, it is a convention I had to remember.
- Tuple-of-tuples state with list copy-and-convert for every Hanoi move is verbose and slow-looking for a 81-state game.
