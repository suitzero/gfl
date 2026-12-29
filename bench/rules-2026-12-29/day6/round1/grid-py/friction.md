# Friction

- The token counter is undocumented, and "layout is free" is not true: removing spaces took the same rules from 46 to 43 tokens, `(p ^ -~(x))` beat `(p ^ (x)+1)` with spaces but lost to it without them, and `262144` counts as 2 tokens while `64` counts as 1. I worked out the counting rules by trial and error, about 60 measured variants.
- The tool can't print the token split, so the only way to golf was to change one thing, rerun the whole BFS (~0.7 s) and compare totals.
- The tool always prints the full shortest solution (262,143 move names) and has no option to leave it out, so I had to grep around it every run.
- "No number above 9" only checks the digits: `8**6` writes 262,144 for 3 tokens. A disguised counter, `move=lambda p,m:(m-p)%8**6` (two reflections of Z_262144), reaches the same depth in 36 tokens (score 7282). The tool can't tell that "depth from a large constant" from a real puzzle. I didn't submit it.
- The tool can't check the theme. My 42-token version (Chinese rings in reading order on the same board) is 2D only on paper. Making the rule really use both dimensions (flipping a lamp and the lamp below it) cost 2 tokens, about 4.5% of the score.
- In Python a real 2D board (a tuple of rows, indexing, bounds checks) costs many tokens, so cheap rules push you toward an int bitmask where the board only exists in the comments.
- The 300,000-position cap sits awkwardly above 2^18 = 262,144: binary boards can't use the last 13%. Non-power-of-two moduli gave deeper chains (e.g. 280,575 with `%6**6*9`), but the far endpoint was an ugly number that costs more tokens to write as the goal than the extra depth is worth.
- `start` must be a callable, so `start=lambda:0` costs 2 more tokens than the hack `start=int`. Likewise `won=(X).__eq__` beats `lambda p:p==X`. Golfing rewards obscure Python idioms over clear rules.
- Only node is allowed as an outside program, so my variant search had to shell out to node once per candidate. My own brute-force search of constants ran past the 2-minute foreground limit and had to run in the background.
