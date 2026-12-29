# friction

- Traces never went above 10, so the upper bound was invisible from them; spent 1 probe (u^30) to find the cap at 15.
- Probes are capped at 30 moves while graded runs are 200; I cannot check for anything that changes only after move 30 (e.g. a move-count-dependent rule), so I assumed none exists.
- Could not tell from traces whether hitting the floor/cap stores hidden "debt"/"excess"; the traces (d d d then u -> 1) settled the floor, and probe 2 (u^20 then d) settled the cap: no hidden counter.
- `gaps` reports only (position, move) pairs of *my* model, so it cannot reveal hidden state the model lacks; extra probe 3 (oscillation at the cap) was a judgement call.
- No way to compare token counts of two variants without writing a second file and running `fit` on each (tried a guard-based version: 31 tokens vs 29 for min/max).
- Minor: no clamp operator, so a bounded counter needs (min 15 (+ level 1)) / (max 0 (- level 1)).
