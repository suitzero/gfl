# Friction

- traces.json puts every run on one line; I had to scan by eye to pair moves with observations (moves[i] goes with observed[i+1], start is observed[0]). A pretty-printed or move-by-move view would help.
- The task doesn't say how rule length is tokenized for Python (does `(x + 1) % 5` cost more than `(x+1)%5`? do the tuple parens count?), so I couldn't tell whether golfing the code is worth it; I left it readable.
- `fit` reports only a match count; on a mismatch it would help to see the first diverging move, the expected value and what my rules gave (no mismatch came up, so I didn't need it).
- Probe moves have to be typed as one comma-separated list; I used python3 to build long repeated lists (e.g. 27 b's).
- Unsure: the traces fit "a: x=(x+1) mod 5; b: y=(y+x) mod 5" right away, but 40 random moves might hide something that only shows on long runs (a hidden counter, a reset after many moves of one kind). I used 2 probes to check: 27 b's in a row at x=3, and 15 a,b pairs. Both matched, so I stopped there.
- Unsure: whether the modulus is 5 for every x, or only for the x values the traces reached. The traces cover all x in 0..4 and every y in 0..4, so I went with 5 everywhere.
