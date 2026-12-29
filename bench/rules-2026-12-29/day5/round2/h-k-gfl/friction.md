# Friction

- Traces never got past n=6, so the wrap at 12 was invisible until a probe of i^30; 40-move random runs barely touch the top of the counter.
- A probe over 30 moves is rejected with a raw stack trace (Error ... at rulesCommand ...) instead of a one-line message; it did not count as a probe, but I had to check probes.log to be sure.
- `gaps` only lists untried (position, move) pairs of *my* model's 12 positions, so it cannot reveal hidden state my model lacks (e.g. a reset counter or move-count threshold); I covered that only by mixed probes, never past 30 moves.
- Unsure: whether anything changes deep into a 200-move run (e.g. after many resets or wraps). Probes reached 20 resets in a row, 10 resets interleaved, two wraps and a reset just after a wrap, all consistent with plain "i: n+1 mod 12, r: n=0"; I decided no hidden state by Occam since 325/325 moves matched.
- Probe cap of 30 moves makes it impossible to test behaviour that only appears after e.g. move 100, which the graded 200-move runs do reach.
