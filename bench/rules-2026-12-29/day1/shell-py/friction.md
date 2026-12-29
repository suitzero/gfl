# Friction

- The move list "a b" lives in task.md only; game.py has no way to export it, so solve.py repeats `MOVES = ["a", "b"]` by hand (and `SWAPS` keys duplicate it again).
- Observed names p1 p2 p3 are spelled out by hand in `observe` instead of being declared once and derived.
- State identity: I wanted "two states are the same position iff their observations match"; had to write a `key()` that sorts the observe dict into a tuple so it is hashable.
- Reachability/shortest path is not a question the language can ask; wrote a BFS (~15 lines) in solve.py, and ran it twice with different move sets to answer canReach.
- "Same from every reachable position" needed its own loop: parse the sequence string, special-case "-" as empty, run from each reachable state, compare keys.
- Moves are named swaps but Python forced an index-based list copy and swap (`s[i], s[j] = s[j], s[i]`) with 0-based indices against 1-based positions in the rules.
- No place in game.py to state the win condition as an observation ("p1 p2 p3 = 3 2 1"); `won` compares the raw state tuple, so it silently depends on state layout matching observation order.
