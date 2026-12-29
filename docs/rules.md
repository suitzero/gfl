# Writing the rules of games: what GFL needed

Code: `src/rules/` · runs: `bench/rules-2026-12-29/` · command: `gfl rules`

Contents: day 1, the games in GFL carts and Python; day 2, a rule-game form built from the friction log.

## The question

A coding agent's job, in the long run, is less to win games than to write games that something else can learn to win: the rules, and the questions a designer asks about them. This week asks what GFL needs so an agent writes those rules well, and checks every answer against the same work done in Python.

The method is bottom up. Agents write small games in GFL first and keep a list of every place the language got in the way. A feature goes into GFL only when the same trouble shows up in more than one game. Names from mathematics, if any fit, are given afterwards.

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
