# Friction

- Saturating add: wanted "credit += 5 capped at 30"; had to write (min 30 (+ credit 5)) and repeat the same cap pattern in both n and d (no named constant/let for the cap 30 or a helper for "add capped").
- Price 15 appears twice in p (guard (>= credit 15) and update (- credit 15)); no way to name a constant without declaring it as a state or a let read from the position.
- Checking the six "same" pairs: each needed its own `ask same` call; no batch form (laws could hold them, but a law reports only pass/fail of a claim, so I had to know which way to claim).
- No `--moves`-style query that prints all reachable positions, so I trusted the `reachable` count (42 = 7 credit values x 6 stock values) without seeing the set.
