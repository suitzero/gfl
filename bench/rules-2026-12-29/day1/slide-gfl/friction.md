# Friction writing the 2x3 sliding puzzle in GFL

- No local names in `step`: I wanted `swap14 = (or (and U (= t4 0)) (and D (= t1 0)))` once; I had to paste each of the 7 swap conditions into both cells of the pair (14 copies).
- No arrays/indexing: the board is six unrelated scalars t1..t6, so "the tile next to the blank" can't be written as `board[blank±1]`; every neighbour relation is hand-unrolled per cell.
- No "swap" or "move blank" primitive: a slide is a swap of two cells, but I had to write it as two separate conditional assignments that must agree.
- `won` must hold after the move, but `step` only sees current values, so `won` lags one frame unless I re-derive the next board; I hand-wrote a special-case formula (blank arriving at cell 6 by D or R, or already won and D/R is a no-op) instead of just `(and (= t1 1) ... (= t6 0))` on the next state.
- No way to refer to the next value of a name (e.g. `t1'`) or to compute derived state after the step; that would have made `won` a one-liner.
- `rules run` only replays a given move list: no search, so `shortest`, `reachable`, `same` and `canReach` had to be worked out by hand (Manhattan-distance lower bound, permutation parity, blank-column case analysis). Wanted something like `rules bfs` / `rules reach` / `rules equiv`.
- No way to start `rules run` from a different position, so checking `same` pairs over all reachable positions could only be spot-checked from the start position.
- Booleans are 1/0 numbers; fine, but `and`/`or` with button numbers made it easy to write a dead clause (I briefly had an `(and ... 0)` branch that never fired and nothing warned me).
- The required picture is noise for a rules-only cart; I wrote a dummy `(sphere ...)`.
