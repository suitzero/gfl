# Friction writing Hanoi in GFL

- No `let` in step: I wanted `a` = source peg and `b` = target peg once; had to paste the same 50-char `(if (and L R) 3 ...)` expression 14 times (tried `(let [a ... b ...] ...)`, got "Expected (operator ...)").
- No helper/derived names that are computed in the same frame: a state for `a`/`b` would lag one frame because step reads current values, so it could not stand in for a local.
- `won` must be true *after* the move, but step only sees pre-move values, so I re-derived disc 1's next peg inline inside `won` (a fourth copy of the d1 rule) and argued by hand that only disc 1 can finish the tower.
- No way to name a move as data (source/target per move): moves are button sets, so I had to decode buttons back into `a`/`b` with nested ifs, and invent L+R for the sixth move.
- No `!=`: wrote `(not (= d1 a))` everywhere.
- No lists/arrays: "top disc of peg a" had to become hand-derived per-disc conditions (disc k moves iff no smaller disc is on a or b) instead of a stack per peg.
- `rules run` starts only from the start state: I could not check the `same` questions from arbitrary reachable positions, only from move prefixes I typed by hand.
- No search/query in the tool: shortest, reachable (27), same, canReach were all worked out by reasoning; rules run only confirmed the 7-move solution and that d1=2 d2=2 d3=1 occurs on it.
