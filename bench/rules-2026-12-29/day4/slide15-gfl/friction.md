# Friction (slide15 in GFL)

- Plain `ask shortest` gave up ("none within 300000 positions"); to get the answer I had to hand-write an admissible heuristic (Manhattan distance) as a let and pass `--guide h`. The language has no built-in notion of "distance to the won position" for permutation puzzles.
- The tool trusts the guide: the answer says "shortest if h never overestimates". Admissibility of my Manhattan let is checked only by my own reasoning (and by hand-computing h=28 at the start against `play`), not by GFL.
- No 2-D state family / grid coordinates: I flattened the board to t1..t16 and recovered row and column with `(floor (/ (- x 1) 4))` and `(mod (- x 1) 4)`, written twice each (for the tile's goal cell and for the current cell) inside the heuristic.
- No integer division operator: had to write `(floor (/ a 4))` for "row of".
- 1-based cell numbers vs 0-based `mod` meant `(- k 1)` offsets everywhere (col let, heuristic); easy to get off by one.
- Initial position: no way to give a family its starting values as a list (wanted `(state t<k> :for k 1 16 :values [10 2 0 6 ...])`), so I spelled out t1 10 t2 2 ... t16 11 by hand.
- Blank cell: no "index of value" operator; wrote `(min k :for k 1 16 :where (= t<k> 0) :else 0)`. Works, but it is a scan idiom rather than saying what I mean.
- Four moves u d l r are the same shape with different offset and guard; I wrote four near-identical lines instead of figuring out whether `:each [m off guard] ...` can name a move family with differing guards (docs only show :each for assignments' names, not guard expressions).
- The guided search ran ~38 s with no progress output; no way to know whether it would finish or how deep it was.
- Things that worked without friction: position-dependent names `t<b-4>`, parallel assignment for the swap, structure/reachable/same/reach all proved exactly (permutation group order and parity invariant reported), sim PASS 1200/1200.
