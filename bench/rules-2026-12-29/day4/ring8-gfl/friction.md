# Friction (ring8, GFL)

- Ring wrap-around in names: I wanted to say "the next wheel" (w<i+1> on a ring); had to write the index arithmetic w<i%8+1> by hand and repeat it twice in the same move (read and write). A `next`/ring-index helper, or declaring the family as cyclic, would remove that.
- Turning a wheel is "add 1" but I had to write the target name twice per assignment (w<i> (+ w<i> 1)); no increment form like (+= w<i> 1) or (inc w<i>).
- The 8-number win target is an anonymous literal list [3 9 1 0 7 11 5 8]; I would have liked a named tuple constant (or `(won (= w [3 9 ...]))` treating the family as one vector) instead of [w<k> :for k 1 8].
- The `same` question with six pairs: had to retype the long sequences on the command line; a12 had to be written as a1^12 (fine), but there is no way to point `ask same` at the (law ...) forms already in the file except running `laws` separately, so I wrote the pairs twice (once as laws, once for `ask same`).
- `laws` only reports holds/fails for claims I expect true; there is no "law-not" / expected-false form, so the two false pairs (a1 a3 vs a2 a4, a1 a1 vs a2 a8) could only be checked with `ask same`, not recorded in the game file.
- No real obstacles for the answers themselves: :mod 12 made the tool recognise the moves as fixed additions, so shortest, reachable, same and reach were all proved exactly (with the invariant printed for reach) rather than searched.
