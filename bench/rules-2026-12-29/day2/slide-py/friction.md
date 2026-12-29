# Friction (Python as the rule language)

- Wanted "cells 1..6 on a 2x3 grid"; had to write divmod index <-> (row, col) conversion and a bounds check by hand.
- Wanted "move blank up/down/left/right by swapping with neighbor"; had to write a DELTA table plus list-copy/swap/tuple-back each time (tuples are immutable, lists aren't hashable).
- Wanted "a move off the board does nothing"; had to spell out the no-op branch explicitly (`return state`) instead of it being the default for an illegal move.
- Wanted the state to *be* the observation; had to write observe() as a dict comprehension with f"t{i+1}" names, restating the cell numbering that already exists in the tuple.
- Wanted "won when the board reads 1 2 3 / 4 5 0"; had to repeat the layout as a separate WIN tuple rather than state it as a condition on observed names.
- Wanted "shortest", "reachable", "canReach" as questions about the game; had to write my own BFS over states (game.py has no notion of its own state space or move list — I re-listed "udlr" in solve.py).
- Wanted "these two move sequences are equal on every reachable position"; had to write a run() fold, parse "-" as the empty sequence myself, and quantify over the BFS result manually.
- Nothing ties start/move/observe/won together as one object, so the move names live in two places (DELTA keys in game.py, MOVES in solve.py) and can drift.
