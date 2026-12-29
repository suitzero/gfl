# Friction writing the robot game in GFL

- No let/define inside `step`: the four "forward is blocked" tests (north/south/east/west) had to be pasted inline, and each one twice (once in x/y, once again in won).
- `won` must hold the value *after* the move, but step only sees current values, so I had to recompute the whole next-x and next-y expressions inside `won` instead of writing `(and (= x' 3) (= y' 3))`. A way to refer to the next value (or a derived/computed name) would remove ~half the cart.
- No way to declare walls as data (a list of cell pairs); I had to hand-translate 7 wall pairs into per-direction boolean conditions (e.g. "east blocked if x=2 and y<2, or x=1 and y>1, ...") — error-prone and unreadable against the spec.
- No table/lookup for heading -> (dx, dy); wrote it as separate `(and U (= h 1) ...)` / `(- (and U (= h 3) ...))` terms per axis.
- Turning needed `(mod (+ h 4 R (- L)) 4)` with a +4 guard because I wasn't sure mod handles negatives; a documented mod sign rule or a wrap op would help.
- Move name `f` collides with the built-in frame number `f` inside step; harmless here only because moves map to buttons, but confusing.
- The gfl command only simulates given move lists; there is no search/BFS, reachability count or sequence-equivalence check, so shortest (9), reachable (56), same[] and canReach were all worked out by hand reasoning, not by the tool.
- To check a candidate path I had to type the move list by hand and read the table; no "find a sequence that reaches won" query.
