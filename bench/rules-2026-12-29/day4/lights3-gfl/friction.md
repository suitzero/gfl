# Friction (lights3, GFL)

- Start position: wanted to give the 36 start values as a 6x6 grid literal (e.g. `(state c<r><c> :grid [[2 2 0 0 2 1] ...])`); had to write all 36 `name value` pairs by hand, repeating the `c` prefix and row/col digits 36 times.
- Unsure whether `:mod 3` at the end of a multi-pair `(state c11 2 c12 2 ... :mod 3)` applies to every name or only the last; the docs only show it on a `:for` family. Had to run `structure` to confirm ("adds fixed amounts to 36 names, modulo 3").
- Neighbourhood: no notion of "orthogonal neighbours" or "in bounds"; wrote it as a 6x6 inner loop with `:where (<= (+ (abs (- i r)) (abs (- j c))) 1)` that scans all 36 cells per move instead of saying "self and the 4 adjacent cells that exist".
- Equivalent alternative would be `:each` over 5 offsets plus a bounds `:where`, but inner `(for ...)` has no `:each`-with-offsets form documented, so the Manhattan-distance trick was the only compact option.
- Won: wanted `(won (all (= c<i><j> 0) :for i 1 6 j 1 6))`-style wording to be obvious; used `(= (sum ...) 0)`, which only works because values are non-negative — a reader must reason about that.
- canReach: had to type all 36 `cNN=V` pairs on the command line to ask about one lamp; wanted "all others 0" shorthand or a way to reference a position by a named let/tuple.
- `same` pairs: had to retype the six question pairs into the semicolon-separated string; fine, but no way to keep them as laws and get a true/false list without the laws asserting they hold (laws report "holds"/fails but a false claim is reported as a failure, not just an answer).
- reachable: tool printed 150094635296999121 as a bare number; had to notice myself it exceeds 2^53 and must be a JSON string (it equals 3^36, i.e. every position is reachable).
- No real blocker: once `:mod 3` was accepted, every answer came out proved (Hermite normal form / additive reasoning), no search limits hit.
