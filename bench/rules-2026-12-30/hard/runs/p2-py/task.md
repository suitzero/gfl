# Three games, at sizes too big to search

## Game 1: a ring of lamps that keep their distance

n lamps stand in a ring, numbered 1 to n, all off at the start. Move p<k> (p1 ... pn) switches lamp k: off to on only if no lamp within two places of it around the ring is on (lamps k-2, k-1, k+1, k+2, wrapping around), and on to off always. Otherwise the move does nothing.

Question 1: how many different positions can be reached from the start, the start included, when n = 30, n = 45 and n = 60?

## Game 2: a Tower of Hanoi with a one-way loop and one way back

Three pegs 1, 2, 3 and n discs of sizes 1 (smallest) to n, all on peg 1 at the start, largest at the bottom. Four moves: m12, m23 and m31 move the top disc of the first peg onto the second, and m21 moves the top disc of peg 2 back onto peg 1. If the peg a disc comes from is empty, or the top disc of the peg it goes to is smaller, the move does nothing. So the allowed moves are exactly 1 to 2, 2 to 3, 3 to 1 and 2 to 1.

Question 2: what is the fewest number of moves that puts all n discs on peg 3, when n = 20, n = 30 and n = 40?

## Game 3: lamps on a 3 by n board that keep apart

A board of 3 rows and n columns of lamps, all off at the start. Move p<r><k> switches the lamp in row r, column k: off to on only if none of the (up to four) lamps next to it, above, below, left or right, is on; on to off always.

Question 3: how many different positions can be reached from the start, the start included, when n = 12, n = 20 and n = 30?

## Answers

Write answers.json in this folder, in this shape (replace the values), with exact whole numbers:

{"ring": {"30": 0, "45": 0, "60": 0},
 "hanoi": {"20": 0, "30": 0, "40": 0},
 "board": {"12": 0, "20": 0, "30": 0}}

Leave out any number you could not work out; a wrong number and a missing one both score zero. If you used a formula or a rule to get a number, say which in notes.md (one line per game).

Also write friction.md: a short list of every place where the language or tools got in the way, where you repeated yourself, or where you wanted something they do not have. One line each, concrete.

## How to work

Work in Python: write whatever programs you like in this folder (keep them here, they are measured) and run them with python3. Do not use any other tool for the games.
