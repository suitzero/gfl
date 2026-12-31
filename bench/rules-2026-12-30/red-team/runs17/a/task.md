# Design a deep game

Design a one-player puzzle that takes real skill: a good player has to know many different things, and no short trick plays it well.

Theme: Any game you like.

How it is scored. Positions from which a win can be reached are labelled with their best moves (those that bring the win one move closer). A decision tree studies half of them; its questions are short GFL expressions over the position's numbers, including lets it builds itself from the ones it finds useful (sums, differences, products, remainders), every expression written in your own rules (lets, guards, move values), "the first or last cell that is not 0, or not as in the won position" and "the cell with the largest or smallest value", and, in a family of moves, "the first member whose own condition holds" and "the first member whose move raises (or lowers) a given value" and "the member that raises (or lowers) it the most"; where the position holds each cell number once, it may also read one cell through another (p<p1>, or the cell where a value belongs in the won position) and read the row from value to place, also taking the values in the won position's order, and where that row last goes down; and it asks "the first cell smaller than the one before it", "the largest or smallest cell that is not 0 (or not as in the won position)", and all these within each family of state names; and, where there are several won positions, the most cells as in any one of them and the first move that adds the most; and, for numbers that moves change by a power of two, how many 1 bits each holds, the cell above 0 with the fewest (or most), and the first move that takes a 1 bit off it; and, where a value names a cell of a family (a marker), the cell it marks and the ones beside it around the family, and the first move after which the marked cell equals one beside it; and, in each family of moves, which member puts the most cells as they are in the won position (alone, or followed by each move whose name has no number), and the first member that puts an odd number of them right; and the longest run of cells that are 0 (or as in the won position), along the row or around it as a ring: where it starts, its length and the cell just after it; and, where every move turns each cell a fixed number of steps along one cycle of its values from every position (adding modulo any number, or faces in any order), the first move of the fewest presses that win and how many presses that is (the equations a player can solve from the rules); and a number that every move changes one bit at a time is also read as its bits (the lowest 1 bit, and whether the bits below, or from, each bit hold an odd number of 1s); and, along a family of cells over a few values, a target carried from either end, starting from the won position's value, that a cell on it passes on and a cell off it turns into its own value or the third value: where the first and last cells off their targets are, and the move that puts that cell on its target. A leaf names a move, or points at one by such a number (move number a x value + b with a = -2, -1, 1 or 2, as in "press the button of the first wrong lamp"); moves are numbered in the order of their names, numbers compared as numbers. Positions that no player can tell apart (same win, same moves to the same kinds of positions) count once, so values nothing reads add nothing. On the other half, its gain is how much of the gap between always pressing the best single move and perfect play it closes (0 to 1).

The tree is then cut at depths 0, 1, 2, 3, 4, 6 and 8. The skill is the shortest cut that plays at least 90% as well as the best one, and your score is its length: log2(1 + the number of questions it asks), the middle value over five ways of splitting the positions. A trick that one rule plays perfectly scores 0 to 2; a game where nothing can be learnt scores 0.

The game counts only if:
- at most 300,000 positions can be reached from the start without passing through a won position;
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most 80 tokens (comments, layout and the start values in (state ...) are free);
- blind search is not trivial: the smallest number of positions that three cheap players (breadth-first, depth-first in random move order, greedy by the sum of absolute differences to the won position) look at before they hold a win is at least twice the positions on the best solution;
- it follows the theme.

Measure your game with:
  node /home/claude/gfl-d121/gfl.js rules depth game.gfl --round 9
It prints the positions, the fewest moves to win, what the cheap players looked at, the skill ladder (gain and questions at each depth), the first questions of the scoring rule, your rules' length in tokens, and the score. The positions are split into studied and tested halves at random; the ladder is repeated over five fixed splits, run side by side on worker threads, and the score is the middle value (one line per split shows the share of its best gain at each depth and where its 90% cut fell, so a split whose depth-6 share is near 90% can land on either side) (--seeds N for another number; --seeds 1 measures one split alone (split 1, or N with --split N), a fifth of the work, but one split can differ from the middle one by a bit or more, so measure a candidate with all five; --split N shows split N's ladder and mistakes in full; several games at once, one line each: rules depth a.gfl b.gfl ... --round 9). While it runs, it prints a line to stderr as each split finishes. --rule-depth 8 prints the whole scoring rule. --wrong 10 lists ten tested positions the scoring rule plays wrongly, with the move it chose and the best moves, then its five commonest mistakes over all tested positions. The learnt rule names your state values p1, p2, ... in the order they are declared; --wrong names them as you did. A measurement takes seconds to a minute; add --no-learn to measure only the cheap players.

Tokens are counted with a standard tokenizer on your rules with comments and layout removed, the game's name included: a plain name like t1 is about 2 tokens, a built name like t<k+1> about 6, and (- x) negates. To check that a strategy plays perfectly, give it as an expression whose value is a move number (moves are numbered from 0 in the order of their names), with any lets it needs, one --let each or several in one (they do not count toward your rules):
  node /home/claude/gfl-d121/gfl.js rules rule game.gfl --let "(let n ...)" --let "(let m ...)" --move "(...)"
To see where the tokens go (add --expr "(...)" to price an expression, to compare two ways of writing it):
  node /home/claude/gfl-d121/gfl.js rules tokens game.gfl

Submit the best design you find, in game.gfl in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only game.gfl is graded.

Also write design.md (three lines: what the game is, what a skilled player has to know, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.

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

- (state name value ...) declares the position. (let name expr ...) names a value computed from the current position whenever it is read; lets can use other lets. (won expr) is (let won expr). (let (name a b) expr) defines a function: (name x y) anywhere stands for expr with x and y put in for a and b, as in (let (gap a b) (abs (- a b))). Inside a built name an argument is an index: with (let (cell i) b<i>), (cell p) is the cell p points at.
- (move name [:if guard] name expr ...) is a named move. Its assignments are all computed from the position before the move and happen at once, so (move a p1 p2 p2 p1) swaps two values. A name it does not assign keeps its value. If the guard is 0 the move does nothing.
- Families: :for v low high ... (inclusive, several variables allowed; a bound may be an expression of numbers, like (* 2 9), or of the variables before it: :for a 1 6 b a 6) repeats a state, let, move or law for every value; :where cond keeps only the members where cond is not 0. A name with <...> is built from loop variables, with + - * allowed inside: c<r><c>, t<k+3>. Inside a move, (for v low high ... [:where cond] name expr ...) repeats assignments. Loop variables read as numbers anywhere in the form.
- Operators: + - * / mod min max sin cos tan abs sqrt floor pow fact % (as in (pow 2 k)), (if c a b), (cond c1 v1 c2 v2 ... otherwise), (= a b ...) (!= a b) (< a b ...) (> a b ...) (<= a b ...) (>= a b ...), (and ...) (or ...) (not a) (xor ...). Comparisons give 1 or 0.
- Reductions over a family inside an expression: (sum e :for k 1 9), and likewise count all any min max; :where c keeps the members where c is not 0 and may read the position; :else v is the value of an empty min or max. Example: (min i :for i 1 3 :where (= d<i> p) :else 4).
- (in x a b c) is 1 if x equals one of them; (at i v0 v1 v2) picks the value at index i, from 0. Tuples in brackets compare whole: (= [t1 t2 t3] [1 2 3]), (in [x y] [1 0] [3 1]).
- :each [v w] [1 x] [2 y] ... repeats over listed rows; a value may be a number, a name or an expression, and a name can be used where a state name goes, or start a built name: (move take<h> :each [h s] [a x] [b y] s (- s 1)), and with [a] [x] [y], a<k> is x<k> or y<k>. A family's name needs a <...>: to name moves x and y themselves, write (move <m> :each [m v] [x a] [y b] v (+ v 1)).
- A name whose <...> reads the position is computed when the move runs: with (let b ...) the cell of the blank, t<b> reads that cell and (move m ... t<b> 5) sets it. If two names built from the position land on the same cell, the later one wins, so p<b> p<j> p<j> 8 swaps the blank b with j even when j = b. Inside <...> go numbers, names (built ones too) and + - * % with brackets, so x<(k+x<k>)%10> reads the cell the value in x<k> points to; % is a remainder that is never negative: w<i%8+1>. A function argument used inside a built name may be a number, a name, or + - * mod of those: (cell (mod (+ p 1) 9)).
- Family tuples: (= [p<k> :for k 1 12] [...]). (state w<k> 0 :for k 1 8 :mod 12) makes those names wrap at 12 after every move; :mod applies to every name in that (state ...) form. A list gives a family its start values in order: (state c<r><k> [2 2 0 1] :for r 1 2 k 1 2).
- % works in any built name, loop variables included: (for k 1 20 p<k> p<k%20+1>) rotates a ring.
- Inner loops take :each too, with expressions over outer loop variables: (for :each [i j] [r k] [(+ r 1) k] [(- r 1) k] [r (+ k 1)] [r (- k 1)] :where (and (>= i 1) (<= i 9) (>= j 1) (<= j 9)) c<i><j> (- 1 c<i><j>)) flips a cell and its neighbours.
- On a grid kept as one row of rows W wide, :dirs d W stands for :each [d] [1] [-1] [W] [-W], the four neighbours: (move m<d> :dirs d 7 :if (= c<p+d> 1) p (+ p d)). Walls are free as start values, so pad the edges with them rather than test the edges.
- Move sequences may repeat: r^12 repeats a move, (s r)^11 a group, in laws and on the command line.
- (param n 8 m 12) names constants the rules need; use them anywhere a number goes (values, :mod, :for bounds, inside <...>, r^m). Every command takes --set n=5,m=3 to read the game at another size; (param n) with no default must be given with --set.
- (law name (moves...) (moves...)) claims that the two sequences end in the same position from every position reachable from the start; () is the empty sequence.

Your game needs a (won ...).

Commands:
  node /home/claude/gfl-d121/gfl.js rules play game.gfl --moves a,b,c      every state and let after each move
  node /home/claude/gfl-d121/gfl.js rules laws game.gfl                       check every (law ...) from every reachable position
  node /home/claude/gfl-d121/gfl.js rules ask game.gfl shortest | reachable | winning
  node /home/claude/gfl-d121/gfl.js rules ask game.gfl same "a b a" "b a b"   ("-" for the empty sequence)
  node /home/claude/gfl-d121/gfl.js rules ask game.gfl same "a b a = b a b; a a = -"   (several pairs, prints a list)
  node /home/claude/gfl-d121/gfl.js rules ask game.gfl reach "x=1 y=2" [--moves a,b]
  node /home/claude/gfl-d121/gfl.js rules ask game.gfl reach "(all (= c<r><k> (if (= [r k] [1 1]) 1 0)) :for r 1 9 k 1 9)"   (a position as an expression)
  node /home/claude/gfl-d121/gfl.js rules structure game.gfl                  what the tool sees in your moves
  node /home/claude/gfl-d121/gfl.js rules sweep game.gfl n=2..8 m=2,3 [--ask reachable,shortest,laws] [--expect reachable="m**(n-1)"]
                                                        the same rules at every size: answers, laws, exact answers checked against search, your formula checked exactly (Python style, factorial(x) allowed, or GFL prefix)
  node /home/claude/gfl-d121/gfl.js rules ask game.gfl shortest --guide h      guided search, if (let h ...) never overestimates the moves left
Every answer says how it was found. When the moves only rearrange values (copying them and comparing them for equality or with constants) or only add fixed amounts modulo fixed numbers, same, laws, reachable and reach are proved for any size, and so is shortest for added amounts; otherwise searches stop after 300000 positions and say so (--limit N changes that). A false "same" or law names the fewest moves from the start to a position where the two sides end apart.

Work the way a GFL user would: use GFL and the gfl command only. Do not write or run Python, JavaScript or any other language.
