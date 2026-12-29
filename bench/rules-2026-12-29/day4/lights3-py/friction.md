# Friction

- The rules don't say what kind of game this is (moves commute, effects add mod 3). I had to work that out myself and write a separate GF(3) linear-algebra solver (Gaussian elimination, null space, coset enumeration); game.py's move/observe were no help for any of the questions.
- To get each move's effect vector I had to apply move() to a hand-built all-zero state and flatten observe() back into a list in a fixed cell order. I wanted a way to ask for "the effect of t<r><c>" directly.
- Move and cell names are strings (t11, c11) that I parse by character position (int(name[1])); a 2-D index type would have said what I meant.
- The plus-shaped neighbourhood with an edge bounds check, and the wrap at 3, are written out by hand with (dr,dc) offsets and % 3; I wanted to declare "plus neighbourhood, values mod 3".
- State is a tuple of tuples (so it can be hashed) but I rebuild it from lists on every move: copy to lists, mutate, convert back.
- "same" means equal effect on every reachable position. Python can't check that by running the game, so I relied on the effects being additive and compared effect vectors instead of comparing behaviour.
- reachable = 3^36 is too big for a JSON number, so I had to convert it to a string by hand after writing the file.
