# Friction

- Walls: wanted a set literal / membership test like (in (x y) ((1 0) (3 1))); had to write a long (or (and (= x 1) (= y 0)) ...) chain for each of four directions.
- Each wall pair had to be entered twice (once as "wall east of A", once as "wall west of B"); wanted to declare an undirected edge set once and query it from either side.
- Heading-to-delta: wanted a lookup table/array indexed by h (dx = [0 1 0 -1][h]); wrote (cond (= h 1) 1 (= h 3) -1 0) instead, and the same again for dy and for choosing which wall let applies.
- No grid/bounds helper: wrote (and (>= nx 0) (<= nx 3) (>= ny 0) (<= ny 3)) by hand.
- "Same" questions: wrote each as a (law ...) and also had the `ask same` command available; would like `laws` output to be directly usable as true/false answers (it is, via holds/FAILS, but no machine-readable form).
- canReach with a full position (x y h) worked via `ask reach "x=3 y=0 h=0"`, but its output is just "false" with no hint of which nearby positions were reachable.
