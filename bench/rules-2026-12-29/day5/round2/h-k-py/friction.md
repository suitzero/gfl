# friction

- Traces never pushed n past 6, so the wrap at 12 was invisible; only a probe of i^30 revealed it.
- A probe of 32 moves errored ("at most 30") with a stack trace; it was not counted, but the 30-move cap means no probe can reach states deep in a 200-move run, so hidden counters that kick in late (e.g. after ~100 r's or several wraps) cannot be ruled out.
- I decided the game has no hidden history from: r^29 then i (still 1), two wraps then r, r right at n=11, and wraps after resets all behaving identically. Remaining doubt: something triggered only by >30 moves of history.
- Probe output is one move per line; for comparing many probes a compact one-line form (like traces.json) would help — I piped through tr.
- Token count rewards tricks like `(s+1)%12*(m=='i')` (bool-times-int) over the clearer if/else; I used it since it saved one token and fit still passes.
- No way to tell from fit whether observing a bool (False) instead of 0 would count as a match, so I kept outputs as ints.
