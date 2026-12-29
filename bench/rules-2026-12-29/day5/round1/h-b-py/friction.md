# friction

- Traces never pushed the floor above 4, so the top limit was unknown; spent probe 1 on 30 x `u` to find it (caps at 4).
- Traces could not rule out hidden state (e.g. door auto-closing after N moves, or a pressed-at-top counter); probe 2 mixed edge cases (u at top, d at bottom, toggles, moves while open) and showed none.
- `fit` gives only a match count; no per-move diff, so on a mismatch I would have had to write my own trace replayer in Python.
- `fit` reports no token count, so I could not measure the length score of my rules directly.
- The probe CLI takes moves as one comma list; generating long lists needed a python one-liner inside $(...).
- Unsure whether moves while the door is open are true no-ops or queue something; no trace or probe showed a delayed effect, so I treat them as no-ops.
