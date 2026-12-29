# Friction (lights9 in GFL)

- Start position: I wanted "these 43 cells are lit, the rest 0". No set/literal syntax for a family's initial values, so I encoded the cell name as a number and wrote `(state c<r><k> (in (+ (* 10 r) k) 11 12 14 ...) :for r 1 9 k 1 9)`. Docs don't say a state's initial value may be an expression over loop vars; I guessed and it worked.
- Neighbours: no grid/adjacency helper ("this cell and its up/down/left/right that exist"). I wrote an inner `(for i 1 9 j 1 9 :where (<= (+ (abs (- i r)) (abs (- j k))) 1) ...)` — scanning all 81 cells per move with a Manhattan-distance filter just to get 3-5 neighbours and handle the edges.
- Toggle: no "flip"/`x ^= 1` assignment; wrote `c<i><j> (- 1 c<i><j>)` and repeated the name on both sides.
- Loop var vs. name prefix: the task names the column `c`, same letter as the state prefix `c<r><c>`. Unclear whether `c<r><c>` with a loop var `c` parses, so I renamed the column variable to `k` to be safe.
- canReach: `ask reach` wants every name spelled out (`c11=1 c12=0 ... c99=0`, 81 terms). No family form like `c<r><k>=0 :for ...` or "all others 0", and no tuple form on the command line. I built the argument string with a shell `printf` loop rather than type 81 terms by hand (shell, not GFL).
- `same` pairs: had to retype all six long sequences into one quoted string; no way to point `ask same` at a file or reuse laws already in game.gfl without also editing the game.
- `structure` prints "labels: no (a move assigns (- ...) ...)" before "shifts: ... modulo 2", which first read like a failure; it was fine (the shift/mod-2 proof path was taken).
- reachable: tool prints a bare 22-digit number; I had to remember to quote it as a JSON string myself (2^73, matching 81 cells minus an 8-dim null space).
- shortest: the answer says "smallest count over every way the moves can add up", but not how many alternatives (null-space combinations) it compared, so I checked the 21-move line with `play` (ends won=1) rather than take the minimality on faith.
