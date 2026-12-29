# Friction

- The rules are "add a fixed vector mod 12", but Python has no way to declare that; game.py had to spell it as a tuple copy plus two index updates, and nothing in it tells a solver the moves commute.
- Wanted the language to know the state space (8 wheels x 12) so "reachable" could be counted; 12^8 = 430M states is too big for plain BFS in Python, so I had to derive the group structure by hand (alternating-sum invariant, 12-element kernel) and only BFS-checked smaller moduli (3, 4).
- solve.py re-implements the move rule inside bfs() (mod as a parameter) because game.py hard-codes MOD=12; wanted to parameterise the game instead of copying it.
- "shortest" needed the same hand insight (moves commute, so a solution is a count vector; enumerate the one free count) instead of a generic search the language could run.
- "same from every reachable position" had no direct form; I argued each sequence is a translation so one start decides it, then spot-checked random reachable states.
- Move names are strings ("a1") parsed back to an index with int(name[1:]); wanted indexed moves (a<i>) as a first-class family rather than eight names to build by hand.
- The ring wrap ("next after w8 is w1") had to be written as (i+1) % N; wanted a ring/cyclic index type.
