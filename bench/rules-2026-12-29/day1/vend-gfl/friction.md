# Friction (vending machine in GFL)

- No local binding in `step`: the "can buy" test `(and A (>= credit 15) (> stock 0))` had to be written three times (credit, stock, won) instead of naming it once (e.g. `(let buy ...)`).
- `won` must hold the value *after* the move, but step only sees current values, so I had to recompute the next stock inside won's rule (`(= (- stock 1) 0)` vs `(= stock 0)`) instead of writing `won (= stock' 0)` or a derived/computed name.
- No way to declare a derived observable (won = stock is 0) separately from state; it had to be a state with its own duplicated update rule.
- Moves are encoded as held buttons; I wanted to write `move n: credit += 5` per move, but had to fold all moves into each name's rule with `(* 5 L) (* 10 R)` and nested `if U ...`, and keep the button mapping in a separate moves.json.
- The cap "never above 30" is a per-variable invariant; I had to remember to wrap the add with `(min 30 ...)` instead of declaring a range for credit.
- Nothing in the gfl command answers the designer questions: no search/BFS for shortest, no reachable-state count, no sequence-equivalence check, no reachability query. `rules run` only replays one sequence, so all four answers were worked out by hand reasoning (used `rules run` only to replay the 13-move win and the `p r` vs `r p` counterexample from credit=15, stock=5).
- Proving `same` pairs true needs "for every reachable position", which a single replay from the start can't show; I could only spot-check from positions I could reach with a prefix.
- Mandatory picture form (`sphere`) is noise for a rules-only cart.
