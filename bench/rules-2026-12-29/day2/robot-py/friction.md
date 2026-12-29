# Friction (Python as a game-rule language)

- Walls are unordered cell pairs; Python has no "undirected edge" literal, so I wrapped every pair in frozenset() both when building the set and when looking one up.
- Heading as a number needed a separate dx/dy table (STEP); I wanted to say "forward = the cell in direction h" directly.
- "f does nothing at the edge or at a wall" had to be written as two separate early `return state` branches; no way to say "move is blocked when ..." as one guard.
- Turning left/right is the same rule with -1/+1; I wrote two near-identical branches because the moves are strings matched by if-chains, not declared as data.
- Moves are bare strings: a typo in a move name is only caught at runtime by my own ValueError.
- State is a tuple (x, y, h) and observe() repeats the field names by hand; a record type would give observe() for free (namedtuple/dataclass adds boilerplate of its own).
- Grid bounds (0 <= n < SIZE for both axes) had to be spelled out manually; no built-in notion of a bounded board.
- Every designer question (shortest, reachable, same, canReach) needed my own BFS harness in solve.py; the language gives no way to ask these about the rules directly.
- "Same from every reachable position" needed a hashable key of observe() (sorted dict items) because the observation is a dict, which is not hashable.
- The empty sequence "-" needed special-casing when parsing move sequences.
