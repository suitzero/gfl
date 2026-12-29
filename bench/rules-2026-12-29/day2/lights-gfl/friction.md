# Friction

- Initial lit set: wanted `(state c<r><c> 0 :for ...)` then override nine cells (`c11 1 c21 1 ...`); redeclaring is an error ("State 'c11' is named twice"), so I had to fold the set into one `(if (or (= (+ (* 10 r) c) 11) ... ) 1 0)` with nine near-identical clauses.
- No set-membership operator: wanted `(in (+ (* 10 r) c) 11 21 22 31 32 34 41 42 44)` or a literal grid/list like `(state c<r><c> :grid "1000/1100/1101/1101")`; had to write nine `(= ... N)` terms.
- No family-wide reduction: wanted `(sum c<r><c> :for r 1 4 c 1 4)` for won; had to spell out all 16 names `(+ c11 c12 ... c44)` by hand.
- Neighbourhood: wanted "flip self and orthogonal neighbours" as a named shape (e.g. `:near r c` or a `toggle` op); wrote `(for i 1 4 j 1 4 :where (<= (+ (abs (- i r)) (abs (- j c))) 1) ...)`, which scans all 16 cells per move.
- No boolean flip shorthand: wrote `(- 1 c<i><j>)` instead of `(not c<i><j>)`-as-assignment or `(flip c<i><j>)`; works but obscures intent.
- Grid coordinates are glued into names (`c<r><c>`): need `(+ (* 10 r) c)` arithmetic to identify a cell; a native 2-D state (`c[r][c]`) would avoid encoding.
- Questions 3 needed six separate `rules ask ... same` invocations; wanted to batch them (or have `laws` report `holds/false` without me writing each as a law in the file).
- `ask reach` only prints `false` with no reason (e.g. which invariant/parity rules it out), unlike `same` which gives a counterexample.
