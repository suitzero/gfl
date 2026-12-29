# Friction — hidden game J

- Traces showed only one oddity (n from (4,2) blocked 3 times); I couldn't tell from them whether (4,3) was a wall cell or a one-sided wall on one edge, so I spent probes 1–4 snaking rows and columns to map every edge.
- Probes are capped at 30 moves from the start, so anything that only happens after 30+ moves (a counter, a door that opens late) can't be probed; I relied on the 40-move traces and `sim` passing to rule that out. That's an assumption, not a proof.
- Walls might in principle be one-way; `gaps` was what let me check every reverse direction (probes 5–7) instead of assuming symmetry. Very useful; I had to run it after each probe by hand, though, and I'd have liked it to plan a full covering set of probes up front.
- `fit` only gives a total token count. To see whether `(and y ...)` beat `(> y 0)`, or `:if`+`min` beat an `and`-step, I had to write a whole second file each time. A per-form token breakdown would help.
- The docs don't say what `(and ...)` returns (1, or the last operand's value). My step-by-`(and ...)` trick needs it to be 1; I only know it is because `fit`/`sim` matched (otherwise `s` from y=3 would have dropped by 3).
- The docs don't say outright that `!=` compares tuples whole the way `=` does; it worked, but I had to try it to find out.
- A wall is just an "if blocked, don't move" rule, but GFL has no grid/obstacle notation, so I wrote one hardcoded cell comparison per direction. That's fine for one wall; with many walls it would get messy fast.
