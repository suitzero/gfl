# Friction (GFL cart for 4x4 lights out)

- No way to name a sub-expression inside step (no let / local def): the move decoder `(and A (<= (+ (abs (- (+ U (* 2 D)) i)) (abs (- (+ L (* 2 R)) j))) 1))` is pasted 32 times, with only i and j changing.
- No grid/array state or loop over cells: wanted "for each r,c: c[r][c] flips if move is within distance 1"; had to write 16 near-identical rules by hand.
- `won` must be right in the same frame as the move, but step only sees current values, so won had to re-derive all 16 next-light expressions (a second full copy) instead of just saying "all c are 0".
- No xor / bool flip: wrote `(abs (- c flip))` to toggle a 0/1 light.
- No way to declare "this state is derived from others" (a computed/view name), which would fix the won lag cleanly.
- Moves had to be encoded as button bitmasks (A + U/D as row bits + L/R as column bits) since there are only 5 buttons for 16 moves; no named actions or move parameters.
- No user functions, so the "neighbours of (r,c)" idea can't be written once and reused.
- The language/CLI has no search: `rules run` only plays given sequences, so shortest, reachable, same and canReach could not be computed in GFL. I worked them out by hand (GF(2) linear algebra: 4x4 toggle matrix has 4-dim kernel, so 2^12 = 4096 reachable; kernel vectors from light-chasing; a 3-move solution found by chasing and 2 moves ruled out by counting) and used `rules run` only to confirm specific sequences (t21 t42 t44 wins; the "same" pair 6 sequence returns to start; pair 4 does not).
- No equality/compare-two-runs tool for the "same" questions; had to eyeball two printed tables, and "from every reachable position" can't be checked at all, only argued.
