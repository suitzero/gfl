# Friction

- `rules tokens` gives only per-form totals, so I had to find by trial that a digit name like `c0`/`c17` costs 2 tokens, a template like `c<k-1>` costs more than `c<k>`, and `:else`/`:where` cost 2 each. A per-token breakdown would have saved several runs.
- `(min ...)` errors when empty unless you add `:else`. I needed it only so the move has a value at one or two positions, and it cost 3 tokens.
- There is no short way to say "the index after the first lit ring". The `+1` offset has to go into a template (`c<k-1>` or `c<f+1>`), which costs 2–4 tokens.
- In `:each`, a row value that is a let (`[b f]`) was pasted into the name literally ("Unknown name 'cf'") rather than read. You have to know to write an expression.
- Start values other than 0/1 (I tried `(- k 1)`) quietly doubled the state space, because `(not x)` sends 2→0→1. All the tool said was ">300,000 positions … no won position is reachable", with no hint that one state family takes values it can never take again.
- The wrong-turn check does not enforce the "no corridor" intent. Classic Chinese rings (one long path) passes once one start ring is flipped (33.3%, ahead by 2 positions) and would score 2533. I had to police this myself and submitted the branching version (1702).
- The tool doesn't show the graph's shape (how many moves each position has, or whether the graph is a single path or a cycle). I could only work out "is this a corridor?" on paper.
- `depth` shows the start of one solution but not how often each move is used (here `a` is used once in 131072 moves). Per-move counts would help when checking "every move is used" by design rather than by luck.
- Variants with more branching (a third move "flip the ring after the first unlit one") cut the depth from 131k to 2361. Nothing in the tools helps you see why a variant collapses.
