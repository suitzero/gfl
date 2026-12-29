# Friction (Python)

- Wanted "top disc of peg a" as a primitive; had to write a `_top` helper that scans discs by index and relies on index order meaning size order (an implicit encoding, not stated anywhere in the code's types).
- Wanted the move list declared once with its meaning; instead parsed `a`/`b` out of the move name string (`int(name[1])`) and kept a separate `MOVES` tuple that must match the task's list by hand.
- "Move does nothing if illegal" had to be written as two early `return state` branches; there is no way to state a precondition/guard separately from the effect.
- State is a tuple but observations are a dict; wrote `observe` as a manual tuple→dict mapping and then a `key()` in the solver to turn the dict back into something hashable.
- The questions (shortest, reachable, same, canReach) are all generic state-space queries, but Python gives none of them: wrote BFS, sequence-replay and the "same from every reachable position" check by hand in solve.py.
- "-" for the empty sequence needed a special case in the replay helper.
- Nothing checks that game.py is deterministic/pure or that observe covers exactly d1 d2 d3; correctness of the rules rests only on the one smoke test.
