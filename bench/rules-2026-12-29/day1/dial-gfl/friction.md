# Friction (GFL cart, three-wheel lock)

- `won` must describe the position *after* the move, but step reads only current values, so I had to copy each wheel's whole next-value expression (`(mod (+ w1 L U) 6)` etc.) a second time inside `won`; wanted a local `let` in step, or a "derived" name computed from the new state.
- No way to name a move: a/b/c had to be encoded as raw buttons L/R/U in moves.json, and the rule text says `L` where I mean "move a"; wanted `(move a ...)` declarations in the cart itself.
- The "turn wheels i and j" pattern is written out by hand per wheel (which buttons touch which wheel); no table/vector form like `(wheel w1 :by [a c])` or a per-move delta vector.
- Wrap-around needs `(mod ... 6)` repeated on every wheel; wanted a declared range for a state (e.g. `w1 0..5 wrap`).
- No way to ask GFL the designer questions: no search/BFS (shortest), no reachable-set count, no sequence-equivalence check, no reachability query. `rules run` only replays sequences I already chose, so all four answers were worked out by hand (moves add vectors mod 6; reachable = even-sum positions = 108; shortest by solving x+z=3, x+y=4, y+z=5 mod 6), then I only spot-checked the 6-move win (a,b,b,b,c,c) and a^6 wrap with `rules run`.
- `rules run` gives no way to start from a non-start position, so "same from every reachable position" could only be argued (moves are translations, so they commute), not tested.
- The picture form is required even though nothing here is visual; had to add a throwaway sphere.
