# Friction (cups12 in GFL)

- Almost none in writing the game: the whole rule set is 5 lines (state family, s, r, q via `(for k 1 11 ...)`, won via a family tuple), and `sim` passed first try.
- r and q are each "rotate the row"; I had to spell out the index shift and the wraparound cell by hand (`(for k 1 11 p<k> p<k+1>) p12 p1`). Wanted a rotate/permutation primitive like `(rotate p 1 12 -1)` or `(cycle p1 p2 ... p12)`; also wrote `q` as a separate move though it is just r inverse (no `(move q (inverse r))`).
- The won target had to be typed as a literal tuple; fine, but there is no way to name a position constant once and reuse it in `won` and in a `reach` query (I retyped the reverse row as `p1=12 p2=11 ...` key=value pairs on the command line, 12 pairs).
- The `reach` query syntax (`"p1=12 p2=11 ..."`) differs from the in-language tuple syntax (`(= [p<k> :for k 1 12] [...])`); no family/tuple shorthand on the command line, so I repeated `pK=` twelve times.
- Self-inflicted slip, but the language invited it: transcribing the 22-token `s r s r ...` sequence I first typed an extra trailing `s`; `(s r)^11` is safer and the tool echoes the expanded sequence, which is what caught it. Wanted the echo to also show the compact form/length (e.g. "22 moves").
- `structure` says "compare them with nothing" although `won` compares p's with constants (it means the moves only); slightly confusing wording, and reachable reports "1 pattern(s) of the special values" without saying what the special values are.
- `shortest` says "breadth-first search" but not how many positions it expanded or whether it is proven optimal; I had to infer from the absence of a limit warning that 14 is exact (rerunning with `--limit 2000000` gave the same answer).
