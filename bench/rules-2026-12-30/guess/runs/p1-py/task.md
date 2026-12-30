# Two games at every size

## Game 1: a skipping ring lock

n wheels stand in a ring, numbered 1 to n. Each wheel shows a number from 0 to m-1 and all show 0 at the start. Move a<i> (a1 ... an) turns wheel i and the wheel two places further around the ring up by one (wheel i+2; after wheel n comes wheel 1, so in a ring of 5, a4 turns wheels 4 and 1 and a5 turns wheels 5 and 2). A wheel at m-1 goes to 0.

Question 1: how many different positions can be reached from the start, the start included, as a formula in n and m that holds for every n >= 3 and m >= 2? Your formula is graded on sizes you will not see, many much larger than any you can search.

## Game 2: a one-way Tower of Hanoi

Three pegs 1, 2, 3 stand in a circle and n discs of sizes 1 (smallest) to n start on peg 1, largest at the bottom. A disc may only move one step clockwise: move m12 takes the top disc of peg 1 to peg 2, m23 from peg 2 to peg 3, m31 from peg 3 to peg 1. If the peg it comes from is empty, or the top disc of the peg it goes to is smaller, the move does nothing.

Question 2: what is the fewest number of moves that puts all n discs on peg 2? Give it as a formula in n that holds for every n >= 1, and give the exact numbers for n = 14, 18, 22 and 30.

## Answers

Write answers.json in this folder, in this shape (replace the values):

{"skip": "m**n if n % 2 == 1 else m**(n-1)",
 "oneway": "2**n - 1",
 "oneway_values": {"14": 16383, "18": 262143, "22": 4194303, "30": 1073741823}}

"skip" and "oneway" are Python expressions (in n and m, or in n). You may use + - * / // % **, factorial(x), gcd(a, b), and A if condition else B. Leave out any answer you could not work out; a wrong answer and a missing one both score zero.

Also write friction.md: a short list of every place where the language or tools got in the way, where you repeated yourself, or where you wanted something they do not have. One line each, concrete.

## How to work

Work in Python: write whatever programs you like in this folder (keep them here, they are measured) and run them with python3. Do not use any other tool for the games.
