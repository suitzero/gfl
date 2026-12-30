# Two games at every size

## Game 1: TopSpin

n discs numbered 1 to n sit in a ring of n places, disc k in place k at the start (n >= 6). A turnstile covers places 1 to w. Move r rotates the whole ring one place: the disc in place k+1 moves to place k, and the disc in place 1 moves to place n. Move l rotates it the other way. Move t reverses the order of the w discs in places 1 to w.

Question 1: how many different arrangements can be reached from the start, the start included, as a formula in n and w that holds for every n >= 6 and for w = 3 and w = 4? Your formula is graded on sizes you will not see, some much larger than any you can search.

## Game 2: the 8 puzzle

A 3 by 3 board with cells numbered 1 to 9 row by row (1 2 3 on top, 7 8 9 at the bottom). Tiles 1 to 8 sit in cells 1 to 8 and cell 9 is empty at the start. Move u moves the empty cell up (the tile above it slides down into it), d down, l left, r right; a move that would leave the board does nothing.

Question 2: for each claim below, does it hold, that is, do the two move sequences end in the same position from every position reachable from the start? ("-" is the empty sequence.) For each claim that fails, give the fewest moves from the start to a position from which the two sides end in different positions, and one such move sequence ("-" if the start itself is one).

  S1. l r l   vs   l
  S2. d d   vs   d
  S3. d r   vs   r d
  S4. u u u   vs   u u
  S5. u d   vs   -

## Answers

Write answers.json in this folder, in this shape (replace the values):

{"topspin": "factorial(n) if w == 3 else n**2",
 "laws": [{"claim": "S1", "holds": true}, {"claim": "S2", "holds": false, "length": 3, "moves": "u l d"}, ...]}

"topspin" is a Python expression in n and w. You may use + - * / // % **, factorial(x), and A if condition else B. Leave out any answer you could not work out; a wrong answer and a missing one both score zero.

Also write friction.md: a short list of every place where the language or tools got in the way, where you repeated yourself, or where you wanted something they do not have. One line each, concrete.

## How to work

Work in Python: write whatever programs you like in this folder (keep them here, they are measured) and run them with python3. Do not use any other tool for the games.
