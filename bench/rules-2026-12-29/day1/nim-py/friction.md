# Friction (Python as a game-rule language)

- Turn after the winning move is unspecified in task; I had to pick "turn flips on every real move" (makes canReach true) and Python gave no way to state the rule declaratively — it is just an implicit `3 - turn` line.
- Move names had to be parsed by hand (`name[0]`, `int(name[1:])`) and the move list rebuilt with a comprehension; wanted "move h<k> for h in heaps, k in 1..size(h)" as one declaration.
- "Too big a take does nothing" and "after a win nothing changes" were two separate early `return state` guards; wanted a single "illegal → no-op" rule.
- Tuple-slicing to update one heap (`heaps[:i] + (v,) + heaps[i+1:]`) because states must be hashable; wanted immutable record update.
- observe() repeats the state layout a second time (unpack then rebuild dict); state and observation could not be one declaration.
- Every question (BFS, shortest, sequence equality, forced win) needed hand-written search code in solve.py; nothing in the language answers "reachable/shortest/same/can-force-win" directly.
- Forced-win search had to filter out no-op moves by hand (`t != s`) to avoid treating "pass" as a legal move; the language has no notion of legal vs. no-op.
