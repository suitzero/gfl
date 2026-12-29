# Friction

- won must be true *after* the move, but step only sees current values: I had to re-inline every next-value expression inside won (`(= (if L p2 p1) 3)` etc.) instead of writing `(= p1' 3)` or referring to the step's results. Duplicated logic that can drift.
- No way to name a move: moves are "button L held" inside step, so "move a" appears as a bare `L` test scattered over three rules; I wanted `(move a (swap p1 p2))`.
- No swap / tuple assignment: a swap of two cells is two separate `if` rules, and position 2 (touched by both moves) needed a nested `(if L ... (if R ... ...))`.
- No search/query in the language: shortest, reachable, same and canReach could not be asked of GFL; I worked them out by hand (group of permutations S3) and only spot-checked sequences one at a time with `rules run`.
- Checking "same from every reachable position" needs runs from each start, but `rules run` always starts at the cart's state; I'd have had to edit (state ...) six times, so I relied on reasoning instead.
- Restricting to a subset of moves (canReach with only a) has no expression; reasoned by hand.
- Unused combined inputs (L and R together) silently fall through the nested if order; no way to declare moves are exclusive.
