# Design a deep game

Design a one-player puzzle that takes real skill: a good player has to know many different things, and no short trick plays it well.

Theme: Any game you like.

How it is scored. Positions from which a win can be reached are labelled with their best moves (those that bring the win one move closer). A decision tree studies half of them; its questions are short GFL expressions over the position's numbers, including lets it builds itself from the ones it finds useful (sums, differences, products, remainders) and "the first or last cell that is not 0, or not as in the won position". A leaf names a move, or points at one by such a number (move number a x value + b, as in "press the button of the first wrong lamp"). On the other half, its gain is how much of the gap between always pressing the best single move and perfect play it closes (0 to 1).

The tree is then cut at depths 0, 1, 2, 3, 4, 6 and 8. The skill is the shortest cut that plays at least 90% as well as the best one, and your score is its length: log2(1 + the number of questions it asks). A trick that one rule plays perfectly scores 0 to 2; a game where nothing can be learnt scores 0.

The game counts only if:
- at most 300,000 positions can be reached from the start without passing through a won position;
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most 80 tokens (comments and layout are free);
- blind search is not trivial: the smallest number of positions that three cheap players (breadth-first, depth-first in random move order, greedy by the sum of absolute differences to the won position) look at before they hold a win is at least twice the positions on the best solution;
- it follows the theme.

Measure your game with:
  node /home/claude/gfl-d22/gfl.js rules depth game.py --round 9
It prints the positions, the fewest moves to win, what the cheap players looked at, each learner's gain and rule, the skill ladder (gain and questions at each depth), your rules' length in tokens, and the score. A measurement takes seconds to a minute; add --no-learn to measure only the cheap players. To see where the tokens go:
  node /home/claude/gfl-d22/gfl.js rules tokens game.py

Submit the best design you find, in game.py in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only game.py is graded.

Also write design.md (three lines: what the game is, what a skilled player has to know, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.

## Write it in Python

game.py defines:
  MOVES = [...]          the move names
  start()                -> the start position, a hashable value (a tuple, a number, a string)
  move(position, name)   -> the next position (return the position unchanged when a move is not allowed)
  won(position)          -> True or False
You may use Python freely.
