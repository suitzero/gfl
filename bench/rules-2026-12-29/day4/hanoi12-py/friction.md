# Friction (Python)

- Wanted to say "move list = all ordered pairs of distinct pegs"; had to write out the six names m12..m32 and their (a, b) pairs by hand in a dict.
- Wanted "top of peg = smallest disc on it"; had to write a linear scan helper (_top) since the state is disc->peg, not a stack per peg.
- Wanted the "does nothing if illegal" rule stated once as a guard; had to encode it as two early `return state` branches (empty source, smaller disc on target).
- Wanted observe() to fall out of the state's field names; had to build "d1".."d12" strings by formatting an index (off-by-one between disc size and tuple index).
- Every question needed hand-written search code outside the game (BFS for shortest/reachable/canReach, sequence runner and pairwise check over all reachable states for "same"); the language has no built-in way to ask these.
- "Same from every reachable position" required first enumerating all 531441 states; no symbolic/algebraic check of move-sequence equivalence was available.
- Parsing "-" as the empty sequence was a special case I had to add to the sequence runner.
