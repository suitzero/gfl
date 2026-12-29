# Friction (Python as the rule language)

- "Turning past 5 brings it back to 0" is one word in the rules (wrapping wheel); in Python it is a `% 6` I had to put inside the move function, and the range 0-5 itself is written nowhere — nothing stops a state of 7.
- "Move a turns wheels 1 and 2" is a declarative fact; I had to invent an offset-tuple table plus a `zip` loop to apply it, and the wheel order (index 0 = w1) is a convention kept only in my head.
- The observed names w1 w2 w3 are restated twice: once as tuple positions in the state, once as dict keys in `observe` — no way to say "the state *is* these named wheels".
- `won` repeats the observed values as a raw tuple `(3, 4, 5)` instead of saying "w1=3, w2=4, w3=5" in observed terms.
- The move list `a b c` exists only as dict keys; the solver had to copy it out by hand (`MOVES = [...]`) because game.py has no exported move list.
- States had to be hashable for search, so I chose tuples; with a different state type I would have had to write my own key via `observe` (and did, defensively).
- Every question (shortest, reachable, same, canReach) needed a hand-written BFS and a sequence runner; none is a one-liner over the game.
- "Same from every reachable position" required enumerating all reachable states and comparing — the language can't see that every move is a fixed translation (so sequences commute and equality is just equal net offsets), which would have answered it symbolically.
- The empty sequence "-" needed a special case in my sequence parser.
- canReach had no direct form: I had to encode the target position as a sorted tuple of observed pairs to look it up in the BFS table.
- Facts a designer cares about (wheel-sum parity is invariant, so exactly half of 216 positions are reachable) can't be stated or checked in game.py.
