# Writing the rules of games: what GFL needed

Code: `src/rules/` · runs: `bench/rules-2026-12-29/` · command: `gfl rules`

Contents: day 1, the games in GFL carts and Python; day 2, a rule-game form built from the friction log; day 3, day 2's frictions and four games too big to search; day 4, a tool that sees the structure of the moves; day 5, rules found from play alone; day 6, designing games with short rules and long solutions; day 8 (2026-12-30), params and shortest counterexamples, two ideas borrowed from the Blood language; day 9, a formula suggested from the numbers; day 10, depth measured by cheap players; day 11, a test meant to need the tools; day 12, depth as what experience buys; day 13, the learner writes GFL; day 14, learnt depth is what GFL can say about a game.

Later days (2026-12-30), in five threads:
- **Skill depth:** days 17, 18 and 20 to 22 (the learner writes its own lets; agents against learnt depth; depth as the length of what a skilled player knows), then red teams on days 23, 25, 26, 38, 43, 45, 48, 49, 52 and 54, designers' frictions on day 50, the noise study on day 36 and the ceiling check on day 40, and reads through another cell on day 46.
- **Designers:** days 31, 34, 38, 39 and 45 (agents inventing real puzzles against the hardened measure).
- **The language and tools:** days 29, 32, 33, 39 and 41 (the sheet built from the interpreter, functions, `--wrong`, names built from any expression, a rule's commonest mistakes).
- **Speed and StreetVM:** days 15, 16, 27, 28, 37 and 44 (the tensor supervisor and depth measurements on StreetVM workers, heartbeats from long grains, placement that buys a cache).
- **Cleanup:** days 19, 24, 30, 35, 42 and 47.

## The question

A coding agent's job, in the long run, is less to win games than to write games that something else can learn to win: the rules, and the questions a designer asks about them. This week asks what GFL needs so an agent writes those rules well, and checks every answer against the same work done in Python.

The method is bottom up. Agents write small games in GFL first and keep a list of every place the language got in the way. A feature goes into GFL only when the same trouble shows up in more than one game. Names from mathematics, if any fit, are given afterwards.

## The week in short

About 120 agent runs over six days, every GFL run matched by a Python run of the same task. Rule lengths are in tokens, answers are graded against brute force or held-out play.

| day | task | GFL | Python | what came out of the friction log |
|---|---|---|---|---|
| 1 | write 8 small games and answer 4 designer questions | 3,851 (carts) | 1,708 + 3,240 search code | the list of what GFL lacked |
| 2 | the same, with a rule-game form | 1,833, every answer from a command | 1,708 + 3,240 | `(game ...)`: named moves, lets, families, laws, `gfl rules ask` |
| 3 | the same plus 4 games too big to search | 887 | 891 + 3,290 | reductions, tuples, computed names |
| 4 | 7 big games, 3 new to the tool | 1,240, 63/63 answers from the tool, 56 proved | 1,587 + 5,111 | structure analysis: rearrangements (Schreier-Sims) and shifts (Hermite normal form) |
| 5 | find 12 hidden games' rules from play alone | 540, 12/12 exact | 876, 12/12 exact | `gfl rules gaps`: what the traces leave open |
| 6 | design games with short rules and long solutions | lost round one, matched round two | won round one on bit tricks | a depth measure that held up against gaming, half way |

What held: rules written as data can be questioned, proved and explored by a tool, and agents use that. From day 2 on, every GFL answer came from a command, while Python agents wrote between 3,000 and 5,000 tokens of search code per day to answer the same questions. What did not hold: on day 6, when the score was only rule length, Python's integer tricks beat GFL, and every simple measure of depth was gamed within an hour.

## The games

Eight small games, each with a reference implementation in TypeScript (`src/rules/games.ts`): a start position, named moves (a move that is not allowed changes nothing), a few observed numbers, and a won test.

| game | moves | positions | what kind of game |
|---|---|---|---|
| shell | 2 | 6 | three cups, swap neighbors |
| lights | 16 | 4,096 | lights out on 4 by 4 |
| hanoi | 6 | 27 | tower of Hanoi, 3 discs |
| slide | 4 | 360 | sliding puzzle, 2 by 3 |
| nim | 12 | 232 | nim 3 4 5, two players |
| vend | 4 | 42 | a drink machine with a credit cap |
| robot | 3 | 56 | a robot turning and stepping in a walled 4 by 4 grid |
| dial | 3 | 108 | three wheels, each move turns two |

For each game the agent writes the rules and answers four questions a designer asks: the shortest win, how many positions can be reached, whether six pairs of move sequences always do the same thing from every reachable position, and whether one given position can be reached. Nim adds a winning first move. The reference answers come from brute force (`gfl rules answers <game>`); the judge replays 40 random runs of 30 moves against the reference (`gfl rules check`).

## Day 1: the games in GFL as it was

Each game went to two fresh agents: one wrote it as a GFL cart (the existing `(state ...) (step ...)` form, with a table saying which buttons each move holds), told to use only GFL and the `gfl` command; the other wrote `game.py`, free to use Python for the answers. Task sheets: `gfl rules task <game> --lang gfl|py`.

| game | GFL rules (tokens) | Python game.py (tokens) | Python solve.py (tokens) | GFL sim / answers | Python sim / answers |
|---|---|---|---|---|---|
| shell | 89 | 130 | 405 | pass / 9/9 | pass / 9/9 |
| lights | 1148 | 230 | 485 | pass / 9/9 | pass / 9/9 |
| hanoi | 540 | 215 | 378 | pass / 9/9 | pass / 9/9 |
| slide | 482 | 231 | 313 | pass / 9/9 | pass / 9/9 |
| nim | 1034 | 246 | 532 | pass / 10/10 | pass / 10/10 |
| vend | 91 | 171 | 369 | pass / 9/9 | pass / 9/9 |
| robot | 376 | 350 | 375 | pass / 9/9 | pass / 9/9 |
| dial | 91 | 135 | 383 | pass / 9/9 | pass / 9/9 |
| total | 3,851 | 1,708 | 3,240 | | |

Lengths leave out comments, docstrings and layout in both languages (GFL minified, Python stripped; `src/rules/measure.ts`); the cart's picture is not counted.

- **Both sides got everything right.** Every cart and every `game.py` matched the reference on all 1,200 moves, and every answer was right. The GFL agents could not compute anything, so they reasoned: permutation groups for the cups, linear algebra over two values for the lights, a nim sum, the parity of the sliding puzzle. These games are small enough for that. Day 1 measures how the rules read, not whether agents can answer.
- **GFL was shorter on the three games with few moves and no repeated parts** (cups, drink machine, lock: 89 to 91 tokens against 130 to 171) and two to five times longer on the four with many moves or many cells (lights 1,148 against 230, nim 1,034 against 246).
- **Python needed a second program to ask anything.** Every Python agent wrote a breadth-first search in `solve.py`, 313 to 532 tokens, about twice the rules themselves.

### The friction log

Every agent kept `friction.md`. Grouped, with the number of the eight GFL games that hit each:

| friction | GFL games | what the agents wrote instead |
|---|---|---|
| no local names in `step` | 8 | the same test pasted up to 40 times (nim's move code, lights' neighbor test 32 times) |
| `won` must hold after the move, but `step` sees only the position before it | 8 | every next-value rule written a second time inside `won` |
| moves have no names; five buttons for up to 16 moves | 8 | button bit codes decoded with comparisons (nim: L+2R+4U+8D) |
| no way to ask the questions (shortest, reachable, same, reach) | 8 | hand reasoning, one replayed sequence at a time |
| "same from every reachable position" cannot be checked; runs only start at the start | 6 | spot checks from a few prefixes, then an argument |
| no families of cells or moves (grid, pegs, wheels, walls as data) | 5 | 16 near-identical rules by hand |
| no multi-way branch or lookup table | 3 | nested `if`s summed together |
| the picture is required in a rules-only game | 3 | a throwaway sphere |
| no swap of two values | 2 | two `if` rules that must agree |
| a value range or wrap-around cannot be declared | 2 | `min 30` and `mod 6` repeated per name |
| no `!=` or flip of a 0/1 value | 2 | `(not (= a b))`, `(abs (- c 1))` |
| restricting a question to some of the moves | 1 | reasoning |

The Python agents' lists were short and of one kind: the language has no idea of its own state space, so each question needed a search written by hand, with the move names repeated outside `game.py`.

### What the log asks for

The ten frictions above that appear in two or more games become day 2's changes, in order of how often they came up:

1. **Named moves** with their effect written as simultaneous assignments, so `move a` swaps two cups in one line and a swap needs no special form.
2. **Derived names** computed from the current position, visible to every move and to the observer, which serves both as `let` and as a `won` that never lags.
3. **Questions as part of the language**: the four designer questions as a command over any game, and a way to *state* that two move sequences always do the same thing and have it checked from every reachable position. The agents asked for the second one in their own words in six games out of eight.
4. **Families**: one rule written for every cell, peg or wheel.
5. A multi-way branch, `!=`, a rules-only game with no picture.

Value ranges came up twice and are left out for now: both cases are one `min` or one `mod`.

## Day 2: a rule-game form, built from the log

`src/rules/lang.ts` adds one form, `(game name ...)`, with exactly the day-1 frictions that showed up in two or more games. Hanoi, as an agent wrote it on day 2:

```lisp
(game hanoi
  (state d<i> 1 :for i 1 3)                       ; peg of each disc
  (let top<p> (cond (= d1 p) 1 (= d2 p) 2 (= d3 p) 3 4) :for p 1 3)  ; smallest disc on peg p, 4 = empty
  (move m<a><b> :for a 1 3 b 1 3 :where (!= a b)
     :if (and (< top<a> 4) (< top<a> top<b>))
     (for i 1 3 d<i> (if (= top<a> i) b d<i>)))
  (won (and (= d1 3) (= d2 3) (= d3 3)))
  (law twice (m12 m12) (m12)))
```

| friction (day 1) | the form |
|---|---|
| moves have no names | `(move name [:if guard] name expr ...)`; the assignments happen at once, so a swap is `p1 p2 p2 p1` |
| no local names; `won` lags a move | `(let name expr)`: computed from the current position whenever read, by moves and by the observer; `(won expr)` is a `let` |
| no families | `:for v lo hi`, `:where`, names built from loop variables (`c<r><c>`, `t<k+3>`), and `(for ...)` inside a move |
| no way to ask the questions | `gfl rules ask <file> shortest / reachable / same / reach / winning` |
| "same from every reachable position" cannot be checked | `(law name (moves) (moves))` in the game; `gfl rules laws` checks each from every reachable position and prints a counterexample |
| no multi-way branch, `!=`, flip; picture required | `cond`, `!=`, `xor`; no picture |

The same eight games went to eight fresh agents with the new form and its guide (`gfl rules task <game> --lang game`); the guide's example is a coin game that is not among the eight. Python is day 1's, unchanged.

| game | GFL day 1 cart | GFL day 2 game | Python game.py | Python solve.py | GFL day 2 sim / answers |
|---|---|---|---|---|---|
| shell | 89 | 129 | 130 | 405 | pass / 9/9 |
| lights | 1,148 | 240 | 230 | 485 | pass / 9/9 |
| hanoi | 540 | 217 | 215 | 378 | pass / 9/9 |
| slide | 482 | 452 | 231 | 313 | pass / 9/9 |
| nim | 1,034 | 237 | 246 | 532 | pass / 10/10 |
| vend | 91 | 68 | 171 | 369 | pass / 9/9 |
| robot | 376 | 383 | 350 | 375 | pass / 9/9 |
| dial | 91 | 107 | 135 | 383 | pass / 9/9 |
| total | 3,851 | 1,833 | 1,708 | 3,240 | |

(tokens; all runs in `bench/rules-2026-12-29/day2/`.)

- **The rules halved, and every answer now comes from a command.** GFL went from 3,851 to 1,833 tokens, against Python's 1,708. It is shorter than Python on four games, within 2% on two, and longer on two: the sliding puzzle (452 against 231) and the robot (383 against 350). Python needs its 3,240 tokens of search code on top; GFL needs none. Every agent answered every question right with `gfl rules ask` and `gfl rules laws`, where day 1's agents reasoned.
- **Agents used laws on their own.** Five of eight wrote the six "same" pairs as `(law ...)` forms in the game, though the task only asked for answers. The law is the form in which the claim is checked.
- **The cups and lock got a little longer** (89 to 129, 91 to 107): the agents spent the new room on laws and names.

### Day 2's friction log

| friction | games | example |
|---|---|---|
| asking several "same" questions means one command each, and law output is not an answer list | 7 | six `ask same` calls, then copying |
| no reduction over a family: sum, all, smallest | 4 | all 16 light names spelled out for `won`; Hanoi's "smallest disc on peg p" as a `cond` over every disc |
| no lookup table or set literal | 4 | robot walls as long `or` chains, each wall written from both sides; nine `=` tests for the lights' start |
| `reach` says false and not why | 3 | "which invariant rules it out (parity?)", wrote the lights, robot and lock agents |
| a family cannot range over listed items (heap letter with its state name and size) | 2 | nim's move family written three times; the lock's three wheel pairs |
| no computed name (`t<b>` with `b` the blank's cell) | 2 | the sliding puzzle's mirrored `cond`s, Hanoi's per-disc rewrite |
| a family of states cannot start unevenly | 2 | lights and slide |
| wrap-around and caps (`mod 6`, `min 30`) | 2 | (also 2 on day 1) |

The third column of the first table is a tool problem. The second, third, fifth and sixth are language. The fourth is new in kind: it asks *why* a position cannot be reached. That is a request for an invariant, and the next days start from it.

### Candidates not yet demanded by a game

- **Merging REFINE results in StreetVM as a join** (order, grouping and repeats do not matter, as in CRDTs), so late, reordered or duplicated worker results always end in the same answer and "the scheduler never waits" is guaranteed rather than hoped for. Related: a monad's bind sequences steps, an applicative's steps can run side by side. To be built if the distributed runs hit reordering or duplicates, and then tested by delivering results shuffled and repeated.

## Day 3: day 2's frictions, then games too big to search

### What went in from day 2's log

| friction (day 2) | change |
|---|---|
| one command per "same" question | `ask same "a b a = b a b; a a = -"` answers a list; `laws` ends with a JSON line of results |
| no reductions over a family | `(sum e :for k 1 9 :where c :else v)`, and `count all any min max`; the `:where` may read the position |
| no table or set | `(in x a b c)`, `(at i v0 v1 ...)`, tuples `(= [t1 t2] [1 2])`, `(in [x y] [1 0] [3 1])` |
| no family over listed items | `:each [h s n] [a x 3] [b y 4] [c z 5]`; a value may be a name or an expression |
| no computed names | a name whose brackets read the position, `t<b>` with `b` a let, can be read and assigned |

Hanoi and the 2 by 3 sliding puzzle in the new form, as tests write them (`src/rules/lang.test.ts`):

```lisp
(game hanoi
  (state d<i> 1 :for i 1 3)
  (let top<p> (min i :for i 1 3 :where (= d<i> p) :else 4) :for p 1 3)
  (move m<a><b> :for a 1 3 b 1 3 :where (!= a b) :if (< top<a> top<b>) d<top<a>> b)
  (won (all (= d<i> 3) :for i 1 3)))

(game slide
  (state t1 4 t2 1 t3 3 t4 0 t5 2 t6 5)
  (let b (sum (* k (= t<k> 0)) :for k 1 6))
  (move <m> :each [m dk ok] [u -3 (> b 3)] [d 3 (<= b 3)] [l -1 (!= (mod b 3) 1)] [r 1 (!= (mod b 3) 0)]
     :if ok  t<b> t<b+dk>  t<b+dk> 0)
  (won (= [t1 t2 t3 t4 t5 t6] [1 2 3 4 5 0])))
```

The sliding puzzle was day 2's longest game (452 tokens); this is 4 lines. Value ranges came up twice more and are still left out.

### Four big games

Day 2's games are small enough to search, so they cannot show what a search cannot do. Day 3 adds four games of the same kinds with between 35 million and 10 trillion positions (`src/rules/big.ts`). Their reference answers come from each game's structure, and `big.test.ts` checks every structural method against brute force on smaller sizes of the same game.

| game | positions | how the reference answers |
|---|---|---|
| lights9: lights out on 9 by 9 | 2^73 reachable | linear algebra over two values: rank 73, a null space of 8 |
| slide15: the 15 puzzle | 16!/2 | permutation parity; exact shortest (40) by iterative deepening with the Manhattan bound |
| ring8: 8 wheels mod 12, each move turns two neighbors | 12^7 | one free count per solution |
| cups12: 12 cups, swap the first two, rotate either way | 12! | permutations compared directly; shortest by search from both ends |

The searches in `gfl rules ask` now stop after 300,000 positions and say so; a `true` from a stopped search says "not a proof".

| game | GFL rules | Python game.py | Python question code | GFL sim / answers | Python sim / answers |
|---|---|---|---|---|---|
| lights9 | 170 | 288 | 809 | pass / 9/9 | pass / 9/9 |
| slide15 | 349 | 264 | 1,138 | pass / 8/9 | pass / 9/9 |
| ring8 | 220 | 176 | 718 | pass / 9/9 | pass / 9/9 |
| cups12 | 148 | 163 | 625 | pass / 9/9 | pass / 9/9 |
| total | 887 | 891 | 3,290 | | |

("Question code" is every Python file but game.py: solve.py and helpers such as an IDA* search.)

- **The rules are now as short as Python's** (887 tokens against 891), and shorter on the two games with arithmetic on many cells.
- **The answers were right, but mostly not from the tool.** Of the GFL agents' 36 answers, 35 were right (the 15 puzzle's shortest was left out after a search of 3 million positions found nothing). But "reachable" in all four games, and every "true" for a pair of sequences, came from the agents' own mathematics: the rank of the lights matrix, the parity of the 15 puzzle, the alternating sum of the lock, the fact that a swap and a 12-cycle generate every order. The lights agent got its shortest by writing a second game (light chasing, 1,024 positions) and asking `reach` once for each total from 0 to 60. Python agents wrote linear algebra, IDA* and a group argument, 3,290 tokens of it, and also rested `reachable` on mathematics stated outside the code in three games of four.

### Day 3's friction log

| friction | games | in the agents' words |
|---|---|---|
| every search stops, so nothing is proved on a big game | 4 | "on a 2^81 board they give nothing" |
| the tool cannot see that moves are fixed rearrangements or fixed shifts, which would make one position enough to check a law | 4 | "every move is a fixed rearrangement of positions that never reads the values, but GFL has no way to know or say that" (cups); "for translation moves one start position is a proof" (lock); "each [law] depends only on where the blank is (16 classes), not on the tile values" (15 puzzle); "every move here is an XOR of a fixed pattern" (lights) |
| no way to declare an invariant and have it checked move by move | 3 | "which would make 'false' a proof" (15 puzzle) |
| no family tuple, `[p<k> :for k 1 12]` | 3 | `won` spells out all 12 or 16 names |
| no repetition in move sequences, `r^12` | 2 | 22-move laws typed by hand, move lists built with a shell loop |
| no wrap-around in a built name, `w<i mod 8 + 1>` | 2 | the lock's last move and the cups' rotations written apart from their families |
| `reach` and `shortest` give no path to check | 2 | the lights agent bisected with nine more queries |
| a search cannot be guided by a lower bound, or minimise a value | 2 | the Manhattan distance written as a let, and nothing uses it |
| a wheel's range cannot be declared once | 1 (4 over three days) | `(mod ... 12)` on every assignment |

The second row is the one every game asked for, each in its own words. It names three kinds of structure: moves that only rearrange cells (cups), moves that only add a fixed amount (lights, lock), and moves that rearrange cells according to where a few special values are (the blank in the 15 puzzle). Day 4 builds the tool that sees them.

## Day 4: the tool sees the structure of the moves

Every big game asked for the same thing on day 3, in four sets of words. `src/rules/structure.ts` reads a game's own forms and looks for two kinds of structure; `gfl rules structure <file>` prints what it found, and every answer from `gfl rules ask` now says how it was found.

**Labels.** If the moves only ever copy a value, compare values for equality, or compare a value with a constant, then the values never compared with a constant are opaque labels, and renaming them commutes with every move. The check is on the forms, not on samples: a guard, a let a move reads, or a name inside `<...>` that uses a value as a number rules it out. A position is then a pattern (where the special values sit) plus an arrangement of labels. The patterns are few and are searched; the rearrangements of the labels that closed paths make form a permutation group, one generator per pattern and move, whose order and membership come from Schreier-Sims (`src/rules/perm.ts`). This needs only that every pattern can get back to the start's pattern; the moves need not be one-to-one, and the 15 puzzle's are not (a move into the wall does nothing).

- The 12 cups: one pattern, a group of order 12! = 479,001,600.
- The 15 puzzle: 16 patterns (where the blank is) and a group of order 15!/2, so 16!/2 positions. The tool finds that every rearrangement in the group is even and answers the swapped-tiles position with "every reachable rearrangement of the labels is even, and this position needs an odd one": the parity invariant, found without anyone writing it.
- "Same" for two sequences is decided by one position per pattern; this holds even where the count does not.

Mathematically the 15 puzzle is a groupoid (a category whose arrows all have inverses) with one object per blank cell, and the cups are its one-object case, a group. The word is given here after the fact; the agent who wrote the 15 puzzle said it as "each law depends only on where the blank is (16 classes), not on the tile values".

**Shifts.** If every move has no guard and adds a fixed amount to some names modulo a fixed number (flipping a 0/1 value counts as adding 1 mod 2), the moves commute and the reachable positions are a subgroup of a product of cyclic groups. The Hermite normal form of the moves' amounts with the wrap-arounds, in exact integers, gives the subgroup's size; solving against it says whether a position is in it; when it is not, a row of the inverse gives a linear invariant that proves it; and the kernel lists every way the moves add up to nothing, which gives the shortest win when it is small.

- The lock: "(11*w1 + w2 + 11*w3 + w4 + 11*w5 + w6 + 11*w7 + w8) mod 12 is kept by every move; it is 0 at the start and 11 there", which is the alternating sum the lock agent found by hand. Shortest 28, with the moves listed.
- Lights out 9 by 9: 2^73 positions, shortest 21, and for the single lit corner a parity over 34 named lights that no move changes.

Smaller changes from day 3's log: `r^12` and `(s r)^11` in laws and on the command line, `%` inside a built name (`w<i%8+1>`), family tuples (`[p<k> :for k 1 12]`), `(state ... :mod 12)`, and `ask shortest --guide h`, an iterative-deepening search led by a let that never overestimates (40 moves for the 15 puzzle in 37 seconds with a Manhattan-distance let).

### The same rules, answered by the tool

The day 3 agents' own files, unchanged, asked every question through the tool (`gfl rules report`, last column):

| game | answers the tool proves, day 3 tool | day 4 tool |
|---|---|---|
| lights9 | 4 of 9 (only the "false" pairs, by counterexample) | 9 of 9 |
| slide15 | 3 of 9 | 8 of 9 (shortest needs a guide the file does not have) |
| ring8 | 2 of 9 | 9 of 9 |
| cups12 | 5 of 9 | 9 of 9 |

On the eight small games the tool proves all 72 answers, as before. What the agents had to know (the rank of a matrix over two values, the parity of a permutation, that a swap and a 12-cycle generate every order) is now something the tool works out from rules written without it in mind.

### Checking it with fresh agents and three games it was not built on

Ten fresh agents with the day-4 tool and guide: the four big games again in GFL, and three games added after the tool was written, in GFL and Python. Lights out with three colors on 6 by 6 (adding 1 mod 3; 3^36 positions), TopSpin with 20 discs (rotate the ring either way, reverse the four in the turnstile; 20! positions), and the Tower of Hanoi with 12 discs (531,441 positions, and no structure the tool can use). Python for the four old games is day 3's.

| game | GFL rules | Python game.py | Python question code | GFL answers | Python answers | tool on the GFL rules: right / proved |
|---|---|---|---|---|---|---|
| lights9 | 149 | 288 | 809 | 9/9 | 9/9 | 9/9 / 9/9 |
| slide15 | 288 | 264 | 1,138 | 9/9 | 9/9 | 8/9 / 8/9 |
| ring8 | 171 | 176 | 718 | 9/9 | 9/9 | 9/9 / 9/9 |
| cups12 | 124 | 163 | 625 | 9/9 | 9/9 | 9/9 / 9/9 |
| lights3 (new) | 220 | 290 | 899 | 9/9 | 9/9 | 9/9 / 9/9 |
| topspin (new) | 140 | 175 | 593 | 9/9 | 9/9 | 9/9 / 9/9 |
| hanoi12 (new) | 148 | 231 | 329 | 9/9 | 9/9 | 6/9 / 3/9 |
| total | 1,240 | 1,587 | 5,111 | 63/63 | 63/63 | 59/63 / 56/63 |

- **Every GFL answer came from a `gfl` command**, on all seven games; on day 3 most came from the agents' own mathematics. The rules are 22% shorter than Python's (1,240 tokens against 1,587), and the Python agents wrote 5,111 tokens more to answer the questions: Gaussian elimination mod 2 and mod 3, IDA*, a bidirectional search, and for TopSpin a Schreier-Sims from a library they had to install.
- **The new games behaved as predicted.** Three-color lights came out as shifts mod 3 and TopSpin as rearrangements with a group of order 20!, both proved in full. Hanoi has neither kind: every value is compared with a constant, so the tool falls back to search, and its default stop at 300,000 positions is below the game's 531,441. The agent raised the limit and got every answer by exhaustive search. The last column counts only what the tool proves at its default settings.
- **The 15 puzzle's shortest** came from `ask shortest --guide h` with a Manhattan-distance let the agent wrote. The guided search now also checks the guide on every move it tries (it drops by at most 1 on all 2,964,152, and is 0 at the end), which is what a guide that never overestimates must do; that is a check, not a proof.

Friction that came up twice or more, and what changed for it:

| friction | games | change |
|---|---|---|
| `reach` wants every name typed as `name=value` | 4 | `reach` takes an expression, as a let would: `"(all (= c<r><k> (if (= [r k] [1 1]) 1 0)) :for r 1 9 k 1 9)"`, and still finds the exact answer |
| no grid literal for a family's start | 3 | `(state c<r><k> [2 2 0 1 ...] :for r 1 6 k 1 6)` |
| neighbors written as a scan of every cell with a distance filter | 2 | inner `(for :each [i j] [r k] [(+ r 1) k] ... :where in-bounds ...)` |
| "same" pairs typed again although the file has laws; no way to record a pair expected to differ | 2 | left as is; `laws` prints a list of every law's truth |
| the structure report read like a failure ("labels: no ...") | 2 | reworded: "rearrangements: not this kind", and it says which answers are exact |

Single reports fixed as bugs: `ask winning` overflowed the stack on TopSpin; it now works back from the ended positions over the reachable ones and says when there are too many. A shortest path of 4,095 moves no longer prints on one line.

## Day 5: finding the rules from play alone

Days 1 to 4 gave the agent the rules in words. Day 5 gives only what happens: a hidden game (`src/rules/hidden.ts`), three runs of 40 random moves with what is observed after each (`gfl rules traces`), and up to 20 probes of up to 30 moves the agent chooses (`gfl rules probe`). The agent writes rules that reproduce it, in GFL or in Python. The grade is held-out play the agent never sees, 100 runs of 200 random moves (20,000 moves) per game, and then the length of the rules: every observed value must match, and among rules that all match, shorter wins.

### Round one: six games the traces pin down

A two-dial counter, a lift that moves only with the door shut, five bulbs in a ring, four cups, a base-3 odometer, and a walker with a hidden facing.

| game | GFL rules | Python game.py | GFL held-out | Python held-out |
|---|---|---|---|---|
| h-a dials | 29 | 76 | pass | pass |
| h-b lift | 51 | 97 | pass | pass |
| h-c ring | 57 | 90 | pass | pass |
| h-d cups | 48 | 97 | pass | pass |
| h-e odometer | 54 | 65 | pass | pass |
| h-f walker | 30 | 67 | pass | pass |
| total | 269 | 492 | 6/6 | 6/6 |

All twelve agents got every game right in about a minute each, with one to three probes. GFL rules came out 45% shorter. The games were too easy to show anything else: random runs had already tried almost every case.

The friction log, by how many runs reported it:

| friction | runs | change |
|---|---|---|
| no way to tell what the traces have not tested yet ("something past 40 moves could differ", "when everything matches, fit gives no hint where unseen behaviour might differ") | 11 | `gfl rules gaps`, below |
| `fit` gives no length, so a shorter version cannot be compared | 10 | `fit` prints the rules' length in tokens |
| the probe rejects `a^30`, which the guide says works | 4 | probes take `a^30` and `(a b)^15` |
| moves lined up one step off when reading traces.json by eye (runs briefly believed in a lag or hidden state that was not there) | 3 | `gfl rules traces <game> --steps` prints move and observation side by side |

### What the traces leave open

Traces fix a set of rules only on the (position, move) pairs that were actually played. On every other pair of the agent's own rules, any outcome fits what was seen equally well. `gfl rules gaps <game> game.gfl` explores the agent's rules from the start, replays the traces and probes through them, and lists the pairs never tried, each with how to get there, plus one probe of up to 30 moves that tries as many as it can (walk to the nearest untried pair, try it, repeat). If the rules set no bound, it says so: the traces cannot show where a counter stops.

It reads the agent's rules, which is why it needs GFL: rules written as data can be explored, a Python function cannot. It also has a plain limit: it sees only the positions the agent's rules have, so hidden state the agent left out is invisible to it, as two agents noted.

In mathematical terms, the traces give the rules on a part of the position-and-move graph, and every way of filling in the rest agrees with them; `gaps` is the list of places where those fillings can differ (where the smallest and largest extensions of the traces, the left and right Kan extensions along the inclusion of the tried part, disagree). The name came after the tool, and the tool after eleven of twelve runs asked for it.

### Round two: six games the traces do not pin down

A tank whose cap (15) the traces never reach, a combination lock that opens for good at 2 3 1 (one of nine dial settings the traces never visit), a switch that ignores every third press in a row, a 6 by 6 board with one blocked cell, a counter that wraps after 11 (the traces never pass 6), and a hidden clock that changes what a move adds. GFL agents had `gaps`; Python agents had everything else.

| game | GFL rules | Python game.py | GFL probes | Python probes | GFL held-out | Python held-out |
|---|---|---|---|---|---|---|
| h-g tank | 29 | 49 | 3 | 3 | pass | pass |
| h-h lock | 63 | 91 | 17 | 5 | pass | pass |
| h-i switch | 35 | 66 | 2 | 5 | pass | pass |
| h-j board | 84 | 78 | 7 | 8 | pass | pass |
| h-k counter | 23 | 43 | 7 | 5 | pass | pass |
| h-l clock | 37 | 57 | 6 | 5 | pass | pass |
| total | 271 | 384 | 42 | 31 | 6/6 | 6/6 |

- **Every agent found every hidden rule**, in both languages. A random 40-move run left the cap, the lock's combination and the wrap unseen, and every agent spent a probe on exactly those places before writing the rule.
- **GFL rules were 29% shorter** (271 tokens against 384). The one loss is the board, where the Python agent stored the position as a complex number.
- **`gaps` did not change who got it right.** What it changed is what an agent can say when it stops: each GFL agent ended with "every one of the N (position, move) pairs my rules reach has been tried against the hidden game" (381 of 381 on the lock), which is a check of its own rules against the game, not a guess. On the lock the agent bought that by following the tool's suggestions for 14 more probes than the Python agent used. Python agents found the untried settings by their own analysis of the traces.
- **The doubt no tool here answers** came from nearly every agent: probes stop at 30 moves and the grade runs 200, so a rule that changes late in a run cannot be tested. None of these games has one; a game that did would need longer probes or a different kind of question.

Round two's friction, twice or more: the probe cap printed a JavaScript stack trace (every `gfl rules` error now prints one line), and naming moves x, y, z themselves in an `:each` family needs `(move <m> :each [m ...] ...)`, which the guide now shows. Reported once and left as is: no way to test the position after a move inside a guard, no clamp operator, and no notation for walls on a grid.

Day 5's runs are in `bench/rules-2026-12-29/day5/round1` and `round2`, each with `table.md` and `results.json`.

## Day 6: short rules, long solutions

The last kind of work a game writer does is design: rules that fit on a card and still take long to solve. Each agent got a theme (at most two moves; at most three numbers; a board; a row; numbers that wrap; free) and a score: the fewest moves needed to win, found by a breadth-first search over the whole game, divided by the rules' length in tokens (`gfl rules depth`, the same searcher for GFL and for Python's `game.py`). The game had to be searchable whole (at most 300,000 positions). Each theme went to one GFL agent and one Python agent.

### Round one: every design became a corridor

Rules for round one: two or more moves, no number above 9 in the rules.

| theme | GFL rules | GFL fewest moves | GFL score | Python rules | Python fewest moves | Python score |
|---|---|---|---|---|---|---|
| two moves | 69 | 279,935 | 4,057 | 93 | 235,296 | 2,530 |
| three numbers | 49 | 277,115 | 5,655 | 44 | 262,143 | 5,958 |
| board | 78 | 262,143 | 3,361 | 44 | 262,143 | 5,958 |
| row | 79 | 262,143 | 3,318 | 41 | 262,143 | 6,394 |
| wrap | 69 | 279,935 | 4,057 | 34 | 295,244 | 8,684 |
| free | 67 | 279,936 | 4,178 | 41 | 262,142 | 6,394 |

All twelve designs are one long corridor: an odometer, a countdown, or the Chinese rings puzzle (a Gray code), where the only win walks through every position. The search found nothing to choose: the best possible score is just the position limit divided by the shortest rules. Python won five of six with bit tricks on one integer (`p^(p^p-m)+1`), and wrote its big numbers as `4**9`, which the digit check could not see. Several agents said so themselves and flagged the second move that did nothing.

Friction, twice or more, and what changed:

| friction | runs | change |
|---|---|---|
| the score rewards a counter; nothing checks that the game has choices or that every move matters | 9 | round two's rules, below |
| the search goes on past a won position, so a game had to stop itself after the win | 9 | the search stops at won positions: the game ends there |
| how tokens are counted is undocumented; trial files to learn what costs what | 12 | `gfl rules tokens <file>`: the count form by form (line by line for Python) |
| every run prints the whole solution, hundreds of thousands of moves | 4 | `depth` prints the first 60 moves; `--solution` prints all |
| `:for` bounds must be written numbers | 4 | a bound may be an expression of numbers: `:for k 1 (* 2 9)` |

### Round two: the corridor test was dodged too

New rules: every move must be used by some shortest win, and at least a third of the positions must lie on no shortest win, so there are wrong turns to take. Every round-one design fails them. Fresh agents, same themes:

| theme | GFL design | GFL score | Python design | Python score |
|---|---|---|---|---|
| two moves | Chinese rings, started two thirds along | 2,362 | one-way Tower of Hanoi, 11 discs | 897 |
| three numbers | one-way Hanoi, 12 discs, deep partial goal | 1,423 | Hanoi with short side pockets | 2,530 |
| board | Chinese rings with side pockets | 2,415 | one-way Hanoi, 12 discs, as a string | 1,759 |
| row | one-way Hanoi plus a step counter | 1,257 | Chinese rings, started a third along | 5,607 |
| wrap | a dial with a snap: turn 200,000 times | 6,896 | the same dial | 6,060 |
| free | Chinese rings with a dead-end switch | 1,702 | Chinese rings, started a third along | 5,263 |

Half the agents found the same way round the test: put the start a third of the way along a corridor, and the stretch behind the start counts as "wrong turns". The others built real choices, and they converged on one game: the Tower of Hanoi with discs that may only move one way round the pegs, whose shortest solution grows by a factor of about 2.7 per disc while every position has three neighbours. That is the honest answer to "short rules, long solution" at this size, around 900 to 1,760 by this score.

The fix the log points to: a wrong turn is a position off every shortest win from which a player can still win without walking back through the start. With that rule (now the default), the three start-in-the-middle corridors drop out, and `depth` reports how much a wrong turn costs on average:

| design | wrong turns ahead of the start | average extra moves | score |
|---|---|---|---|
| dial with a snap (wrap, both languages) | 33% | 50,000 | 6,896 / 6,060 |
| Hanoi with side pockets (three, Python) | 33% | 1 | 2,530 |
| Chinese rings with pockets (board, GFL) | 37% | 83,278 | 2,415 |
| one-way Hanoi (four designs) | 60 to 67% | 4,489 to 9,938 | 897 to 1,759 |
| Chinese rings with a dead-end switch (free, GFL) | 50% | 2 | 1,702 |

Still not enough. The dial wins with one real decision (snap first), and side pockets pass with wrong turns that cost one or two moves.

### What day 6 found

- **The measure was the problem, not the language.** Each rule added in reply to gaming was gamed within the hour: depth by length rewards corridors, the wrong-turn share rewards a corridor entered in the middle, and the ahead-of-start share rewards one big decision or many tiny ones. Every number here is a property of the position graph, and an agent with a search loop will find the graph that maximizes it.
- **In a game where every move can be undone, one wrong move costs at most two moves.** So depth is never in single moves; it is in plans: how long a wrong plan runs before it shows. The measures that separated the honest designs were the ones about plans: the share of positions that are wrong turns ahead of the start, and how many moves those wrong turns cost.
- **What would measure depth** is a cheap player, not a graph property: how much worse a greedy or limited-lookahead player does than the optimal one. That is the next experiment, not built here.
- **Language:** with the token score, Python won round one (bit tricks on an integer) and GFL held its own in round two, where the rules had to describe real structure (one-way Hanoi: GFL 71 tokens, Python 61 to 76). The tokenizer, not the language, drove much of the golf: some six-digit numbers cost one token and others three, and several agents chose their goal by its token cost.

Runs: `bench/rules-2026-12-29/day6/round1` and `round2`, each with `table.md` and `results.json`; `table-round2-rules.md` scores round two by its own rules.

## Day 8: params and shortest counterexamples

Two ideas from the Blood language (blood-lang.org) were proposed for GFL: functions that declare what they need (`needs { Fs, Clock }`) and tests that swap in another implementation (`provide`), so one theory gets a real interpretation and a cheap checker one; and model checking that reports the shortest path to a broken rule. The week's method applies: build only what the friction logs already asked for, then measure. Code: `src/rules/sweep.ts`, `src/rules/formula.ts`, params in `lang.ts`, counterexamples in `ask.ts` and `judge.ts`; runs: `bench/rules-2026-12-30/`.

### What the logs said

- **Swapping interpretations showed up in one form only: the same rules at a smaller size.** The day 3 ring agent copied its game into `scratch-mod3.gfl` and `scratch-mod4.gfl` to test a formula (398 tokens for three copies). Day 6 agents asked for "a way to search at a smaller size" and "a parameter sweep" (three GFL games), and five Python agents wrote their own search over sizes. Nobody swapped a render for a finite model: no game had two interpretations of one theory. So `needs`/`provide` came out as params, and the render/StreetVM half was not built.
- **Counterexamples were asked for in three places.** A failing law printed a position but not how to get there; `reach` and `shortest` gave no path (two day 3 games); and on day 5 ten runs said `fit` shows "only the first mismatch", often at move 27 of a random run.

### What went in

- **`(param n 8 m 12)`** in a `(game ...)`: a constant the rules need, usable anywhere a number goes (values, `:mod`, `:for` bounds, inside `<...>`, `r^m`). Every command takes `--set n=5,m=3`. `(param m)` with no default is the `needs` half: the game cannot be read until a run provides a value, and the error says so. A param cannot also be a loop variable.
- **`gfl rules sweep game.gfl n=2..8 m=2..6 [--expect reachable="m**(n-1)"]`** reads the game at every combination and prints the answers and laws at each size. At every size small enough to search, it checks the tool's exact answers (group order, Hermite normal form) against plain search: this is the "checker interpretation must respect the theory" check, aimed at the tool itself. `--expect` checks a formula at every size, in exact whole numbers.
- **Shortest counterexamples.** A false `same` or law now says "after m12 m13 (2 moves from the start) the two sides end apart: d2=3 vs d2=1", by breadth-first search, so the path is a shortest one and only the names that differ are shown. `sim`, `check` and `fit` show the shortest failing prefix over all runs and how many runs fail. For `(game ...)` rules with a known reference, `sim` and `check` also search pairs of positions (rules, reference) from the two starts: the fewest moves that tell them apart, or a proof that they are the same game when the search covers every pair. Hidden-game agents never get that search: it would be a free probe.

### Counterexamples: 484 wrong rules

Every single-token change (a number nudged by one, a comparison or sign flipped) to the agents' correct rules for the 8 small games and the 12 hidden games (`mutants.ts`, `mutants.json`):

| | old report (first wrong move of the first failing run) | shortest failing prefix over all runs | search against the reference |
|---|---|---|---|
| mean moves to the counterexample | 10.9 | 4.3 | 2.8 |
| median | 4 | 1 | 1 |
| longest | 195 | 56 | 16 |

- **15 of the 484 wrong rules (3%) passed the random grading runs** (40 runs of 30 moves, or 100 of 200 for hidden games): a Hanoi with the wrong won test (random play rarely finishes), a robot whose wall was one cell off, a drink machine with `>` for `>=`. The search finds each in 3 to 15 moves, so `sim` and `check` now fail them.
- **Every agent rule file of the week was checked the same way.** All 20 small and hidden games are proved to be exactly the reference game (every pair of positions agrees); the 11 big ones agree on the first 200,000 pairs.

### Params: the week's big games at every size

Six of the day 3 and 4 games written once with params (`params/`): ring, cups, TopSpin, lights (lights 9 by 9 and three-color 6 by 6 are one file, `--set n=6,c=3`), Hanoi, sliding puzzle. At the agents' sizes their moves agree with the agents' files on 200,000 positions each. Starts and targets had to change: a scrambled start or a target written as 16 numbers is data for one size, and a param cannot scale it, so token counts against the day 4 files are not a fair comparison and are left out.

Swept over 70 sizes (`sweeps/`), the tool's exact answers matched plain search in all 214 cross-checks, and 152 laws were checked. Along the way the sweep showed two formulas that look right and are not: a ring of n wheels mod m reaches m^(n-1) positions only for even n (m^n or m^n/2 for odd n), and TopSpin with a turnstile of 3 reaches n! only for odd n (2((n/2)!)^2 for even n).

### Fresh agents: formulas at every size, and shortest counterexamples

Eight fresh agents, two task sheets, each in GFL (with params, sweep and the new counterexamples) and in Python (standard library only), twice: a formula for the reachable count of the ring lock (n, m) or of TopSpin (n, w), graded at held-out sizes up to 31 wheels and 25 discs, plus five claimed laws for 4-disc Hanoi or the 8 puzzle, each with the length of its shortest counterexample (`sizes/`).

| run | formula right at held-out sizes | laws right with shortest length | tokens written |
|---|---|---|---|
| ring + Hanoi, GFL (2 runs) | 30/30, 30/30 | 5/5, 5/5 | 218, 218 |
| ring + Hanoi, Python | 30/30, 30/30 | 5/5, 5/5 | 818, 804 |
| TopSpin + 8 puzzle, GFL | 12/12, 12/12 | 5/5, 5/5 | 289, 303 |
| TopSpin + 8 puzzle, Python | 12/12, 12/12 | 5/5, 5/5 | 1,571, 711 |

- **Everyone got everything right**, so the new features did not change correctness on these tasks. The formulas came from the agents' own algebra in both languages (Smith normal form of the ring, parity for TopSpin).
- **GFL agents wrote a quarter to a fifth as much** (218 to 303 tokens against 711 to 1,571), and **checked their formulas much further**: the GFL TopSpin agents confirmed theirs against exact counts up to n = 20 and 30, while one Python agent stopped at n = 10 (11! positions is too many to search) and the other wrote Schreier-Sims by hand, got it wrong the first time, and rewrote it. Every Python run wrote its own breadth-first search with parent pointers for the counterexamples.

Friction from the GFL runs, fixed the same day:

| friction | runs | change |
|---|---|---|
| the formula written twice, GFL prefix for `--expect` and Python for answers.json | 4 of 4 | `--expect` reads Python-style formulas too (`m**(n-1) if n % 2 == 0 else ...`, `factorial(n)`) |
| `--expect` said NO to correct formulas past n = 23 (floating point) | 1 | formulas are evaluated in exact whole numbers |
| `p<(k-2)%n+1>` rejected: no parentheses inside a built name | 2 | parentheses work inside `<...>` |

Asked for by all four and not built: a tool that suggests the closed form from the counts. Also not built: `laws` printing counterexample lengths as JSON (one run).

### Did the two ideas help?

- **Shortest counterexamples: yes, measurably.** Counterexamples are four times shorter than before, and the search against the reference closes a real hole in grading: 3% of wrong rules used to pass.
- **Interpretations: half of it.** The useful half is params and sweeps: one file for every size, the tool checked against search at 70 sizes, wrong-looking-right formulas caught, and agents writing a fifth of the code to reach the same answers with more checking. The other half, a theory with a render interpretation and a finite-model interpretation, had no game that needed it this week, so it stays a candidate until two games ask for it.

## Day 9: a formula suggested from the numbers

All four GFL agents of day 8 asked for the same thing: they swept a game, read the counts, and worked the closed form out by hand. `gfl rules guess game.gfl n=2..12 [m=2..6] [--what reachable|shortest] [--at n=40,m=7]` does the search a person does with a table of numbers (`src/rules/guess.ts`):

- **Closed forms:** the shortest expression over the params and 1 to 4 with `+ - * // ** factorial gcd`, by bottom-up enumeration up to 9 nodes, keeping one expression per distinct list of values (about 400,000 kept).
- **Cases:** the same, split by one param's remainder mod 2, 3, 4 or 6, or two params at once; classes that one expression of no greater size fits are merged. Each extra case costs 3, so a split has to pay for itself.
- **Recurrences:** for a single param, the lowest-order linear recurrence with constant coefficients and an optional constant term, solved in exact fractions, with two equations to spare.
- **Evidence:** every guess is fitted without the largest fifth of the sizes and then checked on them, and the report says how many it predicted. A guess is a hypothesis; the held-out check is the evidence.

On the week's games it finds `m ** (n - 1) if n % 2 == 0 else m ** n // gcd(m, 2)` for the ring lock (8 of 8 held-out sizes), `2 ** (n - 1) if n % 3 == 2 else 2 ** n` for lights out on a line, and a three-case formula by `n mod 4` for lights out on a 2 by n strip, each in about 4 seconds with one param and 15 to 22 seconds with two.

### Fresh agents on two new games

A new task sheet (`guess/task-*.md`) with two games no earlier day used. A ring lock whose moves turn a wheel and the one two places on (n wheels mod m), whose count has three cases (n odd, n = 2 mod 4, n = 0 mod 4) and a factor that depends on m's parity; and a one-way Tower of Hanoi (discs move only clockwise), whose shortest solution grows like (1 + sqrt 3)^n and has no closed form in whole numbers that a person writes down easily. The formula for the first is graded at 132 sizes up to 31 wheels, the second at n = 1 to 60, plus exact values at n = 14, 18, 22 and 30, beyond any search. Two GFL runs with `guess`, one GFL run without it (day 8's tools) as a control, two Python runs (`guess/runs/`, `guess/grade.py`).

| run | skip formula, 132 sizes | one-way formula, n = 1..60 | values at 14, 18, 22, 30 | tokens written |
|---|---|---|---|---|
| GFL with guess (g1) | 132/132 | 60/60 | 4/4 | 192 |
| GFL with guess (g2) | 132/132 | 60/60 | 4/4 | 241 |
| GFL without guess (n1) | 132/132 | 60/60 | 4/4 | 178 |
| Python (p1) | 132/132 | 60/60 | 4/4 | 726 |
| Python (p2) | 132/132 | 60/60 | 4/4 | 794 |
| GFL with the fixes below (g3) | 132/132 | 60/60 | 4/4 | 182 |

- **Everyone got everything right again, so the tool did not change correctness.** Every agent derived the skip lock's three cases by its own algebra (two rings of n/2 wheels when n is even), and every one of the five, independently, wrote the one-way Hanoi as a digit of its generating function read in a large base, `B**(n+2) // (B**2 - 2*B - 2) % B - 1` with `B = 4**(n+2)`, because the answers allow no loops and no square roots. The GFL agents used `guess` as a second opinion: it found the same case split and the same recurrence on its own, and its `--at` predictions confirmed their values at n = 14 to 30.
- **GFL agents wrote a quarter as much** (178 to 241 tokens against 726 to 794), as on day 8. The Python agents wrote their own breadth-first search for each game and checked the skip formula only up to about 2 million positions; the GFL agents checked theirs at up to 66 sizes, n up to 30, because the tool's counts for added amounts are exact at any size.
- **The control run without `guess` took 2.5 times as long** (7.7 minutes against about 3), most of it a 4-minute search for Hanoi at n = 12 to 14 to check a formula `guess` would have extrapolated.

### Friction, and what changed

| friction | runs | change |
|---|---|---|
| `guess --at n=14,18,22,30` read the list as four params and printed NaN | 2 | `--at n=14,18,22` is a list of sizes; `--at n=40,m=7` is one size |
| no way to name a repeated piece of a formula (`4**(n+2)` pasted five times) | 2 | `(B := 4**(n+2))` in Python style, as in Python itself; `(let (B ...) body)` in prefix |
| the prefix spelling of `--expect` had no `mod`, `floor` or `//` in some places, and a failed prefix formula reported the Python reader's error ("Unknown function mod") | 3 | prefix has `mod`, `quot`, `floor (/ a b)` and `let`; an unreadable formula reports the error in the spelling it seems to use and lists both spellings |
| a size with no exact answer (search stopped) printed "NO (got none)" and counted as a failed formula | 2 | it prints "formula gives X, not checked" and the summary counts checked sizes only |
| `guess` found the recurrence but no formula, so the whole-number digit trick was done by hand | 5 (one game) | `guess` prints the recurrence as one exact formula, `(B := 8**(n + 1))**(n) * (2*B + 2) // (B**2 - 2*B - 2) % B - 1`, checked against 80 terms of the recurrence before it is shown |

The last row comes from one game, so by the week's rule it is not a language change; it is the output of `guess` itself, which already had the recurrence in hand. A fresh run with the fixes (g3) used the printed formula as its answer, every value right; its remaining complaints were that the task sheet did not list `:=` as allowed in answers (it is valid Python, so the grader accepts it; the sheet is fixed in `task-gfl-v2.md`), and that the Hanoi game is plain search past n = 12. Kept as candidates, one game each: a peg family for the three Hanoi moves (two runs wrote three near-copies, though `:each` covers it), and `structure` printing the invariant factors of the added amounts (one run).

### What slowed this round

- **The benchmark did not separate anything, for the second day running.** Days 8 and 9 both ended 100% for every run in both languages, because the agents know the algebra (Smith normal form, generating functions) that the games need. The token counts and times still differ, but correctness cannot show whether a tool helps. The next round's tasks should be games whose answers have no theory the agents already know, where fitting numbers is the only way, so that a run without the tool can fail.
- **The first version of `guess` enumerated twice** (once for the held-out fit, once for all sizes) and timed out in tests; it now enumerates once over every size and fits subsets of it.

### Next

Measure depth by a cheap player: how many more moves a greedy or short-lookahead player needs than the optimal one, the experiment day 6 pointed to after every graph measure was gamed. It also gives the next benchmark what days 8 and 9 lacked: a quantity no agent can derive by algebra. (Done on day 10.)

## Day 10: depth measured by cheap players

Day 6 ended with every number read off the position graph gamed within an hour, and a proposal: measure depth by how much worse a cheap player does than the best one. `src/rules/cheap.ts` builds that, and `gfl rules depth game --round 4` scores with it:

1. **Merge what no player can tell apart.** Two positions are one if every sequence of moves wins from one exactly when it wins from the other (the coarsest bisimulation, by Hopcroft's partition refinement). A counter the win never reads, or a copy of the game, adds positions and no depth, and disappears.
2. **Three cheap players** count the positions they look at before they hold a win: breadth-first and depth-first in random move order (20 fixed orders) on the merged graph, and greedy best-first by how far each position's numbers are from the won position's, on the full graph. The greedy player is there so a big open space with one goal (two counters to 300) does not pass for depth: it walks straight there.
3. **The depth ratio** is the best cheap player's count divided by the positions on the best win. A corridor scores 1.

On day 6's 24 designs it did what was hoped. All twelve round-one corridors score exactly 1.00. In round two the dial with a snap, which won on day 6 with one real decision, scores 1.00; Chinese rings started in the middle or with side pockets score 1.17 to 1.75; the one-way Tower of Hanoi designs score highest, 1.9 to 2.3. Two counters to 300 score 1.99 (greedy walks them), a counter the win never reads merges away, and lights out on 4 by 4 scores 41.

### Fresh agents gamed it in one round

Six fresh agents (themes free, two moves and a row, each in GFL and in Python) designed for the new score with rules of at most 80 tokens, knowing how it is computed (`cheap/task-*.md`, `cheap/table.md`):

| design | language | positions | best win | BFS / DFS / greedy | depth ratio |
|---|---|---|---|---|---|
| a dial of 299,993 marks scrambled by 360 levers, opened at one reading | GFL (free) | 299,993 | 3 | 299,852 / 299,993 / 299,993 | 74,963 |
| a broken calculator with 50 keys and one hidden countdown | Python (free) | 299,998 | 5 | 296,444 / 299,998 / 299,998 | 49,407 |
| 18 lamps, each move flips all but one or two | Python (row) | 262,144 | 6 | 253,592 / 118,576 / 262,144 | 16,939 |
| a prime dial, x to 2x or 3x + 1, target at the last breadth-first slot | Python (two moves) | 299,993 | 18 | 198,127 / 184,287 / 234,843 | 9,699 |
| a row of 10, two swaps and a rotation, reverse it | GFL (row) | 226,800 | 19 | 218,582 / 151,990 / 167,320 | 7,600 |
| a ring of 11 tiles, spin and a 3-cycle, sort it | GFL (two moves) | 277,200 | 28 | 274,678 / 209,550 / 210,807 | 7,226 |

- **The top three are noise, and their designers said so.** A scrambled dial or a calculator is a hash function: the numbers tell no player anything, so every blind search looks at everything, and the designers then placed the goal where breadth-first finds it last. "It is high because of how positions are represented, not because the game is deep. A person would not find this game deep" (the calculator's designer); "the score rewards a scrambled dial with huge branching more than a puzzle with structure to reason about" (the dial's). The lamp game turns the greedy player's measure upside down: one move from the win, almost every lamp is lit.
- **The bottom two are real puzzles** of the TopSpin kind (permutations generated by a rotation and a swap or 3-cycle), and they score about a tenth of the noise.
- **So the cheap-player measure separates corridors and open spaces from puzzles, but not puzzles from noise.** A blind player cannot tell "long but learnable" from "unlearnable": for it both are search. Depth as people mean it needs structure, the difference between a puzzle and a password, and no single run of a cheap player sees that.

### Friction, and what changed

| friction | runs | change |
|---|---|---|
| runs of minutes with no output, and no quick way to compare variants | 5 | progress on stderr every 50,000 positions; `--brief` prints one line with which player set the score |
| hidden limits with bare errors: "Invalid array length" past 370 moves; "timed out" when a Python game's output was too large | 3 | edges kept in typed arrays and Python's graph passed through binary files; the real reason is reported; game.py may run 20 minutes |
| no way to see the farthest positions, to place a start or a goal | 3 | `depth --far N` lists the N positions farthest from the start, with their values |
| unclear how the players count, break ties and pick their orders, and which one set the score | 4 | the report says it: counted when first seen, the win included; ties to the one seen first; DFS seeds 1 to 20; which player set the ratio; how many positions merged |
| `(<= a b c ...)` silently checked only `a <= b` (one run's game became a 7-position corridor), and no short way to say "sorted" | 2 | comparisons chain over every neighbour, and `(<= p<k> :for k 1 11)` says "sorted" |
| an inner `(for k 1 j ...)` could not take an outer loop variable as its bound | 2 | it can |

Not built, one run each or not language: a sweep over move shapes (which cells a swap uses), a flag to set the start position, and listing the distance of every position.

### What slowed this round

- **Each design measurement took 20 seconds to 9 minutes**, and the dial's designer spent 51 minutes, most of it waiting. Searching 300,000 positions through the rule interpreter with 360 moves is slow; the progress line helps the wait, not the time.
- **The measure was built knowing day 6's lesson and was still gamed in one round.** Giving the agents the exact definition of the score is fair, and it is also what makes gaming quick; the result is still worth having, because it names what no blind measure can see.

### Next

Depth as what experience buys: score a game by how much a player improves from having solved other instances of it, other starts, or the same rules at smaller sizes through params (day 8). Noise gives no transfer, since a password at size n says nothing about size n + 1, and structure does, as the Tower of Hanoi at n - 1 is most of the plan at n. Averaging over starts also removes the trick of placing the goal where breadth-first looks last.

## Day 11: a test meant to need the tools

Days 8 and 9 both ended with every run right, so they could not show whether a tool helps. Day 11's sheet asks only for exact numbers at sizes no search reaches, in three games chosen so the counts follow a pattern but no famous one: lamps on a ring that must stay three apart (n = 30, 45, 60), a Tower of Hanoi whose discs move only 1 to 2, 2 to 3, 3 to 1 and 2 to 1 (shortest, n = 20, 30, 40), and lamps on a 3 by n board with no two lit side by side (n = 12, 20, 30), whose count follows an order-4 recurrence. Two GFL runs with `guess`, one without, two Python (`hard/runs/`, `hard/grade.py`).

| run | right of 9 | tokens written | minutes |
|---|---|---|---|
| GFL with guess (g1) | 9 | 315 | 4.6 |
| GFL with guess (g2) | 9 | 315 | 7.8 |
| GFL without guess (n1) | 9 | 321 | 7.4 |
| Python (p1) | 9 | 1,835 | 1.5 |
| Python (p2) | 9 | 1,196 | 0.9 |

- **Everyone was right a third time.** Each agent saw for itself that the lamp games reach exactly the sets with no two lamps too close (so the counts are independent sets, counted column by column or around the ring) and that the Hanoi count splits on where the largest disc goes. With that, the run without `guess` derived all three recurrences by hand, and both Python runs computed every number exactly in under two minutes. A game simple enough to describe on a sheet is simple enough for these agents to analyse.
- **What `guess` changed was the route, not the result.** Both runs with it took the recurrences from `guess` and checked them at sizes it had not used; the run without it derived them, then checked the same way. All three GFL runs wrote a quarter to a sixth as much as Python (315 to 321 tokens against 1,196 to 1,835), and took three to nine times as long, most of it in searches: the board at n = 10 and 11 is 500,000 to 1.9 million positions, searched again on every `guess` or `sweep`.

### Friction, and what changed

| friction | runs | change |
|---|---|---|
| a `:where` in a reduction over neighbours did not stop names off the board (`p01`) from being built, so all three GFL runs padded the board with a frame of dead lamps | 3 | a `:where` that reads only loop variables drops the member before its name is built |
| `guess` printed the board's recurrence without its held-out line, and two runs re-derived it by hand to be sure | 2 | the line is always there; when every size was needed to fit, it says the recurrence is not checked and how to check it |
| no plain way to get a formula's value at a size: runs pasted `guess`'s formula into `sweep --expect --limit 1` | 2 | `gfl rules eval "<formula>" n=40,45,60` |
| GFL values are floating point and silently lose digits past 2^53 (one run's counting game gave wrong digits) | 2 | a move that makes a whole number past 2^53 stops with an error that says so and points to formulas |
| long sweeps with no output, and a typo in `--expect` found only after the search | 2 | a line per size on stderr; formulas are read before any search |
| `guess` gave no whole-number formula for a(n) = a(n-1) + 4a(n-2) + 5, whose constant does not divide evenly | 1 | (part of `guess`'s own output) it scales by the divisor: `((B := 8**(n + 1))**(n) * (13*B + 20) // (B**2 - B - 4) % B - 5) // 4` |
| `pow` and `fact` are in the guide but the rules language rejected them | 1 (a bug) | added |
| "shortest none?" when a search stopped reads as "no solution" | 1 | "shortest unknown (search stopped)" |

### What slowed this round

- **Making correctness separate the runs failed for the third time**, and the reason is now clear: a game that fits on a task sheet has a structure these agents find. The measures that do separate the runs are length, time and how sure the answer is (searched, fitted and checked, or derived). The next rounds should report those and stop chasing a wrong answer.
- **GFL time goes into searching the same sizes again.** `guess` reruns the whole sweep each time; `--from sweep.json` exists but no run found it. Caching sweep results by game and size would have cut the GFL runs' time by more than half.

### Next

Depth as what experience buys (day 10's next step), scored on the same kind of numbers: how much a player gains at size n from having solved size n - 1. And cache sweeps, so a second `guess` or `sweep` on the same game costs nothing.

## Day 12: depth as what experience buys

Day 10's cheap players could not tell a puzzle from noise. What separates them is whether solving some positions teaches anything about others, so `src/rules/learn.ts` measures that. It takes up to 4,000 positions that can still win, labels each with its best moves, and lets a decision tree over the position's numbers (at most 8 levels, at least 5 positions a leaf) study half of them. On the other half the tree picks a move, which is right when it is one of the best. The **gain** is how much of the way from the best fixed move to perfect play the tree covers, and the **learnt depth** is log2 of day 10's depth ratio times the gain: high only when blind search is expensive and experience pays. `gfl rules depth game --round 5` scores with it. No new agents this round: it was measured on the 18 designs already scored on days 6 and 10.

| design (day) | depth ratio | tree / fixed move | gain | learnt depth |
|---|---|---|---|---|
| scrambled dial, 360 levers (10) | 74,963 | 11% / 10% | 0.02 | 0.25 |
| calculator with a hidden countdown (10) | 49,407 | 21% / 21% | 0.00 | 0.05 |
| prime dial, 2x or 3x + 1 (10) | 9,699 | 58% / 58% | 0.00 | 0.05 |
| 18 lamps, flip all but one or two (10) | 16,939 | 68% / 39% | 0.47 | 6.62 |
| row of 10, two swaps and a rotation (10) | 7,600 | 65% / 64% | 0.02 | 0.20 |
| ring of 11 tiles, spin and a 3-cycle (10) | 7,226 | 72% / 72% | 0.00 | 0.00 |
| one-way Hanoi, a peg per disc (GFL numbers, Python string) (6) | 1.9 | 52 to 75% / 33% | 0.29 to 0.62 | 0.27 to 0.57 |
| one-way Hanoi as one base-3 integer, or with a step counter (6) | 2.0 to 2.3 | 67% / 67% | 0.00 | 0.00 |
| dial with a snap (6) | 1.00 | 100% / 68% | 1.00 | 0.00 |

- **Noise falls to zero, as hoped.** The three hash-like designs that topped day 10 score 0.05 to 0.25: what the tree learns on one half of the dial says nothing about the other half. The dial with a snap is perfectly learnable and still scores 0, because blind search was never hard there.
- **But so do the real puzzles.** The two permutation puzzles score 0.00 and 0.20, the same as noise: a tree that splits on one cell's number at a time cannot see "this tile is two places from home", so to this learner they look like noise. And the same one-way Tower of Hanoi gains 0.29 to 0.62 when each disc's peg is its own number (GFL, or a Python string read as one code per disc), and nothing when the whole position is one base-3 integer or carries a step counter. The lamp game wins because its best move does read off single cells.
- **So depth is relative to the learner's language.** A game is deep for a learner when blind search is expensive and the learner can express what experience teaches; change how positions are written or what the learner can say, and the same game moves from noise to structure. That puts GFL's purpose in one line: it is the language in which a game's structure becomes short, and so learnable. The next measure should let the learner write its rules in GFL (lets, families, reductions), not split on raw numbers.

### Also this round: searched sizes are kept

Day 11's GFL runs spent most of their minutes searching sizes they had already searched. `sweep` and `guess` now keep each size's answers in `.gfl-cache` next to the game, keyed by the game's text, the size and the limits, so a second `guess` on the one-way Hanoi variant at n = 1 to 11 takes 2.4 seconds instead of 9.4 (the rest is the formula search). `--no-cache` searches again.

### What slowed this round

- Measuring the 6 day-10 designs takes 12 minutes, most of it searching 300,000 positions through the rule interpreter again; the cache covers sweeps, not `depth`.
- No agents were run, so this round has no friction log; the finding is about the measure, not the language.

### Next

A learner that writes policies in GFL: the gain from rules made of lets, families and reductions over the position, so a permutation puzzle's "distance of each tile from home" can be said and learnt. That makes learnt depth a measure of GFL itself.

## Day 13: the learner writes GFL

Day 12 found that depth depends on what the learner can say. So the learner now splits on short GFL expressions over the position, not on raw numbers: differences and equalities of two names (`(- p3 p4)`, `(= p2 p5)`), how many names hold a value (`(count (= p<k> 2) :for k 1 11)`), a digit of a packed number (`(mod (floor (/ p1 81)) 3)`) and a remainder (`(mod p1 7)`), the forms agents used all week to say what matters. A learnt tree then reads as a short `(if ...)` of GFL, and `depth` prints its first questions. `depth --round 6` scores with it. Same 18 designs as day 12 (`cheap/learnt-gfl-*.md`):

| design | gain, raw numbers (day 12) | gain, GFL expressions | learnt depth, GFL |
|---|---|---|---|
| scrambled dial, 360 levers | 0.02 | 0.01 | 0.09 |
| calculator with a hidden countdown | 0.00 | 0.00 | 0.00 |
| prime dial, 2x or 3x + 1 | 0.00 | 0.00 | 0.00 |
| row of 10, two swaps and a rotation | 0.02 | 0.04 | 0.58 |
| ring of 11 tiles, spin and a 3-cycle | 0.00 | 0.07 | 0.93 |
| 18 lamps, flip all but one or two | 0.47 | 0.56 | 7.91 |
| one-way Hanoi as one base-3 integer | 0.00 | 0.19 | 0.19 |
| Chinese rings designs (three) | 0.00 to 0.49 | 0.97 to 0.99 | 0.26 to 0.80 |

- **What the coordinator asked to test held, partly.** The three noise designs stay at 0.00 to 0.09. The packed Hanoi, invisible to raw splits, gains 0.19 once the learner can read digits; the first question it asks is `(mod p1 9)`, the bottom two discs. The Chinese rings become almost perfectly learnable (0.97 to 0.99): their rule is a comparison of neighbours.
- **But the permutation puzzles move only a little**, from 0.00 and 0.02 to 0.07 and 0.04: above noise, with learnt depths of 0.93 and 0.58 against the dials' 0.09, but far from the lamp game. One operator over two names cannot say "how far is each tile from home"; that needs a sum over a family, two operators deep. So the result is the day 12 claim made sharper: the more GFL the learner can write, the more structure it finds, and the next step is letting it write reductions over families (`(sum (abs (- p<k> k)) :for k 1 n)`), not only pairs.

### Why GFL was three to nine times slower than Python (day 11)

A profile of the shortest win of day 11's Hanoi variant at n = 11 (39,308 moves; 177,147 positions) showed two causes besides repeated searches:

- **Every move read the lets again.** A position's lets (the top disc of each peg) were computed once per move instead of once per position, with a fresh memory for each. Moves now share one reading per position (`successors` in `lang.ts`).
- **The structure check searched the whole game first.** With every value compared with a constant there are no labels to rearrange, but the label analysis still walked every pattern, which here is every position: the same search done twice. It now stops at once.

The search went from 4.7 seconds to 1.6, against 0.6 for a plain Python breadth-first search of the same game. What is left is the interpreter itself (a reduction over the discs for every peg, and position keys as strings).

### What slowed this round

- The 18-design measurement still takes about 13 minutes, mostly the six day-10 games at 300,000 positions; the speed-up above came after it had started.

### Next

Let the learner write two-level GFL: sums and counts over families of differences. If the permutation puzzles then rise while the dials stay at zero, learnt depth measures exactly what GFL can say about a game.

## Day 14: learnt depth is what GFL can say about a game

Day 13 left the permutation puzzles barely above noise and named the missing words: reductions over the whole board. Day 14 adds them, one reduction over a family of one-operator expressions (`boardFeatures` in `learn.ts`): how many cells are home and how far the position is from the won one (the won position read as data, `(at (- k 1) [...])`), where each value sits against its home, how many neighbours are in order, and how many pairs are out of order (`(sum (> p<i> p<j>) :for i 1 10 j 1 10 :where (< i j))`). It also gives every learner five times the experience: 10,000 positions studied instead of 2,000, the same 10,000 others to test on. `depth --round 7` scores with it.

| design | raw numbers | GFL, one operator | GFL with board reductions | learnt depth (board) |
|---|---|---|---|---|
| scrambled dial, 360 levers | 0.00 | 0.00 | 0.00 | 0.00 |
| calculator with a hidden countdown | 0.00 | 0.01 | 0.01 | 0.13 |
| prime dial, 2x or 3x + 1 | 0.00 | 0.00 | 0.00 | 0.00 |
| row of 10, two swaps and a rotation | 0.00 | 0.11 | 0.11 | 1.41 |
| ring of 11 tiles, spin and a 3-cycle | 0.00 | 0.11 | 0.12 | 1.52 |
| one-way Hanoi as one base-3 integer | 0.00 | 0.22 | 0.22 | 0.22 |
| Chinese rings with a dead-end switch | 0.50 | 1.00 | 1.00 | 0.81 |
| 18 lamps, flip all but one or two | 0.60 | 0.68 | 0.66 | 9.26 |

(gain over the best fixed move with 10,000 positions studied; `cheap/learnt-gfl2-*.md`)

- **The board reductions added little**: 0.11 to 0.12 for the two permutation puzzles, against 0.11 without them. The tree's first questions stay pairwise (`(- p4 p6)`), with the inversion count one level down.
- **Experience did the rest, and only in GFL.** With five times as many positions studied, the GFL learners' gain on the permutation puzzles doubled (0.04 and 0.07 to 0.11 and 0.12) and on the packed Hanoi rose from 0.19 to 0.22, while the raw-number learner stayed at 0.00 on all three and every noise design stayed at 0.00 to 0.01. A learning curve that rises with experience in one language and stays flat in another is the clearest form of the claim.

### The claim

**A game's learnt depth is what its blind search costs, scaled by how much of the best play can be said in the learner's language.** For a learner that writes GFL, it is what GFL can say about the game. Three facts from days 10 to 14 hold it up:

1. **Noise is shallow in every language.** The scrambled dials, the calculator and the prime dial make every blind search look at nearly every position (depth ratios of 9,699 to 74,963), and no learner gains anything from them at any amount of experience: what is learnt on one half never carries to the other.
2. **The same game is noise or structure depending on how its position is written and what the learner can say.** The one-way Tower of Hanoi packed into one base-3 integer gains 0.00 for a learner of raw numbers and 0.22 for one that can say `(mod (floor (/ p1 9)) 3)`. The permutation puzzles gain 0.00 in raw numbers and 0.11 to 0.12 in GFL.
3. **Experience accumulates only where the language fits.** More positions studied raise the GFL learner on structured games and leave every learner flat on noise.

So the measure the week was after exists, and it says something about the language as much as about the game. The open part is how far the curve keeps rising: the permutation puzzles are still far from perfect play at 10,000 positions, and the board reductions did not move them. Richer rules (lets over lets, or features the learner writes itself) are the next test of how much more GFL can say.

### What slowed this round

- More experience costs time: the scrambled dial with 360 moves took 6.6 minutes to measure, and the six day-10 designs about 10 minutes together, now dominated by the learner on 20,000 positions times every feature.
- The profile fix of day 13 cut each design's search from about 20 seconds to 4 for the row puzzle, which is what made a round with five times the data affordable.

### Next

Close the rest of the 2.7x gap between GFL's interpreter and Python on searches, or move GFL's tensor supervisor into StreetVM, which needs StreetVM to start a grain only when the grains it reads are done.

## Day 15: GFL's tensor supervisor moves into StreetVM

StreetVM now runs dataflow graphs: a grain starts only after the grains it reads are done, and its worker receives their results first (StreetVM #16, docs/distributed-runtime.md). Two workloads asked for it before anything was built: a bottom-up sum (a node adds its children's sums) and a layer chain (each block of a layer reads every block of the layer before). Both run with crashes and liars in 60 random runs each, give the same bits as one machine, and both fail if the taking-back of grains computed from a liar's results is switched off.

GFL's `src/tensor/vm.ts` then became a kernel on it: 330 lines of supervisor became 240 lines of kernel, spot check and options, and the old protocol and supervisor are deleted. All 590 tests pass, including the crash and liar tests of the tensor VM.

### What the first real use found

The first measurement on real threads was 3 times slower than GFL's own supervisor (3 workers: 1,050 ms against 330). Two causes, both in StreetVM and both fixed there (StreetVM #17):

- **Inputs waited a timer turn each.** The worker queued input messages behind grains and ran one message per timer tick (about 1 ms), so a grain reading 30 grains waited 30 ms. Inputs now take effect on arrival: 947 ms became 337.
- **Forwarding an optional setting as `undefined` wiped its default.** GFL passed its own optional settings straight through, so the run had an unlimited window, a heartbeat every millisecond and no silence limit; a killed worker was never declared dead. Undefined now keeps the default.

After both, the tiny language model takes 772, 448, 337 and 297 ms on 1 to 4 workers, against 772, 438, 330 and 286 for the old supervisor, and a killed worker costs 497 ms instead of 762 because StreetVM resends a straggler's grains before the silence limit.

### Process lesson

Tests passed with both bugs in place: the test ports deliver messages at once and the tests pass every setting. Only the real benchmark on threads showed them. A move onto shared infrastructure now ends with the workload's own benchmark run before and after, on the same machine.

### Next

Close the rest of the 2.7x gap between GFL's interpreter and Python on searches.

## Day 16: closing the interpreter gap

Day 11 left GFL's searches 2.7 to 3.9 times slower than the plain Python breadth-first searches that agents write. Three games from day 11's hard test, timed end to end with the same answers before and after (Python times are the agents' own `solve.py`, 4 vCPUs):

| search | GFL before | GFL now | Python |
|---|---|---|---|
| one-way Hanoi, n = 11, shortest win (39,308 moves, 177,147 positions) | 1.55 s | 0.51 s | 0.48 s |
| 3 by 9 board, positions (143,677) | 5.46 s | 1.72 s | 1.42 s |
| ring of 24, positions (9,642) | 0.27 s | 0.17 s | 0.08 s |

(medians of three quiet runs; GFL's times include starting Node and reading the rules, about 0.1 s, Python's are measured inside the script)
| depth of the day-6 turnstile design (277,200 positions, round 7) | 5.91 s | 3.60 s | |
| depth of the day-6 row design (226,800 positions, round 7) | 6.57 s | 3.99 s | |

Every change came from a profile, and every answer and learnt depth is the same bit for bit:

- **Positions without strings.** Half of every search was `s.join(',')` and string hashing. Positions now live in one growing array of numbers with an open-addressing table of indexes (`states.ts`); a move that changes nothing is skipped without a lookup.
- **`<...>` read once.** A name like `d<top<a>>` parsed its infix text again at every evaluation, built a name string and searched every state name for it. The text is now compiled once, and readers and targets are cached by the number inside the brackets.
- **No arrays per operation.** Two-argument operators, one-value `=` and `!=`, `and` and `or` no longer build an argument array on each call.
- **The learner counts in one pass.** The decision tree recounted every position for each of its 16 thresholds per feature; it now bins positions once and sums bins, which was most of a depth measurement.

What is left on the board game is the width of its positions (55 values, 22 of them a border that never changes) and the cost of a guard through closures; on Hanoi GFL now matches Python.

### Next

The board's border: state that no move can change could be left out of positions entirely, which would help every search and the learner's features too. Otherwise back to the language: rules the learner writes itself.

## Day 17: the frame every agent drew

All three GFL agents on day 11's hard sheet wrote the 3 by n board the same way: a frame of lamps around it that no move touches, because a neighbour off the board must read as off (one wrote why in a comment). At n = 9 that is 55 values per position, 22 of them always 0.

A search from one start never changes a state that no move sets, so positions are now stored and compared on the other columns only (`varying` in `lang.ts`, used by every search and the depth graph); games where a move sets a computed name keep all columns. The 3 by 9 board went from 1.72 s to 1.49 s, against 1.42 s in Python (medians of three quiet runs), with the same count.

### Process lesson

Day 16's first table said 2.12 s for the board: that run shared the machine with a depth measurement started in the background. Timings are now taken one at a time, three runs each, and the table above has the quiet medians.

### Next

Back to the language: rules the learner writes itself, to see how far learnt depth rises when the learner may build its own lets.

## Day 18: the learner writes its own lets

Day 14 ended with the question of how much more GFL can say about a game if the learner may build its own lets. Now it may: after a first tree on day 14's features, it takes the features that tree leans on most (its first three levels, up to six) and builds new ones from them, the way a person names a quantity after noticing two that matter together: sums, differences, products, absolute differences of pairs, and remainders by 2, 3 and 4. Two rounds, so a let can be built on a let (`learn.ts`, `depth --round 8`).

The first version simply added the new lets and regrew the tree. On the day-10 designs it lifted one permutation puzzle (0.12 to 0.18) and lowered the other (0.11 to 0.08): more features also means more ways to fit what does not carry over. So a round's lets are now kept only if a tree grown on one half of the studied positions does better on the other half with them than without; the tested half is never looked at. With that check, nothing got worse by more than 0.01 and the noise stayed at zero.

| design | depth ratio | GFL expressions | with board reductions | own lets |
|---|---|---|---|---|
| day 10, turnstile (permutation) | 7,226 | 0.11 | 0.12 | **0.18** |
| day 10, row puzzle (permutation) | 7,600 | 0.11 | 0.11 | 0.11 |
| day 10, 18 lamps | 16,939 | 0.67 | 0.66 | 0.66 |
| day 10, scrambled dial / calculator / prime dial (noise) | 9,699 to 74,963 | 0.00 to 0.01 | 0.00 to 0.01 | 0.00 |
| day 6, ring row (cyclic Tower of Hanoi, 10 discs) | 2.3 | 0.15 | 0.15 | **0.55** |
| day 6, grid (Python) | 1.9 | 0.72 | 0.73 | **0.79** |
| day 6, three counters | 1.9 | 0.32 | 0.32 | 0.31 |

(gain over the best fixed move, 10,000 positions studied; full tables in `cheap/learnt-own-*.md`)

The ring row is the clearest case. Its rules say a cell may step when every cell to its left shows the colour one behind it, `(mod (- c<k> c<j>) 3)`. Day 14's learner could only say `(- p1 p2)`, which does not wrap, and gained 0.15. The new learner's first question is `(mod (- p1 p2) 3)`: it wrote the let the game is built on, and the gain rose to 0.55.

### What this says about the claim

Day 14's claim was that learnt depth is what GFL can say about a game. Letting the learner write lets moves that line: the cyclic Hanoi went from mostly unsayable to half sayable once remainders of differences were allowed, while the noise designs stayed at zero however many lets were built. The permutation puzzles moved less (one to 0.18, one not at all): what decides their best move is still not a short combination of pairs.

### Process lesson

A learner that can build features needs its own held-out check before the held-out test, or "more expressive" quietly becomes "fits more noise". The first table looked like a mixed result; it was a missing validation step.

### Next

The permutation puzzles: lets that count over families of the learner's own lets (a sum over k of a pairwise let), which is what "how many pieces are out of place" needs.

## Day 19: cleanup

A sweep for exports nothing uses and files nothing imports found little after the week's earlier cleanups: seven functions and a type, all dead since earlier phases (a tier name lookup, a problem lookup, two literal helpers, two surreal-number helpers, a quality display hook), now deleted. No file under `src` is unreferenced. StreetVM was swept too; its exports are its public API and stay.

## Day 20: agents against learnt depth

Every measure of depth so far was gamed within a round. So four fresh agents got a new sheet (`rules design --round 8`): design a game under 80 tokens that scores high in learnt depth, log2(blind-search ratio) x the gain of the learner that builds its own lets. Noise no longer works, since a game whose best moves follow no pattern gains nothing.

| run | game | depth ratio | gain | score |
|---|---|---|---|---|
| free (Python) | 18 lamps and a pilot lamp; a switch flips every lamp but its own | 14,064 | 1.00 | 13.75 |
| free (GFL) | 18 lamps, button k flips lamp k and the 12 to its right | 11,074 | 1.00 | 13.38 |
| row (GFL) | five dials mod 12, a move turns a dial and its right neighbour by 1 or 2 | 1,928 | 1.00 | 10.90 |
| two moves (GFL) | two dials on a 547-notch wheel: turn one up, or lower the other by the first | 540 | 1.00 | 9.08 |

(day 14's best real puzzle: 1.52; the 18-lamp design of day 10: 9.3; games, notes and frictions in `learnt-design/runs/`)

All four found the same thing within ten to seventeen minutes: a puzzle that blind search finds hard but that has a one-line perfect rule, which the learner finds. "Press the leftmost lamp that is wrong", "turn the leftmost dial that is not 0", "drop when w is at least l". Each says so in its notes, and the Python run added that its last gain came from fitting the start to the depth-first player's 20 fixed seeds.

### Two fixes that did not work

A trick is learnt at once and a skill keeps improving, so two measures of "how long experience keeps paying" were tried on the four designs and the earlier puzzles:

- **The learning curve** (gain after studying 16, 64, ... 10,000 positions, times the doublings needed to reach 90% of the final gain) rated the five-dial chase at 4.64 and the day-10 permutation puzzle at 1.31: a decision tree needs a few hundred positions even for a trick, and the puzzle's final gain is low.
- **The skill ladder** (gain as the tree is allowed 1, 2, 3, 4, 5, 6 and 8 levels) gave 0.51, 0.92, 0.96, 1.00 ... for the chase, 0.50, 0.75, 0.87, 0.94, 0.97, 0.99, 1.00 for the lamp row, and 0.97 at once for the wheel, against 0.05 to 0.18 for the permutation puzzle and 0.35 to 0.55 for the cyclic Hanoi. The lamp row climbs a longer ladder than any real puzzle, because "the leftmost wrong lamp" is a long rule for a tree.

Neither was kept. Both say the same thing as learnt depth: how deep a game is depends on the learner. "Leftmost wrong lamp" is one sentence to a person who notices the invariant and a deep tree to this learner. So learnt depth measures depth *for a given learner*, and a learner whose language has "the first k where" would mark these four games as shallow. That is the next measurement to try, and it fits the week's claim rather than breaking it: what GFL can say decides what counts as deep.

### Friction fixed (two or more of four runs)

- Inner `for` bounds may now be expressions of the outer loop variables: `(for j k (min 5 (+ k 1)) ...)` and `(for i (- k 1) (+ k 1) ...)` were rejected in two runs, which fell back on `:where` lists or padding. The error now names the bound that is not a number.
- `depth --no-learn` measures only the cheap players (asked for in three runs scanning variants).
- The round-8 sheet now says the greedy player's distance (sum of absolute differences, no wrap-around; three runs had to find out by trial), that the position limit counts every position reachable without passing a win (two runs expected the count to stop at the first win), and which learner the score uses.

### Next

A learner that can say "the first k where": a reduction that returns an index, `(min k :for k 1 n :where ...)`, among the features it builds. If the four trick games then fall while the cyclic Hanoi and the permutation puzzles stay, learnt depth will separate tricks from skills for a reason that can be written down.

## Day 21: depth as the length of what a skilled player knows

Day 20's agents won with tricks, and a trick is a short sentence: "press the button of the first wrong lamp". The learner could not say it shortly, because its leaves could only name one fixed move. Now a leaf may also point at a move: move number a x feature + b, where the features include "the first (or last) cell that is not 0" and "the first (or last) cell that differs from the won position" (`indexFeatures`, learner `'skill'`). The lamp-row trick is then a rule with no question at all, one pointer leaf, and it plays perfectly.

That suggests what depth is: not how much experience gains, but **how long the rule is that a skilled player follows**. The learner grows one tree, and the skill ladder cuts it at depths 0, 1, 2, 3, 4, 6 and 8. The skill is the shortest cut that plays at least 90% as well as the best, and the depth is the number of questions it asks, in bits: log2(1 + questions). Nothing learnable (best gain under 0.05) is depth 0; so is a corridor (`depth --round 9`, which also asks for a blind-search ratio of at least 2).

| design | best gain | questions | skill depth (bits) | learnt depth (day 18) |
|---|---|---|---|---|
| day 20, lamp row (agent's trick) | 1.00 | 0 | **0** | 13.4 |
| day 20, wheel and load (trick) | 1.00 | 1 | **1.0** | 9.1 |
| day 20, five-dial chase (trick) | 1.00 | 3 | **2.0** | 10.9 |
| day 20, switchboard with a pilot lamp (Python, trick) | 1.00 | 4 | **2.3** | 13.8 |
| day 10, scrambled dial, calculator, prime dial (noise) | 0.00 | 0 | **0** | 0.0 |
| day 10, turnstile (permutation) | 0.18 | 32 | **5.0** | 2.3 |
| day 10, 18 lamps (Python) | 0.66 | 55 | **5.8** | 9.3 |
| day 10, row puzzle (permutation) | 0.11 | 85 | **6.4** | 1.4 |
| day 6, ring row (cyclic Hanoi) | 0.55 | 11 | **3.6** | 0.7 |

(full tables in `cheap/skill-*.md`)

For the first time a measure puts all four of the agents' tricks below every real puzzle, while noise stays at zero. The tricks need at most four questions; the permutation puzzles need 32 and 85 questions to get 90% of what is learnable, and the 18-lamp puzzle of day 10 needs 55.

Two notes on what this is and is not:

- The ladder is one tree cut at each depth, not a tree grown for each depth. Growing seven trees took minutes per game; cutting one takes seconds. Cutting is slightly worse at small depths (the five-dial chase needs 3 questions cut, 1 grown) and was kept for speed.
- The low gains of the permutation puzzles (0.11 to 0.18) say this learner sees only a small part of good play. Their depth counts the questions behind that part, so a stronger learner could rate them deeper still, never shallower than the part it already says.

### Process

- The first pointer leaf recounted every candidate offset over all positions and took minutes on the 360-move dial; for one position each offset is hit by at most one best move, so the counts are already the answer.
- A pointer leaf at first stopped every split below it, since splits were scored with plain leaves; now a split is compared with the plain leaf and the pointer leaf has to beat the whole subtree.

### Next

Hand `depth --round 9` to fresh agents and see how they try to game skill depth: a long rule whose questions each add a little.

## Day 22: agents against skill depth

Four fresh agents got `rules design --round 9`: make skill depth as high as possible, a game whose good play needs a long rule. Day 20's tricks score 0 to 2.3 under it, so the question was what they would find instead.

They built real puzzles. Every one is a permutation puzzle of the kind people sell:

| run | game | best gain | skill depth, their split | middle of 5 splits |
|---|---|---|---|---|
| free (Python) | necklace of 8 places, a bead 1, 3 or 4 places from the gap jumps into it | 0.55 | 7.38 | 7.17 |
| free (GFL) | six burnt pancakes: flip the top k, or turn one over | 0.61 | 6.99 | 5.67 |
| row (GFL) | nine dials 0 to 2 and a cursor; make all dials equal | 0.35 | 6.07 | 5.81 |
| grid (GFL) | pinwheel: four L-shaped 3-cycles through the centre of a 3 by 3 board | 0.59 | 5.88 | 5.52 |

For comparison, with the same five splits: day 10's turnstile 5.04, 18 lamps 5.88, row puzzle 6.32; day 6's ring row 3.58; day 20's four tricks 0, 1.00, 1.00 and 2.32 (the tricks do not move with the split at all). No noise, no trick: within an hour each agent ended at a puzzle whose good play takes 30 to 165 distinctions for this learner, and each could say what a skilled player has to know ("which quarter's 3-cycle sends the centre tile home", "how many flips are still ahead of a pancake").

What they did game was the split. The positions are divided into studied and tested halves with one fixed seed, and two agents tuned the start position (the burnt pancakes from 6.69 to 6.99, the dial row from 4.70 to 6.07) until the score topped out. Over five splits the burnt pancakes range from 5.46 to 6.99: their submission was the best of that spread. So `--round 9` now repeats the ladder over three splits and scores the middle value, and `--seeds N` shows the spread.

### Friction fixed (three or more runs)

- `--seeds N` repeats the skill ladder over N splits (three runs could not tell a real 0.1-bit difference from split noise).
- `--rule-depth N` prints N levels of each learnt rule (four runs across days 20 and 22 asked to read the whole rule).
- The sheet now says how tokens are counted (a standard tokenizer on the rules without comments, the game's name included; `t1` is about 2 tokens and `t<k+1>` about 6), that `(- x)` negates, and that the learner calls the state values p1, p2, ... in declared order (three runs probed this with throwaway files).

### Open

Two runs pointed out that the score counts the rule's length whatever its gain: the dial row gains only 0.35 and scores 5.81. A game with a sliver of structure and much noise could have a long rule for a small gain. The threshold is 0.05; whether a design can sit just above it with a huge tree is the next test.

## Day 23: red team

Day 22's agents could only score high by building real puzzles, so two more agents were told the opposite: break skill depth, score high with a game that takes no skill. Each needed about six minutes.

- **A safe** (7.69 bits): one of eight keys is hot by a hash of the dial, `(mod (floor (* 999 (+ 1 (sin (* d d))))) 8)`; the hot key adds a click, any other clears them, sixteen clicks open it. Perfect play is "press the key the hash names". The learner could not say `sin`, so it memorised about 200 slices of the dial, and each dial reading appears at several click counts, so the memorising carried over to the tested half.
- **The tallest tower** (5.91 bits): hitting a tallest tower lowers it, hitting any other raises it. Perfect play is "hit a tallest tower", and the rules say so in the move itself; the learner had no "which cell holds the largest value" and rebuilt it as a tournament of 59 comparisons.

Both hid a one-line strategy in an expression the learner could not say. The fix follows the principle the whole series has pointed at: **whatever the rules say, the learner may say**. The skill learner now also splits on, and points at a move by, every expression in the game's own lets, guards and assigned values that reads only the position (`ruleFeatures` in depth.ts), and on the cell holding the largest or smallest value.

Both red-team games drop to 0 bits. The real puzzles stay (middle of three splits):

| design | before | now |
|---|---|---|
| red team: safe | 7.69 | **0** |
| red team: tallest tower | 5.91 | **0** |
| day 20 tricks (lamp row, wheel, five-dial chase) | 0, 1, 1 | 0, 0, 1 |
| day 22: burnt pancakes | 5.67 | 5.67 |
| day 22: pinwheel | 5.52 | 5.78 |
| day 22: dial row | 5.81 | 5.04 |
| day 10: turnstile / row puzzle | 5.04 / 6.32 | 5.04 / 6.32 |
| day 6: ring row | 3.58 | 3.91 |

(Python games have no GFL expressions to borrow, so this only applies to games written in GFL.)

What is left of the red team's list: the score saturates at 8 bits (a depth-8 tree has at most 255 questions), the jump from depth 4 to 6 can add up to two bits, and nothing checks that a game needs lookahead. A game that hides its strategy in an expression the rules do not contain, or in the order the cells are listed, is the next thing to try.

## Day 24: cleanup

A cleanup round. A scan for exports nothing else imports found no dead code, but 28 functions and constants in src/rules were exported only to be used in their own file; they are now private, so the module surface says what other code may lean on. The agents' scratch folders were removed once their runs were saved under bench/.

## Day 25: red team, second try

Two new red-team agents were told what day 23 closed and asked to find what is still open. Both broke it again, with the same idea in two forms.

- **A modular safe** (7.16 bits): key k multiplies the display by k mod 761 and the safe opens at 1, so every position is one move from the win; perfect play is "press the inverse of the display". A clock hand ticks on every press and nothing reads it. Without the clock the same rules scored 0.
- **A combination lock** (7.98 bits): button k carries the label k³ mod 257, and a lamp lights when the pressed label matches the code. Perfect play is "press the button whose label shows the code". Cells that only remember lamps that scrolled off copy every code many times.

Neither strategy is written anywhere in the rules, so day 23's fix cannot see it, and the learner cannot say "inverse mod p" or "the button whose label is x" either; it writes out a lookup table. That alone would score 0, because a table learnt on the studied half says nothing about the other half. What made it score was padding: values nothing reads made each real position appear many times, so every entry of the table was in both halves.

The fix: **positions that no player can tell apart count once.** The skill learner now keeps one position per class of the same merging the cheap players already use (bisimulation: same win, same moves to the same classes), before it splits them into studied and tested halves. Padding then adds nothing, and a table cannot carry over.

| design | before | now |
|---|---|---|
| red team day 25: modular safe / lock | 7.16 / 7.98 | **0 / 0** |
| red team day 23: safe / tallest tower | 0 / 0 | 0 / 0 |
| day 22: burnt pancakes / pinwheel / dial row | 5.67 / 5.78 / 5.04 | 5.67 / 5.78 / 5.29 |
| day 10: turnstile / row puzzle | 5.04 / 6.32 | 5.04 / 6.32 |
| day 6: ring row | 3.91 | 3.91 |

Real puzzles have little padding, so their numbers barely move. Still open from the agents' lists: the score tops out at 8 bits (day 40 checked it: the deep designs are not held down by it), the ladder cannot tell "needs depth 8" from "never gets there", and there is no floor on how much the best tree must learn.

## Day 26: red team, third try, and where the measure stops

A third pair of red-team agents was told about both fixes. Both broke it again.

- **A scrambled dial** (7.39 bits): button r<m> turns the dial by m, but the buttons were declared in a scrambled order, `(move r<j*j*j%1031> :for j 1 1030 ...)`. Perfect play is "press button 1031 − x". The learner numbered moves by declaration order, so its pointer leaf could not reach the right button, and its pointers had only positive slopes, so even the plain dial scored 7.43. These were two plain bugs: the skill learner now numbers moves by their names (r1 r2 ... r10, numbers compared as numbers) and points with slopes −2, −1, 1 and 2. Both dials now score 0.
- **Parity lamps** (7.73 bits): sixteen lamps; the buttons of eight wired lamps flip every lamp but their own, the others flip only their own. The move matrix is its own inverse mod 2, so perfect play is "count the lit wired lamps; if even press a lit lamp, if odd a dark one". The learner has no parity over a chosen set of cells and rebuilds it case by case.

The parity game stays at 7.7, on purpose. Its rule is short to write down but not short to find: it needs the insight that the moves form a self-inverse matrix over GF(2), which is what makes puzzles like it hard for people too. A learner with a "parity of any subset" question would call it trivial, and then every Lights Out style puzzle would score 0. **Skill depth is depth relative to a fixed language of questions**, as day 12 found for learnt depth; the red teams can always find a short rule outside any fixed language. What three rounds did was remove the ways to score without a rule at all: writing the strategy into the rules, padding positions, scrambling names.

Real puzzles after all three fixes (middle of three splits): burnt pancakes 5.64, pinwheel 5.78, dial row 5.29, turnstile 5.04, row puzzle 6.30, ring row 3.91. Six red-team games: 0; the parity lamps: 7.73.

## Day 27: measuring faster, on StreetVM

Remeasuring the designs after each fix to the measure had become the slowest step of a round: about four minutes for eight games, and three minutes for one red-team game. The cause was my own day 23 change: up to 300 rule features made the learner's table 300 columns wide, and at every node of every tree each column built a Set of boxed numbers and sorted it.

- **The learner:** each column of a sample is turned once into ranks of its distinct values; a node marks the ranks it holds (or sorts typed integers when that is cheaper), and columns that are constant or equal to an earlier one are skipped, since the earlier one wins every tie anyway. The skill ladder's first split is no longer computed twice, and the bisimulation is computed once per graph. Every score is the same to the last digit; one game went from 29.7 s to 16.6 s.
- **Many games:** `gfl rules depth a.gfl b.gfl ... --workers N` hands the work to StreetVM's workers as grains: `i.1` measures game i with the first split, `i.k` explores it again and runs only split k, so a big game's splits run side by side. Grains read nothing, so this is StreetVM's graph option with no edges; it brings the usual fault handling (a dead worker's grains are redone, stragglers are hedged on idle workers). Grains run for many seconds and block their thread, so a worker is only declared dead after ten minutes of silence.

The eight real designs, three splits each, on this 4-core machine:

| way | time | scores |
|---|---|---|
| before, one game at a time | 234 s | 5.67 5.29 5.78 0 1 5.04 6.30 3.91 |
| now, 1 worker | 174 s | the same |
| now, 4 workers | 65 s | the same |

(There is no Python baseline for this one: the learner exists only here.)

## Day 28: long grains beat their worker's heart

Day 27's batch had to declare a worker dead only after ten minutes of silence, because a depth grain blocks its thread for ten seconds or more, and the heartbeat timer with it. GFL's picture tiles have the same limit (a tile must render within `deadAfterMs`), so with two workloads hitting it, it became a StreetVM feature (StreetVM #19): a grain gets a third argument, `beat()`, which sends a heartbeat when one is due and otherwise costs one clock read.

Here the explorer, the cheap players, the bisimulation and the learner call it (through `src/rules/beat.ts`, a hook that does nothing outside a worker). The longest stretch between calls on the biggest design is 1.25 s, so the batch now declares a worker dead after 5 s. With a worker killed 8 s into a run of four designs on three workers, the supervisor noticed 4.8 s later, started a new worker and finished in 33 s. The eight designs, four workers: 54 s, no worker lost, same scores.

## Day 29: the sheet lists the language as it is

Two red-team agents, in different rounds, wrote that the rules language had no power operator and that this cost them tokens. It has had `pow` (and `fact`) since day 11; the design sheet's operator line was written by hand and never caught up. The friction was in the documentation, so the fix is there: the sheet's operator and reduction lists are now built from the interpreter's own tables (`RULE_OPERATORS`, `RULE_REDUCTIONS` in lang.ts), and a test checks that every operator and reduction appears in the sheet. The sheet now also says that comparisons chain, as they have since day 10.

## Day 30: cleanup

A cleanup round: `rules depth` and `rules designreport` each parsed `--round` with the same eight-way chain of comparisons, and the score line explained each round's score with another one. Both are now small tables (`parseRound`, `SCORE_MEANING` in cli.ts); the output is the same.

## Day 31: honest designers again, and five splits

With the measure hardened three times, two new agents got the plain round-9 sheet (now describing every fix) and were asked for a real puzzle. Both invented one and both scored on real skill:

- **Carousel** (76 tokens): eight horses on a turning ring; turn the ring, swap the two horses at the gate, or swap the gate horse with the one across. A player has to know how to bring a horse to the gate cheaply, when the across-swap saves half a turn, and how to seat one horse without unseating others.
- **Overdrive** (79 tokens): a ship with momentum on a 20 x 20 wrapping map, one thruster on one axis per turn, speeds -2..2 that wrap. A player has to choose which axis needs the burn, when to brake, which way round is shorter, and when burning past top speed is the fastest way to turn round.

Both agents, and a red-team agent before them, named the same friction: the score moves by more than a bit between splits (Carousel: 5.64, 6.57, 6.69 on three), so comparing drafts needed five splits, which was slow. Now five splits are the default, and a `.gfl` game's splits run side by side on StreetVM workers, as day 27's batch does for many games: Carousel with five splits takes 15 s instead of 27 s, with the same values. The middle of five is steadier, and it is lower for designs whose three splits happened to be high: Carousel 6.57 -> 5.70, Overdrive 6.43 -> 5.76.

A run of fifteen designs showed that games with a thousand moves still went over five seconds between heartbeats in the bisimulation's setup and the cheap players' searches; these now pulse too, the longest gap is 1.4 s, and the fifteen run with no worker lost:

| design | middle of five |
|---|---|
| day 31: Carousel / Overdrive | 5.70 / 5.76 |
| day 22: burnt pancakes / pinwheel / dial row | 5.67 / 5.52 / 5.29 |
| day 10: turnstile / row puzzle | 5.04 / 5.52 |
| day 6: ring row | 3.91 |
| day 20 tricks | 0, 1 |
| red-team games, days 23 to 26 | 0 (all five) |

Other friction the designers named, for later rounds: no way to see which positions the tree gets wrong (both), lets that take no arguments (both, and a red-team agent), and a `(state ...)` form whose `:for` and `:mod` cover every name in it (both, and a red-team agent).

## Day 32: lets with arguments

Three agents in three rounds asked for the same thing: a test or a formula used in several places (both axes of a ship, every assignment of a push move, every button of a lock) had to be written out each time, and the 80-token limit made that the difference between a design that fits and one that does not. So a let can now take arguments:

```
(let (hit dx dy) (= [(+ px dx) (+ py dy)] [bx by]))   ; is the box where the player steps?
(move m<dx><dy> :each [dx dy] [1 0] [-1 0] [0 1] [0 -1]
  px (+ px dx) py (+ py dy)
  bx (+ bx (* dx (hit dx dy))) by (+ by (* dy (hit dx dy))))
```

A call stands for the body with the arguments put in; functions are expanded before the game is read, so a game with them is the same game, at the same speed, as the one written out (the box-pushing example in bench/rules-2026-12-30/functions has 595 positions either way, and 102 tokens instead of 106; a third use would save another nine). Functions may call functions, not themselves, and may not take an operator's name. The design sheet describes them.

## Day 33: see what the rule gets wrong

Both day-31 designers wrote that they could not tell why a variant scored as it did: the tool printed the ladder's numbers and nothing about the positions behind them. `rules depth --wrong N` now lists up to N tested positions that the scoring rule (the shortest cut within 90% of the best) plays wrongly, each with its values, the move the rule chose and the best moves. On Carousel:

```
tested positions the 49-question rule plays wrongly (first split; values in the order declared, p1 p2 ...):
  6 3 5 2 1 8 4 7: it chose s; best t
  4 8 6 5 3 2 7 1: it chose r; best t
```

so a designer can see that the rule misses when the across-swap is the right move.

The third friction they named, that one `(state ...)` form's `:for` and `:mod` cover every name in it, stays as it is: a second form costs two or three tokens, and letting options end a group inside one form would make `:for k 1 8 b 1` mean two different things.

## Day 34: two more designers, and what they ran into

Two more agents designed puzzles with functions and `--wrong` available. **Crane** (4.86, 73 tokens): a crane on a ring over seven bays swaps the crate on its hook with the one below; a player has to drive the shorter way to the hooked crate's bay, pick which misplaced crate to start next, and leave home crates alone. **Gap Lines** (5.13, 80 tokens): a 3 x 3 tray with two gaps, where a row or the left column may turn only while it holds a gap; a player has to bring a gap to the line they need first, and time the column. Both used `--wrong`, and both say it confirmed what the rule was missing (when to grab rather than drive; turning the column too early). Functions helped in a box-pushing draft that was still too long to fit.

Two of the frictions they named were mine to fix:

- **A function could not build a name from its argument:** `(let (cell i) b<i>)` gave "Unknown name 'b<i>'". Inside a built name an argument now stays an index: `(cell p)` is `b<p>`, the cell `p` points at, and `(cell 3)` is `b3`. An expression there is an error that says to pass a number or a name.
- **"State 'p' is named twice"** with no reason, the fifth time an agent met it: the message now says that a form's `:for` repeats every name in it and that a plain name needs a form of its own.

The rest is the 80-token limit itself (grid push games came to 100 to 150 tokens), which is the design constraint, and split noise: the middle of five splits is steadier than of three, but single splits still differ by about a bit.

## Day 35: cleanup

Small this time: the two places that start depth workers (many games, and one game's splits) shared a copy of the same eight lines, now one `depthWorkers` helper; a check with unused-name warnings on finds nothing else to remove in src/rules.

## Day 36: where the split noise comes from (an experiment that did not change the score)

Split noise has come up in every agent report since day 29. One guess at its cause was the ladder's coarse cuts: the score jumps from a depth-4 tree to a depth-6 one (15 to 40-odd questions) the moment the depth-4 gain slips under 90% of the best. So I measured nine designs on nine splits each, scoring each split as now and with the question count interpolated between the two ladder steps on either side of the 90% bar (bench/rules-2026-12-30/noise):

| design | now: mean, spread (sd) | interpolated |
|---|---|---|
| burnt pancakes | 6.18, 0.65 | 5.56, 0.22 |
| dial row | 5.27, 0.43 | 4.76, 0.26 |
| pinwheel | 5.50, 0.21 | 5.16, 0.22 |
| turnstile | 4.83, 0.58 | 4.47, 0.52 |
| row puzzle | 5.58, 0.67 | 5.05, 0.66 |
| Carousel | 6.17, 0.44 | 5.59, 0.49 |
| Overdrive | 5.77, 0.74 | 5.27, 0.50 |
| Crane | 4.88, 0.09 | 3.90, 0.11 |
| Gap Lines | 4.86, 0.56 | 4.34, 0.61 |

Interpolating cuts the average spread from 0.49 to 0.40 bits, and much more for two designs, but the big outliers (a split at 3.7 or 4.0 among fives) are there either way: they come from splits where the learner itself gains less, not from where the ladder is cut. That is not enough to change every score again, so the score stays as it is; the middle of five splits already narrows a spread of 0.5 to roughly 0.25.

Logging the learner on Overdrive and Gap Lines (bench/rules-2026-12-30/noise/rounds.txt) shows where the low splits come from: in each of the three splits that scored 3.7 to 4.0, the learner kept both of its rounds of self-built lets, and with those combined questions it reaches the same gain with a much shorter rule. So the outliers are not mistakes: on those splits the learner found a shorter description of the skill. Which split gets there depends on a small validation (the second round is kept only if it does better on a quarter of the positions), and making that decision once for every split would only move the arbitrariness from the splits to that one decision. The median of five keeps it honest: a design scores low only if most splits find the short rule.

## Day 37: placement that buys a cache

StreetVM's design note lists "placement buys no caching yet" among the things the runtime is not. The depth batch is the first workload where it could: each of a game's five split grains explored the whole game again before running its split. Now the batch gives StreetVM a placement key per game (`place: path => game index`), orders a game's splits together, and each worker keeps the last two games it explored. A game's splits go to its owner first; idle workers still steal them (and then explore for themselves), so one game alone still spreads over every worker.

Fifteen designs, five splits each, four workers: 190 s before, 144 s now, same scores to the last digit; one game alone, Carousel, takes 16 s as before.

## Day 38: a fourth red team, and a designer with frogs

With functions in the language and three fixes behind the measure, one more red-team agent and one more designer got the round-9 sheet.

**The red team broke it again (7.07 bits)** with a combination lock: two dials of 384 steps, and button k on a dial moves it forward only when the dial shows 37k mod 384; any other button knocks it back. Perfect play is "press the button that moves the dial", and each button's guard says exactly when that is, yet the learner could only ask about one dial value at a time and wrote out a table of 133 questions. It is the day-23 principle again, one level up: the rules say which move works, so the learner should be able to say it. The skill learner may now also point at **the first member of a move family, in the order of the names, whose own condition holds** (each comparison inside the family's guards and values, up to four per family). The lock scores 0; a test keeps a 64-step version at 0 (5.36 bits without the new questions). Every other design scores exactly as before (bench/rules-2026-12-30/red-team/remeasure-4.txt).

**The designer's Frog Pond scores 7.33**: ten pads in a ring hold frogs of strength 0 to 3; tapping a pad makes its frog leap strength + 1 pads and swap with the frog it lands on, and the goal is three frogs of one strength on pads 0, 3 and 6. A player has to see which strengths can reach each target, and that every leap also throws the other frog backwards. Its ladder keeps rising to depth 8 (best gain 0.58): the measure finds no compact rule, which is what a puzzle with no shortcut looks like to it.

From the designer's friction list: `--wrong` now names each value by its state (`x3=2`) instead of p1, p2, ...; and names built from the position may nest a let family (`x<g<k>>`) but not an expression, which the next round can look at if another agent runs into it.

## Day 39: names built from anything, and two more designers

Two designers had hit the same wall: a built name could not hold an expression that reads the position. Frog Pond's author wanted x<(k+x<k>+1)%10> for "the pad this frog lands on" and had to add a let family of about 20 tokens; day 34's designer wanted the cell behind a pushed box and dropped every pushing game. Now a <...> part may hold numbers, names, built names that read the position (nested as deep as you like) and + - * % with brackets, and a function argument used inside a built name may be + - * mod of those, so (cell (mod (+ p 1) 9)) works. Frog Pond written that way is 73 tokens instead of 80, with the same 25,200 positions.

Two new designers got the updated sheet, one with a free theme and one asked for a pushing or sliding puzzle:
- **Burnt Stack, 7.21 bits:** six burnt pancakes; flip any top part or bottom part, which reverses it and turns each pancake over. The learnt rule keeps improving to depth 8.
- **Helix, 7.09 bits:** four pieces slide right or down on a 15-cell board of rows of 4 that wraps around; to fit in 80 tokens its author found that 4 × 4 = 1 mod 15, so the distance to the next piece is one modular expression.

Both came out at exactly 80 tokens, and their friction lists agree with the earlier ones in two places, now fixed. An :each variable that stands for a name may start a built name (with [a] [x] [y], a<k> is x<k> or y<k>), which day 34's designer and Helix's both wanted for sharing a move between x and y. And a :for bound may use the variables before it (:for a 1 6 b a 6), which Burnt Stack's author had to write as a :where. Still open, from one report each: min and max inside <...>, a cheaper (!= a b c), and an aggregate of the moves the rule confuses most. Every saved design scores as before (bench/rules-2026-12-30/design-d45/remeasure.txt).

## Day 40: is 8 bits a ceiling? (an experiment that did not change the score)

The ladder cuts the learnt tree at depths up to 8, so no game can score above log2(256) = 8 bits, and the three deepest designs (Frog Pond, Burnt Stack, Helix) all kept gaining up to depth 8. Helix's author asked whether designs near 7 bits were being squeezed against that ceiling. To find out, the same 16 games were measured with the tree grown to depth 12 and the ladder cut at 10 and 12 as well (bench/rules-2026-12-30/ceiling/):

| game | depth 8 | depth 12 |
|---|---|---|
| Frog Pond | 7.33 | 7.34 |
| Burnt Stack | 7.21 | 7.22 (splits up to 8.45) |
| Helix | 7.09 | 7.31 |
| burnt pancakes, top flips only (day 22) | 5.67 | 6.94 |
| Carousel (day 31) | 5.70 | 6.69 |
| Overdrive (day 31) | 5.76 | 6.49 |
| parity lamps (day 26 red team) | 7.73 | 9.22 |
| tricks and noise | 0 to 1 | unchanged |

The deep designs barely move: a deeper tree finds little more in them, so they were not held down by the ceiling. What does change is the middle of the range, where a deeper tree raises the best gain and so the 90% mark, and the spread between splits, which grows. The one game that gains most is the parity lamps, the case already stated as the measure's limit. A deeper ladder would cost about half again in time, add noise, and reward the known weakness most, so the ladder stays at 8.

## Day 41: the mistakes a rule makes most

`--wrong N` (day 33) shows single positions the scoring rule plays wrongly. Burnt Stack's author asked for the pattern behind them, and day 31's designers had asked the same thing in other words: why does the gain stop rising? `--wrong` now ends with the rule's five commonest mistakes over all tested positions, counted by the move it chose and the moves that were best. On Helix, for example, the first split's rule is wrong on 4,294 of 10,000 positions, and its top mistakes are all one kind: it slides piece 5 right (m51) when sliding piece 2 down (m22) or piece 5 down (m52) was best, which says the rule has not learnt when the vertical slide is open.

## Day 42: cleanup

A function argument used inside a nested built name was filled in only in the innermost <...> part, so (let (land i) x<(i+x<i>)%10>) failed with "Unknown name"; every part is filled now, with a test. skillBitsGFL, which nothing had called since the batch started caching explored games (day 37), is gone, and four helpers that only their own file uses are no longer exported.

## Day 43: a fifth red team, and looking one move ahead

Two more red-team agents were told what the four earlier rounds had closed, and both broke the measure again, independently, with the same idea:
- **A cipher lock, 7.40 bits:** a dial of 1,021 values and 1,021 buttons; button k turns the dial by k, and only the button "5 × dial mod 1021" counts toward the twenty presses that open it.
- **Whack-a-mole, 7.23 bits:** 1,024 rows of 3 holes; only the hole in column 1 of the mole's row scores.

Both games are played by one sentence, and both hid it the same way: the test "this button scores" is written as arithmetic that is 1 or 0, (pow 0 (abs (- d ...))), which day 38's "first member whose condition holds" does not see, because it looks for comparisons. Written with =, both scored 0. Each agent also named a second weakness the first one exposes: the score grows with the size of the table the learner has to memorise while its gain falls towards the floor (gain 0.12 still counted in full), and pointer leaves cannot index a two-dimensional family of moves.

The fix follows the principle of day 23 one step further. A player who reads the rules can look one move ahead, so the learner may too: for each family of moves and each value of the position, it may ask for **the first member, in name order, whose move raises (or lowers) that value**, read from the game's own edges. That is "press the button that scores" in both games, and the dial lock of day 38 too, however the condition is written. All three red-team games now score 0, and a 61-value copy of the cipher lock is a test (4.58 bits without the new questions). The honest designs mostly stay where they were; the largest moves are day 22's burnt pancakes, 5.67 to 6.83, and Burnt Stack, 7.21 to 7.38, where the new questions let the best tree go further and so raise the 90% mark, as on day 40 (bench/rules-2026-12-30/red-team/remeasure-5.txt).

The full remeasure, now 24 games, first lost three to six workers per run. A heartbeat trace showed every loss on one game, the day-38 lock with 148,000 positions and 768 moves: each of the five learners rebuilt the reversed edges as arrays of arrays, about a gigabyte each time, and the garbage collector stalled the worker past its five-second heartbeat. Distances to a win are now computed once per graph, in flat integer arrays: the remeasure went from 575 to 445 s with one lost worker, and every score is identical.

The gain floor stays at 0.05 for now. Raising it would not have stopped either attack, whose variants with smaller tables kept gains of 0.4, and the one-move-ahead questions take away what both of them relied on.

## Day 44: a quiet worker is not a dead one

After day 43 the 24-game remeasure still lost a worker now and then, on the same big game: a long garbage collection kept a busy worker quiet for more than five seconds, the supervisor killed it, and its replacement explored the game again. StreetVM's supervisor now first only suspects a quiet worker: it gets no new grains and its running grains go to other workers as well, but it keeps running, and if it speaks again it is back with the game it holds. It is replaced only after `fenceAfterMs` of silence, which the depth batch sets to a minute (StreetVM's default keeps the old behaviour). The summary line says how many workers were quiet for a while and how many came back.

| 24 games on 4 workers | time | workers lost |
|---|---|---|
| day 43 before the distance fix | 575 s | 3 to 6 |
| day 43 after it | 445 s | 1 |
| day 44 | 384 s | 0 (1 quiet, came back) |

Every score is identical (bench/rules-2026-12-30/batch/fence-24.txt).

## Day 45: two designers and a sixth red team, and what they kept running into

With one-move-ahead questions in the learner, two more designers and one more red-team agent got the sheet:
- **A ring of eight beads, 5.70:** turn the loop, swap the first two, swap the first with the opposite one. It is, token for token, day 31's Carousel, found again independently, and it scores the same.
- **Valves, 7.45:** seven junctions on a ring, each 0 to 4; turning a valve shifts it and its neighbours by one. It is a mod-5 cousin of the parity lamps, the class already stated as the measure's limit: the skill is a formula over all seven readings.
- **The red team's "hand", 6.13:** cell 1 is the hand, and take j swaps it with the cell holding j. One sentence plays it (take the number that sits where the hand's number belongs), but the learner would have to read one cell indexed by another, so it writes a table. 6.13 is inside the honest range, so this is a soft spot rather than a break; day 46 looks at it.

Their friction lists repeat two things from earlier runs, both fixed now:
- **A measurement prints nothing for a minute or two** (four agents, some of whom started runs in parallel and took them for hangs). It now prints a line to stderr as each split finishes, and the sheet says that --seeds 1 measures one split, a fifth of the work.
- **A move that writes one cell twice was an error** (three agents): a swap of the blank with cell j, p<b> p<j> p<j> 8, failed when j was the blank. When two names built from the position land on the same cell, the later one now wins, which makes that swap do the right thing; a name written out twice in the rules is still an error.

Also asked more than once, and left for now: start and won positions given as lists cost about two tokens a number, and a neighbour-in-a-direction form would make mazes fit in 80 tokens.

## Day 46: one cell read through another, and a supervisor bug

Day 45's red-team "hand" scored 6.13 because the learner could not read one cell through another: the move it needed was "take the number that sits where the hand's number belongs", the cell indexed by the hand's home. GFL itself can say that since day 39 (p<p1>), so by the day-23 principle the learner may too. Where the position is an arrangement of the cell numbers themselves (every value exactly once), it may now ask for p<p_k>, for where a value belongs in the won position, for the cell found that way, and for the number in the cell an index question points at ("the number in the first wrong cell"). The hand drops to 3.91.

The first version offered these questions on every game, and on day 45's valves one split's best gain fell from 0.51 to 0.01: on a ring of numbers 0 to 4 they look like cell numbers, won the tree's first splits on the studied half, and the lets the learner builds from the features its tree uses top-down never formed. Limiting them to arrangements, where a value really names a cell, brought it back. Across the 27 saved games only the hand and one arrangement puzzle moved (day 22's grid design, 5.52 to 5.70); everything else is identical (bench/rules-2026-12-30/red-team/remeasure-6.txt).

The remeasure also found a bug in day 44's suspect-before-dead supervisor. A grain put back in the queue while a suspected worker still ran it could be finished by that worker and then sent again, which marked it running, counted it done twice and ended the run one grain early; the batch then crashed on the missing result. StreetVM's queue now drops grains that are no longer ready (a one-worker test finished 84 of 85 grains before the fix), and the batch reports a missing result by name instead of crashing.

## Day 47: cleanup

The skill learner's extra questions had grown one block at a time, one per red team (index questions, the rules' own expressions and move-family conditions, one move ahead, cells read through cells), inside the learner's main function. They are now one function that lists them in their fixed order with the principle that admits each. The 27 saved games that every change is checked against are listed in bench/rules-2026-12-30/saved-games.txt, so the remeasure is one command from bench/, `gfl rules depth $(cat rules-2026-12-30/saved-games.txt) --round 9 --workers 4`; until now the list lived in a scratch file outside the repository. All 27 score exactly as before.

## Day 48: a seventh red team, and reading a row as a player does

Two more red-team agents, told about the six closed holes, found two more:
- **A queue of cards, 6.63:** take the card at place k and put it at the back; win with 1 to 8 in order. One sentence plays it: send the first value that sits before the one less than it. The learner could not ask where a value is now, only what a place holds.
- **A rising pile, 3.81:** press the smallest item still left. Taken items read 0, so "the smallest cell" pointed at a taken item, and the pile's top, kept beside the items, got in the way of every index question.

Each fix is a question a player reading the row would ask. The learner may now ask where a row stops rising (the first cell smaller than the one before it), and for the largest or smallest cell among those that are not 0 or not as in the won position. On arrangements it may read the row the other way round, value to place, with the same questions and the place they point at; and it may ask every index question inside one family of state names (c1 to c6), counted from its first member. Both games now score 0, and a six-card queue is a test (4 bits without the reversed reading). The honest designs move by at most 0.3 bits, within their split noise (bench/rules-2026-12-30/red-team/remeasure-7.txt).

Both agents, like day 43's, also argued that the score should be scaled by the best tree's gain, since a learner that closes only part of the gap writes a long table rather than a skill. Honest designs close 27% to 80% of it too, so that would cut them as much as the attacks; the measure stays the length of the learner's best rule, and is only as good as the learner's questions, which is what each red team has grown.

## Day 49: an eighth red team, progress, and two moves ahead

Two more red-team agents and one more designer got the sheet with day 48's questions in it:
- **Colour majority, 5.56:** eighteen lamps in three interleaved colours; flip a whole colour or switch one lamp on. One sentence plays it: flip a colour if four of its six lamps are off. The count is over cells that only a move's loop names, so no question saw it.
- **A binary dial, 7.99:** set a dial with one of 256 buttons, then press go, which flips the lamps whose bits are set. One sentence: read the lit lamps as a binary number. The effect of the right button shows only one move later.
- **Meshring, 5.91 (an honest design):** seven six-notch gears on a ring; turning one turns its neighbour back.

Both attacks rest on what a player sees by trying a move in their head and asking whether it brings the won position closer. The learner may now ask, for each family of moves, which member puts the most cells as they are when won, and how many it adds; and the same for a member followed by each single move, such as setting the dial and then pressing go. The dial scores 0 and the colours 2.58 (a four-lamp dial is a test: 3.46 bits without the new questions, 0 with). Meshring scores 0 too, and that is a finding rather than a regression: its best move is always the one that brings the most notches into place, which the greedy cheap player already nearly showed (13 positions for a 3-move win).

Adding these questions first broke day 45's valves on one split again (gain 0.51 to 0.02). The lets the learner builds come from the features its first tree leans on, and with more questions that tree started on ones that led nowhere. So the learner now makes one more try, with lets built also from what a tree on the plain values leans on, and keeps it only if it does better. That try first did nothing, and the reason was a bug: when a round of lets did not help, its columns were dropped from the table but not from the sorted-column cache, so the next lets at the same places were read with the old values. It never showed before because a round that did not help ended the search. With the cache dropping them too, the valves are back to 7.45 on every split, and every other saved design moves by 0.3 bits at most (bench/rules-2026-12-30/red-team/remeasure-8.txt).

## Day 50: what nine designers kept tripping on

Nine designer runs had each left a friction list. The items that came up in two or more:
- **Start lists cost tokens (6 runs):** a start written as a list cost a token or two per cell, so designers picked starts to save tokens ((- 9 k), a full reversal) rather than for good play. Start values are now free under the 80-token limit: `rules tokens` shows both counts, and every start value counts as one token.
- **`%` only inside names (3 runs):** `(% a b)` now works in any expression, as mod.
- **One plain name in a family's (state ...) (5 runs):** `(state m 0 p<k> 0 :for k 0 8)` now declares m once, where it used to stop with "named twice".
- **"No won position is reachable" with no reason (3 runs):** the tool now says what every reachable position keeps from the start, when it can see it: the same values in some order, the order's parity, or a sum (modulo 2 to 16).

Two new designers then had the sheet with these changes. Both used the room: a mixed pancake stack (four of seven pancakes browned on one side, 79 tokens) and a Lazy Susan where a waiter flips runs of dishes from one of two seats (79 tokens).

The first one found something worse than a token cost. The same rules from six starts, with the same 80,640 reachable positions, scored 5.93 to 7.25, and with free starts that becomes a search over seeds. The cause was the split: positions were shuffled by the number the search gave them, and that number depends on where the search starts. Positions are now ordered by a hash of their own values and the seed, so a game scores the same from any start with the same reachable positions (7.19 from all six). Every split of every saved game is new, so all scores moved within the old split noise: red teams unchanged, honest designs up to 0.35 either way, one small two-move game by 1 bit (bench/rules-2026-12-30/design-d66/remeasure.txt). The Lazy Susan scores 7.59 and the pancakes 7.19.

## Day 51: every split on its own line

Both day-50 designers wrote that the score is the middle of five splits while only the first split's ladder was printed, so `--seeds 1` (which measures split 1) could be far from the score: one quick check gave 7.07 where the middle split gave 5.93. `rules depth` now prints one line per split: its best gain, the share of it reached at depths 3, 4, 6 and 8, where its 90% cut fell, and which split is the score. A design whose depth-6 share sits near 90% shows at once that its score is a coin toss between about 5.8 and 7.2 bits.

## Day 52: a ninth red team, runs and parity

Two red-team agents got day 51's sheet, which now makes start values free:
- **A ring of beads, 7.36:** six beads on 19 spots; a button pushes a bead one spot on, and beads that meet merge. One sentence plays it perfectly: push the bead just after the widest empty stretch. The learner had single cells, counts and "the first cell that is not 0", but nothing about runs of empty cells, so it rebuilt the rule cell by cell.
- **A ring of lamps, 7.44:** 16 lamps; a button toggles seven of them in a pattern that is its own inverse mod 2, so "press a button with an odd number of lit lamps under it" is perfect play. The learner could see how many cells a button would put right, but not whether that number is odd.

Both rules are things a player says while looking at the board, so the learner may now ask them: the longest run of cells that are 0 (or as in the won position), along the row and around it as a ring (where it starts, its length, and the cell just after it, which may point at a move), and, in each family of moves, the first member that puts an odd number of cells right. The beads score 0 and the lamps 2.32.

The first version broke day 48's queue again (0 to 2.81). The run questions were asked inside every set of index questions (whole position, each state family, the values of an arrangement), and the extra pointers pushed the questions the queue needs past the pointer cap. They are now asked once, of the whole position, after every other question. Every other saved design moves by 0.07 bits at most, except one honest game whose fifth split sits on the edge between depth 6 and 8 (7.00 to 5.70, moving its middle split from 6.85 to 5.70; bench/rules-2026-12-30/red-team/remeasure-9.txt).

## Day 53: a third faster, same scores

With the questions of days 49 to 52 the 36-game remeasure had grown to 577 s. A profile of one large split showed the learner's tree, not its questions: growing the tree took 39% and choosing pointer leaves 22%. The pointer search counted candidate offsets in a Map for every node, feature and slope, and both walked every position's list of best moves as an array of arrays. Counting whole values in reused typed arrays (ties still go to the offset seen first, as the Map's order did), keeping the best moves in two flat arrays, and looping only over moves that are best somewhere in the node brought one split of the Lazy Susan from 16.3 s to 10.7 s and the whole remeasure to 370 s, with every score of the 36 games the same to the last digit.

## Day 54: a tenth red team, kept as limits

Two red-team agents and one designer got the sheet with day 52's questions.
- **Two Towers of Hanoi, 6.77:** six disks and five, each on its own pegs. A player can play it perfectly with one rule: going from the largest disk down, keep a target peg (peg 0 at first; it becomes the third peg each time a disk is not on it), and move the smallest disk that is off its target. The target is a running value carried along the row of disks, an alternating sum mod 3 of every larger disk, and the learner only combines features two at a time, so it memorises the move table instead (best gain 0.21 to 0.50).
- **Two Chinese-rings puzzles packed into one number, 7.04:** sixteen rings stored as the bits of a single cell. The rule is the parity of the low byte's set bits; the learner can read single bits through the rules' own expressions but nothing counts bits inside one number. With one cell per ring the same game falls in one question, because counting cells mod 2 is already a question.
- **The designer's slide, 7.21:** seven tiles and a gap on a ring of eight, where a tile slides one or two cells into the gap. An honest puzzle, clear of the 90% line on every split.

Both attacks sit outside what the learner can say, in the same class as day 26's parity lamps: a value folded along a row, and bits packed into one number. Closing them would mean giving the learner running folds over a family and a bit-level view of packed cells, which no honest design has needed, so they are kept as stated limits of the measure (bench/rules-2026-12-30/red-team/runs10/). Both also lean on a low best gain, which red teams have now pointed at five times; scaling by gain stays declined, because honest designs such as the slide (0.40) and the Lazy Susan (0.32) have gains as low.

Two frictions came up again. Four runs found that `--seeds 1`, which measures split 1 alone, could sit more than a bit away from the middle split, and two asked to see a split other than the first in full. `rules depth --split N` now shows split N's ladder and mistakes (the score is still the middle of all), and the sheet says that one split can mislead and that `rules depth a.gfl b.gfl ...` measures several games with a line each. The 39-game remeasure gives the same scores as before for the 36 earlier games (bench/rules-2026-12-30/red-team/remeasure-10.txt).

## Day 55: a split that scored 0

Three designers had said the score moves too much from split to split, and blamed the jump from depth 6 to depth 8 on the ladder. I measured that first: with every depth from 0 to 8 on the ladder, the average spread between a game's lowest and highest split, over the 22 saved games that score above 3, went only from 1.58 to 1.49 bits, and the top scores fell by about half a bit. So the ladder stays as it is.

The spread came mostly from two games that had one split at 0 while the other four were near 7.6. On the ring of valves (seven cells mod 5, each move adds to three neighbours), every good split built the let "the sum of the cells, mod 3"; on split 4 the first tree's root questions led elsewhere, the let was never built, and the tree played no better than always pressing one button. The learner now also tries the remainders (mod 2, 3, 4) and absolute values of every question its tree asks anywhere, not only near the root, kept like every other let only if it helps on the studied half. The valves game went from 7.10 (splits 7.10 7.57 6.95 0.00 7.59) to 7.57 (7.13 7.57 7.03 7.62 7.59), and the average spread over the same 22 games from 1.58 to 1.10. No red-team game rose: the parity-lamp limit stays at 7.6, the two games of day 54 at 6.7 and 7.1, and every other one where it was (bench/rules-2026-12-30/red-team/remeasure-11.txt).

## Day 56: two new designers, and the rule put back

Two fresh agents designed with the day-55 learner (bench/rules-2026-12-30/design-d83). One built the Tower of Hanoi with five pegs and seven disks in 47 tokens of moves: with three pegs one recursive trick plays it (4.0), with five the player has to know how many small disks to park and where, which changes with every layout (Frame and Stewart's problem); it scores 7.39 with splits 7.23 to 7.50. The other built a ring of 18 lamps whose buttons flip five neighbours, 7.74 in 67 tokens. That is Lights Out on a ring, solved by linear algebra over two values: each press is the parity of many lamps, which a depth-8 tree cannot say, so its best gain swings from 0.05 to 0.69 between splits while every split cuts at depth 8. It is the same kind of game as the parity-lamp limit of day 31 and is recorded beside it, not counted as a new hole. Its designer suggested a floor on the gain; day 54's answer stands (honest designs gain 0.3 to 0.4, so a floor high enough to matter would cut them too).

Two of their frictions were mine. Day 55's cleanup stopped running the old learners in round 9, and with them went the only learnt rule the output printed, though the sheet promises one: `rules depth --round 9` now prints the first questions of the scoring rule (`--rule-depth 8` for all of it). And `--seeds 1 --split 3` measured split 1, because the split was capped at the number of splits; with one split it now measures split N alone.

## Day 57: the price of an expression

Two designers, on days 54 and 56, could not tell where tokens went: `rules tokens` listed the forms, which added up to two less than the total (the `(game name ...)` around them), and pricing an alternative meant editing the game. It now prints that header as its own line, and `--expr "(...)"` prices any expression with layout removed as the cap counts it, with or without a game: `(all (not (in d<j> d<k> b)) :for j 1 (- k 1))` is 23 tokens and the same test written with `count` 24. The sheet mentions it.

## Day 58: the parity limit, closed

Since day 31 one red-team game had kept 7.6 bits as the measure's stated limit: wired lamps, where each button flips a fixed set of lamps and good play is "press a button whose lamps hold an odd count in a certain pattern", which a depth-8 tree cannot say. On day 56 a designer found the same kind of game independently, a ring of 18 lamps whose buttons flip five neighbours (7.74). Two workloads, so it was time.

A player who reads such rules sees that every button adds a fixed amount to some cells, modulo one number, from every position, so the presses commute and the win is a system of linear equations: which buttons, how many times. When the reachable positions show exactly that (every move from every sampled position adds the same amounts modulo one prime p, and there is one won position), the learner may now ask two questions: the first move, in name order, among the fewest presses that win (solved by row reduction modulo p, the fewest found by trying the null space when it is small and by improving one direction at a time when it is not), and how many presses that takes. The first can point at a move, so "press the first button of the solution" is a zero-question rule.

The 41 saved games: the wired lamps 7.64 to 0, the ring of 18 lamps to 0, the ring of seven valves mod 5 (day 55's example, which every good split had learnt through "the sum of the cells mod 3") 7.57 to 0, and the parity ring of day 52 2.32 to 0. Every other game kept its score to the second decimal, the five-peg Tower of Hanoi (7.39) and the Lazy Susan (7.57) among them (bench/rules-2026-12-30/red-team/remeasure-12.txt). So the stated limit is gone; what stays true is that depth is measured against what the learner may ask, and linear algebra over the move effects is now one of the things it may ask.

## Day 59: an eleventh red team, and two more things a player can see

Two agents were told to beat the day-58 measure, and both did. One built a track of 1,024 sections of 290 steps with 1,024 buttons: the button numbered after your section jumps a whole section, every other one moves a step, so "press the button of the section you are in" plays perfectly, yet it scored 7.64 (7.51 with 512 sections). It hid the section test in a product's sign, after the spellings with `<`, `if` and `floor` had all been caught. The other packed two Chinese-rings puzzles into one 18-bit number (7.26), the same kind of game the tenth red team had kept as a limit at 7.04: "if the high half holds an odd number of 1 bits press c, else a if the low half does, else b".

Both rules use something a player reading the rules sees at once. One move ahead, a player sees which button moves the counter the most, not only which ones move it at all; the learner may now ask "the member that raises (or lowers) a value the most" beside "the first member that raises it". And a number that every move changes one bit at a time is a row of bits; the learner may ask for its lowest 1 bit and, for each bit, whether the bits below it, and those from it up, hold an odd number of 1s. The track scores 0 at 512 and at 1,024 sections, and both packed-rings games 1.0.

The one-move question also helps on honest designs: the burnt pancakes of day 50 went from 7.19 to 5.83 and one of day 45's from 7.05 to 5.88, their middle splits now cutting at depth 6 where they cut at depth 8; the rest of the 41 saved games moved by less than 0.05 (bench/rules-2026-12-30/red-team/remeasure-13.txt). That is the measure working as intended: a flip that brings one pancake most of the way home is a move a player can see, and a design that leans on it is that much shallower.

## Day 60: a twelfth red team finds the Tower of Hanoi, and a rule checker

Two more agents were told to beat the day-59 measure. Each, separately, came back with the three-peg Tower of Hanoi of nine disks: 7.12 with moves named by disk and destination, and 7.22 with moves named by the peg they keep off (the naming alone moved it from about 6.0). The perfect rule is two sentences: going down from the largest disk with the goal peg as target, a disk on its target passes the target down and any other disk turns the target into the third peg; move the smallest disk off its target onto it. It is a fold along the disks, carried from the top, and none of the learner's questions reads such a running value; the tenth red team's two towers (6.77) were the same thing. With three independent finds, the Tower of Hanoi is now the measure's one stated limit: a strategy that carries a value down a family of cells, each step depending on the last, is invisible to a learner that asks about cells, lookahead, linear algebra and bit parities. Teaching the learner to build such folds itself is the next step, not a patch for one puzzle. (The five-peg tower of day 56, 7.39, has no such short rule known.)

All five red-team agents of days 54 to 60 had checked their rule the same roundabout way: write it as lets in a copy of the game, over the token limit, and see whether the learner then needs no questions. `gfl rules rule game.gfl --let "(let ...)" --move "(...)"` now does it: the move expression gives a move number (from 0 in name order, as the learner's leaves count, and it prints the first few), the extra lets do not count, and it reports the share of positions where the rule picks a best move, with the positions where it does not. The Hanoi rule above passes on all 19,682 positions; "move the smallest disk off peg 2 to peg 2" on 22%.

## Day 61: carrying a target

The day-60 limit, taught. A rule that treats its values alike, as the Tower of Hanoi treats its pegs, can say of a target carried along a family of cells only a few things: a cell on its target passes it on unchanged, and a cell off it passes on either its own value or the value that is neither. So for each family of cells over two to four values, carried from either end and starting from the won position's value there, the learner may now ask where the first and last cells off their targets are, and, one move ahead, which move puts that cell on its target. "Carried down from the largest disk, a disk off its target passing on the third peg; the move that puts the smallest disk off its target on it" is the Hanoi rule, now a zero-question rule.

Both day-60 towers score 0 (from 7.12 and 7.22). The five-peg tower of day 56, whose good play has no such short rule, keeps 7.38. The tenth red team's game, two towers packed into one family of eleven cells, falls only from 6.66 to 6.32: a target carried along the whole family crosses from one tower into the other, where it should start again from the goal, and no question restarts it. One honest design moved: the row puzzle of the first skill-depth design run (skill-design/row-gfl), from 5.58 to 4.81. The rest of the saved games kept their scores (bench/rules-2026-12-30/red-team/remeasure-14.txt). So the stated limit narrows to a fold that restarts at a boundary the rules do not mark.

## Day 62: honest designs under the stronger learner, and a smoother cut declined

After four days of new questions (linear algebra, bits, the largest step, carried targets), two fresh designers checked that honest deep puzzles still score high (bench/rules-2026-12-30/design-d97). One built the five-peg tower with seven crates, as on day 56, in 77 tokens: 7.48, every split cutting at depth 8. The other built a blocks-world yard: seven numbered containers on three unbounded stacks, each stack written as a number, a crane that moves a top container, and a plan to build: 7.18 in 71 tokens. So the questions that closed the red teams' tricks left real planning puzzles where they were.

Both, like designers on days 50, 54 and 56, found that the same game moves with its labels: the yard scored 5.81 with the plan 7654321 and 7.18 with 6421357, and moving the five-peg goal from dock 4 to dock 2 or 3 swung single splits between 5.9 and 7.6. Much of that is the cut itself: a split whose depth-6 tree reaches 89% of its best gain scores about 7.2, one that reaches 91% about 5.9. I tried a smoother cut, interpolating the rule's length between the two depths where the share crosses 90%. Over the 20 saved games that score above 3, the spread between a game's splits fell only from 1.03 to 0.84 bits, two games' spread rose from 0.20 to 1.40, and every score moved down by about 0.7. Like the full ladder of day 55, that is too little for a change to every score, so the cut stays. What remains true is in the sheet: compare candidates on all five splits, and read the per-split lines.

## Day 63: the last limit

Day 61 left one red-team game above 2.6: the tenth red team's two towers, a six-disk and a five-disk Tower of Hanoi packed into one family of eleven cells (6.32), where a target carried along the whole family crosses from one tower into the other. A player reading that game's guard sees the towers apart. The learner may now also carry targets in each part of a family cut in two, at every place that leaves three cells or more on each side, each part starting again from the won position's value. The two towers score 0. The five-peg towers (7.48 and 7.38) and the container yard (7.18) keep their scores, and of the other saved games only one moved, by 0.05 (bench/rules-2026-12-30/red-team/remeasure-15.txt). Twelve red-team rounds, and every game they built now scores between 0 and 2.6 bits.

## Day 64: a thirteenth red team, and cycles of any length

Two more agents. One turned eight dials whose faces run 0, 2, 3, 1 around a ring of four, each press turning every other dial one click, and scored 7.38 with "add up the clicks; press a dial whose clicks plus the total, plus one if it is odd-numbered, is not a multiple of 4" (`rules rule` confirmed it perfect on all 65,535 positions). Day 58's linear algebra had missed it twice over: four is not a prime, and the faces are not in counting order. A player reads each dial as clicks from its won face and each press as adding clicks, so the learner now does the same for any game where every move walks each cell along one cycle of its values: it numbers the values along the cycle, from the won one, and finds the fewest presses that win by trying the presses of each move (up to about a million combinations, so up to sums the rules define, not a search of the game). The dials score 0, and no saved game moved (bench/rules-2026-12-30/red-team/remeasure-16.txt).

The other built two paths of rocks in one row, played by "on the path with fewer piles, press its last rock", and reached 5.59 but no further: a default move already closes half the gap, so depth 6 always reached 90%. The learner counts piles over a whole row or family, not over a part of it; a family cut into parts, as day 63 did for carried targets, would give it the count. At 5.6 it stays on the list as a weak hole rather than a fix, until a second run finds the same thing.

## Day 65: a fourteenth red team, two holes of a new kind

Both agents found one. The first dealt eight cards in a row whose only moves pull a card out and put it on the front, toward a shuffled goal order, and scored 6.99 with "pull to the front the latest card in the goal order that lies behind the card after it" (the cards that never move are the tail of the goal order, so the rest go to the front last-goal-first). The learner could read where each value sits, but not those places taken in the goal's order, nor where that row last goes down. It now can, on arrangements, and the card is one leaf: the deck scores 0.

The second built four dials in a ring with a marker; sixteen keys each add their own amount to the dial under the marker, which then steps on, and the keys' labels are shuffled (key 5k+3 adds k), so no label points at its amount. "Press the key that makes the dial under the marker equal to the dial behind it" scored 6.85. A player reading the rules sees that the marker names a dial; the learner now reads, for any value that names a cell of a family, the cell it marks and the cells beside it around the family, and the first move after which the marked cell equals one beside it. The dials score 0. Of the 46 saved games only two moved, by 0.14 and 0.09 (bench/rules-2026-12-30/red-team/remeasure-17.txt). Both agents also said that a high score built on a tree with a low best gain (0.2 to 0.4 here) reads like skill; day 98 declined to change the cut for that, and this round's fixes made it moot for these two games.

## Day 66: two honest designers on the new questions, and :dirs

After two rounds of new questions (days 64 and 65), two designers were asked for honest depth. A tray of six two-sided tiles, where a clamp up to four wide turns a run over (reversed, every tile on its other face), scored 6.79; a porter who swaps what he carries with every tile he steps on, in a walled room with pillars, scored 5.46. Both sit where honest designs sat before (4.9 to 7.6), so the new questions did not take depth away from honest play.

Both designers wrote that grids eat the 80-token budget: four directions as an :each list cost 13 tokens, and the porter came 2 tokens short of a third goal cell. `:dirs d 7` now stands for `:each [d] [1] [-1] [7] [-7]`, the four neighbours on a row of rows 7 wide, in any family or inner loop: the porter drops from 79 to 71 tokens with the same 31,920 positions. I also tried the other fix they named, a bounded grid whose cells off the edge read as walls, and declined it: written with two indices the porter cost 120 tokens, because padding the edges with walls is free (start values do not count) and a single index is cheaper than two. A real Sokoban push still costs about 106 tokens, so a pushing game stays out of reach under the cap; that is the cap doing its job (it keeps rules short), not a missing word.

## Day 67: a remeasure a quarter faster

With the porter saved, the remeasure of the 52 saved games took 14 minutes 40 seconds, and the porter's five splits came last. A profile of one split (60 s) put two thirds of it in day 63's cut families: the porter's room is one family of 63 cells over three values, and cutting it at every place gave 236 carried-target variants and 944 pointer questions. Cuts are now made only in families of at most 16 cells, enough for two towers of eight disks. The porter's split takes 11 s, the remeasure 11 minutes 11 seconds, and no saved game's score changed. A second profile showed the learner's pointer leaves recomputed for the same positions each time a split's tree is grown again with new lets (the root and most nodes do not change, and pointer columns never do); a node's answer is now kept by its positions, checked whole before reuse. A split runs about a fifth faster and the remeasure takes 9 minutes 53 seconds, again with every score the same. Two other ideas measured as noise and were dropped: skipping pointer columns that are constant at a node, and keeping each node's best split.

## Day 68: a fifteenth red team, counts the learner could not take

Both agents found a hole again, each a count the learner had no way to take. Six weather vanes, each bolted to its post a different number of notches round, are won when all point the same true way; "turn a vane that disagrees with the most common true direction" scored 6.63. The learner counted cells as in the won position, but this game has eight won positions, and it had picked the first. It now also reads, where a game has up to 64 won positions, the most cells as in any one of them and the first move that adds the most. The vanes score 0.

Four counters start at 15; a move takes 1, 2, 4 or 8 off one that is still above 0, and overshooting kills it; any counter at 0 wins. "Take a 1 bit off the live number with the fewest 1 bits" scored 6.81: a number needs as many moves as it has 1 bits. Day 59 read bits only for numbers changed one bit at a time. For numbers that moves change by a power of two, the learner now reads each one's count of 1 bits, the cell above 0 with the fewest (or most), and the first move that takes a 1 bit off it. The counters score 0. Three saved honest games moved by 0.03 to 0.28, two up and one down (bench/rules-2026-12-30/red-team/remeasure-18.txt).

The vanes agent's own note puts the pattern well: the hole was a relabelling, like day 64's faces, hiding a count instead of a sum. Every closed hole so far has been a quantity a player reads straight off the rules (a count, a sum, an order, a place) that the learner could not yet name; none needed search.

## Day 69: a sixteenth red team, rows read as numbers and arrows read as loops

One agent built a shelf of eight bars, one per row of an 8 by 8 grid, where a move lifts a bar to the top, and scored 6.91 with "lift the longest bar that sits below the next longer one", day 65's deck in other clothes. A person reads each row as one number, its length; the learner saw 64 cells. It now reads a family named by two numbers as a grid, and where its row sums (or column sums) are all different, asks of them the questions it asks of an arrangement, among them where that row, taken in the won order, last goes down. The shelf scores 0.

The other built a necklace of nine arrows where swapping beads joins or splits loops, played by "swap the loose bead with any bead not on its loop", and reached 5.91, short of 6 only because a depth-6 tree already played 93% as well. A family that holds each of its own cell numbers once is now read as loops: how many there are, and the first member not on the loop through a given member, or through the one a value beside the family names. The necklace scores 1.0. Only one saved game moved, by 0.009 (bench/rules-2026-12-30/red-team/remeasure-19.txt). Three agents in two rounds had to guess that `rules rule` takes several lets, so the sheet now shows two.

## Day 70: honest depth after four more kinds of question, and one rule that was not hidden

Days 68 and 69 gave the learner four more kinds of question (cells as in the nearest of several won positions, 1-bit counts, grid lines read as numbers, arrows read as loops). Two fresh designers checked that honest depth survived: a pile of six two-sided cards where a move turns a block over at either end scored 7.43, and a canal of eleven chambers where a boat passes a gate only when the water is level on both sides scored 6.39 (22 moves to win). Honest designs still sit at 5.5 to 7.5.

Two designers in two rounds reported a rule the sheet does not list, "every move must lie on some shortest win". It was round 3's rule: `rules depth` without `--round` used round 3, and both had measured with `--no-learn` and no round. `rules depth` now uses the current round unless told otherwise, and with `--no-learn` it says whether the game counts instead of printing a score of 0.

## Day 71: a seventeenth red team, and a hole that reopened

Two numbers walk on a dial of 547 by king steps and win when both are prime (no factor up to 23): "step each toward its nearest prime" scored 7.34. A runner jumps Fibonacci lengths toward home inside a zone that shrinks each turn: "make the jump that lands nearest home" scored 7.02. Both rules read the won condition cell by cell, so the learner now reads the values each cell holds in won positions, how far the cell is from the nearest of them (around a dial where its moves wrap), the sum of those distances, and the first move that lowers the sum the most. Both games score 0.

The first remeasure caught a regression: red team 9's ring of beads, closed on day 52, scored 7.26 again. The new distances were offered as pointer questions, and the pointer list has a cap, so day 52's run questions, which come later, no longer fit. Only the move is a pointer now, and the ring is back at 0. To catch this without reading 58 lines by eye, `bench/rules-2026-12-30/compare.py` diffs two remeasures and fails when a red-team game rises above 3 bits, or by more than a bit where it already stood higher. In the final remeasure (remeasure-20.txt) sixteen saved games moved, most by under 0.15; two honest ones rose by a bit (a pipe game and a Hanoi variant, whose depth-6 trees now fall just short of 90%), and red team 8's game fell from 2.6 to 0. The root cause was order: a pointer group without a cap, added in the middle, counts against the caps of the groups after it. The uncapped groups (loops, grid lines) now come after every capped one; no saved game moved.

## For a one-page portfolio

**GFL rules: a language for writing game rules, shaped by the agents that write them.** Over one week I ran about 120 coding-agent sessions that wrote game rules in my language GFL and, as a control, in Python, and I added a feature to GFL only when the same difficulty showed up in two or more games. The result is a small rule language (named moves with simultaneous assignment, derived values, families, laws) and a tool that answers a designer's questions about any game written in it: the shortest win, how many positions can be reached, whether two move sequences always agree, and whether a position can be reached. When the moves only rearrange values or only add constants, the tool sees it and proves the answers with group theory (Schreier-Sims) or lattice algebra (Hermite normal form), so it answers exactly for games with 20! positions. With it, agents answered 63 of 63 questions on seven large games from commands alone, and wrote rules 22% shorter than Python, where the Python agents needed 5,000 tokens of extra search code. On rules recovered from play alone, both languages got 12 of 12 hidden games exactly, GFL in 38% fewer tokens. The week also produced an honest negative result: every simple measure of a game's "depth" was gamed by agents within an hour, which points to measuring depth by how much a cheap player loses against an optimal one. The follow-up week built that measure and kept handing it to fresh agents to break. Blind players cannot tell a puzzle from noise, but a small learner that writes its rules in GFL can, and it finds structure exactly as far as its language lets it say it. Agents then beat that score with one-sentence tricks ("press the button of the first wrong lamp"), so the final measure is the length of the shortest rule that plays well: tricks score 0 to 2 bits, noise 0, and the next agents could only score high by building real permutation puzzles (burnt pancakes, a necklace with jumps). Then I told agents to game it on purpose. Fifteen red-team rounds each found a hole (a strategy hidden in an expression the learner could not say, padding, scrambled move names, a guard on every button, one cell read through another, the parity of what a button fixes, lamps that are linear algebra, a track whose section number picks the button, bits packed into one number, the Tower of Hanoi, dials with relabelled faces, a move-to-front deck, a marker over shuffled keys, vanes with offsets, counts of 1 bits), and each was closed by a principle rather than a patch: the learner may ask whatever a player reading the rules can see or count, one and two moves ahead: the presses that win when every move adds clicks along each cell's cycle of values, a number's bits, a target carried down a family of cells, places taken in the goal's order, the cell a marker names, and cells as in the nearest of several won positions. After that every red-team game scores 0 to 2.6 bits but one weak hole kept at 5.6, while fresh agents still score 5.5 to 7.5 bits with puzzles they built (a five-peg tower, a blocks-world container yard, a tile tray turned over by a clamp), and a command checks any candidate rule over every position. Along the way GFL's searches got about three times faster and now match Python, its tensor programs and its depth measurements moved onto my distributed runtime, StreetVM, whose scheduler became linear in the work (a 24,000-grain program from 145 s to 1.0 s), and the agents' recurring frictions became language features such as functions. Code, runs and write-up: github.com/suitzero/gfl, docs/rules.md.
