# Friction writing Nim 3-4-5 in GFL

- No `let` in step: I wanted to name the move code once (`m = L + 2R + 4U + 8D`); `(let [m ...] ...)` errors ("Expected (operator ...)"), so the 4-term sum is pasted ~40 times.
- No shared derived values across rules: "amount taken from heap a/b/c" and "a legal move happened" are needed by x, y, z, turn, winner and won; each rule re-spells all three amount expressions (turn, winner and won each carry all three copies).
- A helper state can't stand in for a definition: a state computed from buttons is only visible next frame, so the per-move intermediate values had to be inlined, not stored.
- `won` is a pure function of the next `winner`, but step only sees current values, so I re-derived the whole "this move took the last stone" test instead of writing `won (> winner' 0)`.
- No way to turn a set of held buttons into a move id or a lookup table (no case/cond, no arrays): I chose a binary button encoding and decoded it with range comparisons (`(and (>= m 4) (<= m 7))`), plus `(- m 3)` / `(- m 7)` offsets.
- No `cond`/`case`: the three-heap dispatch is three parallel `if`s summed together rather than one multi-way branch.
- Moves are named in moves.json but the cart never sees those names; the a1..c5 meaning lives only in a comment and in my head.
- No analysis from inside GFL: shortest, reachable, same, canReach and winningMove all had to be worked out by hand (state counting by turn parity, nim-sum 3^4^5=2); `rules run` only checks one sequence at a time and there is no search/enumerate command for the questions.
- `rules run` can't start from a chosen position, so checking sequence equivalences (question 3) from positions like x=2 meant reasoning rather than testing.
