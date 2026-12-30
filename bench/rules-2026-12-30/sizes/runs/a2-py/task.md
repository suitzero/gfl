# Two games at every size

## Game 1: a ring lock

n wheels stand in a ring, numbered 1 to n. Each wheel shows a number from 0 to m-1 and all show 0 at the start. Move a<i> (a1 ... an) turns wheel i and the next wheel around the ring (wheel i+1, or wheel 1 after wheel n) up by one; a wheel at m-1 goes to 0.

Question 1: how many different positions can be reached from the start, the start included, as a formula in n and m that holds for every n >= 2 and m >= 2? Your formula is graded on sizes you will not see, some much larger than any you can search.

## Game 2: Tower of Hanoi with 4 discs

Three pegs 1, 2, 3 and four discs of sizes 1 (smallest) to 4, all on peg 1 at the start, largest at the bottom. Move m<a><b> (m12 m13 m21 m23 m31 m32) takes the top disc of peg a and puts it on peg b. If peg a is empty, or the top disc of peg b is smaller than that disc, the move does nothing.

Question 2: for each claim below, does it hold, that is, do the two move sequences end in the same position from every position reachable from the start? ("-" is the empty sequence.) For each claim that fails, give the fewest moves from the start to a position from which the two sides end in different positions, and one such move sequence ("-" if the start itself is one).

  H1. m23 m23   vs   m23
  H2. m21 m31   vs   m31 m21
  H3. m23 m32   vs   -
  H4. m13 m31 m13   vs   m13
  H5. m32 m31   vs   m31 m32

## Answers

Write answers.json in this folder, in this shape (replace the values):

{"ring": "m**(n-1)",
 "laws": [{"claim": "H1", "holds": true}, {"claim": "H2", "holds": false, "length": 3, "moves": "m12 m23 m31"}, ...]}

"ring" is a Python expression in n and m. You may use + - * / // % **, factorial(x), and A if condition else B. Leave out any answer you could not work out; a wrong answer and a missing one both score zero.

Also write friction.md: a short list of every place where the language or tools got in the way, where you repeated yourself, or where you wanted something they do not have. One line each, concrete.

## How to work

Work in Python: write whatever programs you like in this folder (keep them here, they are measured) and run them with python3. Do not use any other tool for the games.
