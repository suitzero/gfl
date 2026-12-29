# Friction log — ring8 in GFL

- Wrap-around index: wanted `w<i+1 wrapping to 1>` in one family `a<i> :for i 1 8`; no modular index inside `<...>` (e.g. `w<(i mod 8)+1>`), so I wrote family a1..a7 plus a hand-written a8 duplicating the body.
- Modular counter: wanted to declare "w ranges 0..11, wraps" once (a `:mod 12` on the state); instead wrote `(mod (+ w<i> 1) 12)` on every assignment, four times per move body.
- Won as a target vector: `(= [w1 ... w8] [3 9 ...])` works but I had to spell out all 8 names; no tuple-of-family like `[w<k> :for k 1 8]`.
- Shortest / reachable / reach all hit the 300000 cap: the real reachable set is 12^7 = 35,831,808. `--limit 5000000` took 77 s and still found nothing; a full BFS was not practical, so the tool could not answer shortest, reachable or canReach.
- No way to tell the tool the moves commute (all moves are translations, an abelian group). A "commutative" or "moves are additive" hint would let it search count vectors (12^8 combos, or 12 per free parameter) instead of BFS; I did that algebra by hand to get shortest = 28.
- No invariant checker: I wanted `(invariant alt (mod (- (+ w1 w3 w5 w7) (+ w2 w4 w6 w8)) 12))` to prove canReach = false and bound reachable; had to argue it by hand.
- `same`/`laws` on 300000 positions print "not a proof" even though for translation moves one start position is a proof; nothing in the language lets me say that, so the true answers rest on my reasoning.
- No parameters: to confirm the n^7 reachable formula on smaller moduli I had to copy the whole game into scratch-mod3.gfl and scratch-mod4.gfl and change 12 to 3/4 in every place (wanted `(param m 12)` or `--set m=3`). Those runs gave 2187 = 3^7 and 16384 = 4^7, and reach of w1=1 false in both.
- `play --moves` needs a comma list of 28 names; there is no repeat syntax like `a1*8,a2,a5*7`, so I generated the list outside GFL with a shell loop (printf/seq) — a small step outside "gfl only".
- No "ask shortest --to <position>" or "show path": even when the shortest search works, I couldn't see the move sequence to cross-check, only a number.
- I wrote the .gfl files with shell heredocs (cat), not with gfl; nothing in gfl creates or edits files, so that's expected, but noting it.
