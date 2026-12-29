# Friction (Python)

- Win condition: wanted to write the target ring as data next to the rules; had to hand-build `[5,1,2,6]+list(range(7,21))+[3,4]` and repeat it in solve.py as the BFS goal (won() is a predicate, not a target, so bidirectional search can't reuse it).
- Moves as group elements: to answer "same" and "reachable" I had to re-derive each move as a position permutation by running move() on an index tuple, then hand it to sympy — the language has no notion that a move *is* a permutation.
- reachable: no built-in state-space size; BFS is hopeless at 20! states, so I needed an external library (sympy, not installed — had to pip install it) for Schreier–Sims group order.
- same: had to write my own sequence runner, parse "-" as empty, and probe random reachable states; "equal from every reachable state" isn't expressible directly.
- Inverse moves: bidirectional BFS needs move inverses; I had to know by hand that r/l are inverses and t is self-inverse (nothing in game.py states it).
- canReach: a membership question about an orbit had to go through group membership (G.contains) rather than anything the game definition offers.
- Big-number output: had to remember to stringify 20! for JSON myself.
