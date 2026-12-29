# Friction

- The traces never show `open` change (all 0 across 120 moves), so they alone can't tell you what `open` depends on; I listed the 9 (a,b,c) combos the traces never reach and visited all of them in one probe. It turned on at (2,3,1).
- I wasn't sure if `open` depends on the state or on the route there, so I reached (2,3,1) by z (probe 1), by x (probe 2) and by y (probe 3). All three opened it, so I treated it as depending on the state.
- I wasn't sure if `open` latches or if some other combo closes it again. I used three probes (3-5), each opening and then walking a greedy cover path, to visit all 64 states while open. It never closed, so I wrote it as a latch. Things I didn't test: repeat visits in a particular order, and very long histories beyond 30 moves.
- The 30-move probe cap made me split the 64-state cover across three probes, each spending 6 moves re-opening first. A probe that could start from a given state, or a longer cap, would have saved probes.
- My first probe was 33 moves. The CLI rejected it without counting it, but `x^5` and `(x y z)^3` shorthand make it easy to go over the cap without noticing; a dry-run length check would help.
- `fit` prints only the token count, not what each construct costs, so trimming tokens (e.g. `'a b c open'.split()` vs a list literal, `[0]*4`) was trial and error.
- To plan the cover probes I wrote a small throwaway Python BFS (deleted afterwards), because the CLI has no coverage tool showing which states a probe has visited.
