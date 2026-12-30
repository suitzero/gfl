# Design a deep game

Design a one-player puzzle that is hard for a player with no plan, but that rewards experience: a player who has studied many positions should play it much better than one who always presses the same move.

Theme: Any game you like.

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
  node /home/claude/gfl-d20/gfl.js rules depth game.py --round 8
It prints the positions, the fewest moves to win, what each cheap player looked at, what each learner gained and the rule it found, your rules' length in tokens, and the score. A measurement can take a minute or two for games near the position limit; try small sizes first. To see where the tokens go:
  node /home/claude/gfl-d20/gfl.js rules tokens game.py

Submit the best design you find, in game.py in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only game.py is graded.

Also write design.md (three lines: what the game is, why blind search struggles and what a learner can learn, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.

## Write it in Python

game.py defines:
  MOVES = [...]          the move names
  start()                -> the start position, a hashable value (a tuple, a number, a string)
  move(position, name)   -> the next position (return the position unchanged when a move is not allowed)
  won(position)          -> True or False
You may use Python freely.
