# Friction

- Moves l/r: cell 2 (and 5) is touched by two neighbor pairs, so I could not write "swap pair (k,k+1) when blank is at k+1" as a family; a move can assign a name only once, so I had to write per-cell `cond` expressions for all three cells of a row instead of one swap rule.
- No way to say "swap two cells if one is 0" — every move is written as pairs of mirrored `(if (= t<x> 0) ... ...)` assignments, repeated 4 times with small changes.
- No "position of the blank" or index lookup (t<b> where b is a computed value); with it each move would be one line (b -> b-3 etc.). Instead the blank's position is implicit in every guard.
- Row/column structure: wanted (state t<r><c>) with a 2D board and moves over neighbors; used flat t1..t6 (required names) and `t<3*r+1>` arithmetic in names instead.
- `won` needed a six-term `(and (= t1 1) ...)`; wanted a compact board-literal comparison like `(= (t1 .. t6) (1 2 3 4 5 0))`.
- Initial state had to be written as six name/value pairs; no way to give the board as a list "4 1 3 / 0 2 5".
- Loop variable `r` has the same name as move `r`; it worked, but nothing told me whether that shadowing is allowed.
- `ask same` has to be called once per pair (6 calls); no batch form taking several pairs.
