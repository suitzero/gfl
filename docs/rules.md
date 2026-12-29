# Writing the rules of games: what GFL needed

Code: `src/rules/` · runs: `bench/rules-2026-12-29/` · command: `gfl rules`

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
