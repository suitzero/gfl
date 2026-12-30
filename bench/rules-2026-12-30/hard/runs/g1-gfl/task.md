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

## Write the games in GFL

Write each game as a GFL rule game: one (game name ...) form per .gfl file in this folder.

  (game coins
    (state c<k> 0 :for k 1 5)                       ; a family of state names c1 ... c5, all 0
    (let heads (+ c1 c2 c3 c4 c5))                  ; a derived name
    (move flip<k> :for k 1 4                        ; a family of four moves flip1 ... flip4
       c<k> (- 1 c<k>) c<k+1> (- 1 c<k+1>))         ; assignments, all at once
    (move shift :if (= c1 0)                        ; guard: if it is 0 the move does nothing
       (for k 1 4 c<k> c<k+1>) c5 0)                ; repeated assignments
    (won (= heads 4))                               ; won is a let
    (law undo (flip1 flip1) ()))                    ; a claim: these always end the same

- (state name value ...) declares the position. (let name expr ...) names a value computed from the current position whenever it is read; lets can use other lets. (won expr) is (let won expr).
- (move name [:if guard] name expr ...) is a named move. Its assignments are all computed from the position before the move and happen at once, so (move a p1 p2 p2 p1) swaps two values. A name it does not assign keeps its value. If the guard is 0 the move does nothing.
- Families: :for v low high ... (inclusive, several variables allowed; a bound may be an expression of numbers, like (* 2 9)) repeats a state, let, move or law for every value; :where cond keeps only the members where cond is not 0. A name with <...> is built from loop variables, with + - * allowed inside: c<r><c>, t<k+3>. Inside a move, (for v low high ... [:where cond] name expr ...) repeats assignments. Loop variables read as numbers anywhere in the form.
- Operators: + - * / mod min max abs floor sqrt sin cos pow fact, (if c a b), (cond c1 v1 c2 v2 ... otherwise), (= a b ...) (!= a b) (< a b) (> a b) (<= a b) (>= a b), (and ...) (or ...) (not a) (xor ...). Comparisons give 1 or 0.
- Reductions over a family inside an expression: (sum e :for k 1 9), and likewise count all any min max; :where c keeps the members where c is not 0 and may read the position; :else v is the value of an empty min or max. Example: (min i :for i 1 3 :where (= d<i> p) :else 4).
- (in x a b c) is 1 if x equals one of them; (at i v0 v1 v2) picks the value at index i, from 0. Tuples in brackets compare whole: (= [t1 t2 t3] [1 2 3]), (in [x y] [1 0] [3 1]).
- :each [v w] [1 x] [2 y] ... repeats over listed rows; a value may be a number, a name or an expression, and a name can be used where a state name goes: (move take<h> :each [h s] [a x] [b y] s (- s 1)). A family's name needs a <...>: to name moves x and y themselves, write (move <m> :each [m v] [x a] [y b] v (+ v 1)).
- A name whose <...> reads the position is computed when the move runs: with (let b ...) the cell of the blank, t<b> reads that cell and (move m ... t<b> 5) sets it. Inside <...>, % is a remainder that is never negative: w<i%8+1>.
- Family tuples: (= [p<k> :for k 1 12] [...]). (state w<k> 0 :for k 1 8 :mod 12) makes those names wrap at 12 after every move; :mod applies to every name in that (state ...) form. A list gives a family its start values in order: (state c<r><k> [2 2 0 1] :for r 1 2 k 1 2).
- % works in any built name, loop variables included: (for k 1 20 p<k> p<k%20+1>) rotates a ring.
- Inner loops take :each too, with expressions over outer loop variables: (for :each [i j] [r k] [(+ r 1) k] [(- r 1) k] [r (+ k 1)] [r (- k 1)] :where (and (>= i 1) (<= i 9) (>= j 1) (<= j 9)) c<i><j> (- 1 c<i><j>)) flips a cell and its neighbours.
- Move sequences may repeat: r^12 repeats a move, (s r)^11 a group, in laws and on the command line.
- (param n 8 m 12) names constants the rules need; use them anywhere a number goes (values, :mod, :for bounds, inside <...>, r^m). Every command takes --set n=5,m=3 to read the game at another size; (param n) with no default must be given with --set.
- (law name (moves...) (moves...)) claims that the two sequences end in the same position from every position reachable from the start; () is the empty sequence.


Commands:
  node /home/claude/gfl/dist-cli/gfl.js rules play game.gfl --moves m12,m13,m21      every state and let after each move
  node /home/claude/gfl/dist-cli/gfl.js rules laws game.gfl                       check every (law ...) from every reachable position
  node /home/claude/gfl/dist-cli/gfl.js rules ask game.gfl shortest | reachable | winning
  node /home/claude/gfl/dist-cli/gfl.js rules ask game.gfl same "a b a" "b a b"   ("-" for the empty sequence)
  node /home/claude/gfl/dist-cli/gfl.js rules ask game.gfl same "a b a = b a b; a a = -"   (several pairs, prints a list)
  node /home/claude/gfl/dist-cli/gfl.js rules ask game.gfl reach "x=1 y=2" [--moves a,b]
  node /home/claude/gfl/dist-cli/gfl.js rules ask game.gfl reach "(all (= c<r><k> (if (= [r k] [1 1]) 1 0)) :for r 1 9 k 1 9)"   (a position as an expression)
  node /home/claude/gfl/dist-cli/gfl.js rules structure game.gfl                  what the tool sees in your moves
  node /home/claude/gfl/dist-cli/gfl.js rules sweep game.gfl n=2..8 m=2,3 [--ask reachable,shortest,laws] [--expect reachable="m**(n-1)"]
                                                        the same rules at every size: answers, laws, exact answers checked against search, your formula checked: Python style (+ - * // % **, factorial, gcd, A if C else B, (B := expr) to name a value) or GFL prefix (pow fact quot mod floor let); sizes with no exact answer show the formula's value, not checked
  node /home/claude/gfl/dist-cli/gfl.js rules ask game.gfl shortest --guide h      guided search, if (let h ...) never overestimates the moves left
  node /home/claude/gfl/dist-cli/gfl.js rules guess game.gfl n=2..12 [m=2..6] [--what reachable|shortest] [--at n=40,m=7 | --at n=14,18,22]
                                                        suggests a formula from the exact answers at every size: the shortest closed form (with cases by remainder if needed) and, for one param, a linear recurrence; each is fitted on the smaller sizes and checked on the largest; --at gives its prediction at other sizes; for a recurrence it also prints one exact formula in whole numbers
Every answer says how it was found. When the moves only rearrange values (copying them and comparing them for equality or with constants) or only add fixed amounts modulo fixed numbers, same, laws, reachable and reach are proved for any size, and so is shortest for added amounts; otherwise searches stop after 300000 positions and say so (--limit N changes that). A false "same" or law names the fewest moves from the start to a position where the two sides end apart.

Work the way a GFL user would: use GFL and the gfl command only. Do not write or run Python, JavaScript or any other language.
