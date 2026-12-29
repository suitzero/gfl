# Friction

- `rules probe --moves "c^30"` / `"(s c)^15"` fails with "Not a move", though task.md says repetition works "on the command line"; I had to spell out 30 comma-separated moves. (The failed calls were not counted as probes.)
- Errors from the CLI print a raw JS stack trace (gfl.js line numbers) instead of a one-line message.
- Probes start only from the start position and cap at 30 moves, so states deep in the 24-permutation space are reachable but behaviour that depends on a move counter past 30 (or past 40 in traces) cannot be ruled out.
- Unsure: whether the hidden game has any hidden counter or condition (e.g. s changing after many moves). Traces (120 moves) and 3 long probes (c x30, s x30, (s c) x15 = 210 moves total) all fit "s swaps q2,q3; c rotates left", so I stopped there rather than spend probes hunting an effect with no evidence.
- No way to see a fit diff per move beyond the count; fine here since it matched, but would matter on a mismatch.
