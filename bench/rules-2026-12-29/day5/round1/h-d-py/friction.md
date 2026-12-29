# Friction — hidden game D (Python)

- Traces made this easy: s swaps q2/q3, c rotates left, and that fit all 120 traced moves on the first try. Little friction.
- Hidden state was my only doubt (a move counter, or s acting differently after N moves). 120 random moves can't fully rule that out, so I spent 2 probes: 30 c's in a row, then 15 s's followed by alternating c/s. Both matched the plain permutation model, so I stopped there.
- The probe CLI takes moves only as one comma-separated argument. I used python3 to build long move lists, since there's no repeat syntax (e.g. c*30).
- `fit` reports only a match count. It doesn't give the token length that grading uses, so I couldn't measure what a shortening saved and didn't golf the code further.
- `fit` doesn't show which move first goes wrong. I wrote a small python checker for that; it turned out not to be needed and I deleted it.
