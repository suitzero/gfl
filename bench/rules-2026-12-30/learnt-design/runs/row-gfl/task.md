# Design a deep game

Design a one-player puzzle that is hard for a player with no plan, but that rewards experience: a player who has studied many positions should play it much better than one who always presses the same move.

Theme: The game is played on a single row of cells.

Your score is the product of two measurements:
1. How hard blind search is. Three cheap players (breadth-first, depth-first in random move order, greedy by closeness to the won position) count the positions they look at before they hold a win, after merging positions no player could tell apart. The depth ratio is the smallest count divided by the positions on the best solution. The score uses log2 of it.
2. How much experience buys. Positions from which a win can be reached are labelled with their best moves (those that bring the win one move closer). A small decision tree studies half of them and picks a move on the other half; its questions are short GFL expressions over the position's numbers, including lets it builds itself from the expressions it finds useful (sums, differences, products, remainders). The gain is how much of the gap between always pressing the best single move and perfect play the tree closes, on positions it never studied (0 to 1).

score = log2(depth ratio) x gain. Noise is shallow: a game whose best moves follow no pattern scores near 0 however hard it is to search.

The game counts only if:
- a breadth-first search from the start reaches at most 300,000 positions (the search does not go past a won position);
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most 80 tokens (comments and layout are free);
- it follows the theme.

Measure your game with:
  node /home/claude/gfl-d20/gfl.js rules depth game.gfl --round 8
It prints the positions, the fewest moves to win, what each cheap player looked at, what each learner gained and the rule it found, your rules' length in tokens, and the score. A measurement can take a minute or two for games near the position limit; try small sizes first. To see where the tokens go:
  node /home/claude/gfl-d20/gfl.js rules tokens game.gfl

Submit the best design you find, in game.gfl in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only game.gfl is graded.

Also write design.md (three lines: what the game is, why blind search struggles and what a learner can learn, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.

## Write it in GFL

## Write the game in GFL

Write it as a GFL rule game, game.gfl in this folder: one (game name ...) form.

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
- Operators: + - * / mod min max abs floor sqrt sin cos, (if c a b), (cond c1 v1 c2 v2 ... otherwise), (= a b ...) (!= a b) (< a b) (> a b) (<= a b) (>= a b), (and ...) (or ...) (not a) (xor ...). Comparisons give 1 or 0.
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

Your game needs a (won ...).

Commands:
  node /home/claude/gfl-d20/gfl.js rules play game.gfl --moves a,b,c      every state and let after each move
  node /home/claude/gfl-d20/gfl.js rules laws game.gfl                       check every (law ...) from every reachable position
  node /home/claude/gfl-d20/gfl.js rules ask game.gfl shortest | reachable | winning
  node /home/claude/gfl-d20/gfl.js rules ask game.gfl same "a b a" "b a b"   ("-" for the empty sequence)
  node /home/claude/gfl-d20/gfl.js rules ask game.gfl same "a b a = b a b; a a = -"   (several pairs, prints a list)
  node /home/claude/gfl-d20/gfl.js rules ask game.gfl reach "x=1 y=2" [--moves a,b]
  node /home/claude/gfl-d20/gfl.js rules ask game.gfl reach "(all (= c<r><k> (if (= [r k] [1 1]) 1 0)) :for r 1 9 k 1 9)"   (a position as an expression)
  node /home/claude/gfl-d20/gfl.js rules structure game.gfl                  what the tool sees in your moves
  node /home/claude/gfl-d20/gfl.js rules sweep game.gfl n=2..8 m=2,3 [--ask reachable,shortest,laws] [--expect reachable="m**(n-1)"]
                                                        the same rules at every size: answers, laws, exact answers checked against search, your formula checked exactly (Python style, factorial(x) allowed, or GFL prefix)
  node /home/claude/gfl-d20/gfl.js rules ask game.gfl shortest --guide h      guided search, if (let h ...) never overestimates the moves left
Every answer says how it was found. When the moves only rearrange values (copying them and comparing them for equality or with constants) or only add fixed amounts modulo fixed numbers, same, laws, reachable and reach are proved for any size, and so is shortest for added amounts; otherwise searches stop after 300000 positions and say so (--limit N changes that). A false "same" or law names the fewest moves from the start to a position where the two sides end apart.

Work the way a GFL user would: use GFL and the gfl command only. Do not write or run Python, JavaScript or any other language.
