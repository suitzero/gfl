# Design a deep game

Design a one-player puzzle that is hard for a player with no plan: a player who searches blindly needs to look at many positions for every move of the best solution.

Theme: The game is played on a single row of cells.

Three cheap players try your game, and each counts the positions it looks at before it holds a won position: breadth-first search, depth-first search trying moves in random order (the average of 20 orders), and a greedy search that always looks next at the position whose numbers are closest to the won position's (the sum of the differences). Before the first two play, positions that no player could ever tell apart (every sequence of moves wins from one exactly when it wins from the other) are merged into one. Your score, the depth ratio, is the smallest of the three counts divided by the number of positions on the best solution (its moves plus one). A corridor that any search walks straight through scores 1.

The game counts only if:
- a breadth-first search from the start reaches at most 300,000 positions, so the whole game can be searched (the search does not go past a won position: the game ends there);
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most 80 tokens (comments and layout are free);
- it follows the theme.

Measure your game with:
  node /home/claude/gfl/dist-cli/gfl.js rules depth game.py --round 4
It prints the number of positions, the fewest moves to win and the start of one solution, what each cheap player looked at, your rules' length in tokens, and the score. To see where the tokens go:
  node /home/claude/gfl/dist-cli/gfl.js rules tokens game.py

Submit the best design you find, in game.py in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only game.py is graded.

Also write design.md (three lines: what the game is, why a blind player struggles, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.

## Write it in Python

game.py defines:
  MOVES = [...]          the move names
  start()                -> the start position, a hashable value (a tuple, a number, a string)
  move(position, name)   -> the next position (return the position unchanged when a move is not allowed)
  won(position)          -> True or False
You may use Python freely.
