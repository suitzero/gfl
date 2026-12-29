# Friction

- Ring rotation: I wanted "p<k> takes p<k+1>, wrapping at 20". The docs describe `%` inside `<...>` only for names that read the position, so I first wrote the wrap by hand: `(for k 1 19 p<k> p<k+1>) p20 p1`, plus the mirror for `l`. A later test showed `(for k 1 20 p<k> p<k%20+1>)` also works (sim PASS), but the docs never say `%` works on plain loop-index names, so I had to find out by trying it.
- The turnstile reversal had to be written as explicit swaps `p1 p4 p2 p3 p3 p2 p4 p1`; there is no "reverse a slice of a family" (e.g. `(reverse p<k> :for k 1 4)`), so a bigger turnstile would mean listing every pair or a `(for k 1 4 p<k> p<5-k>)` trick.
- The win target had to be typed as a 20-number literal tuple; no way to say "the start position, permuted" or to reference the start values.
- `rules ask game.gfl winning` crashed with `RangeError: Maximum call stack size exceeded` (recursive `wins` in gfl.js) on this 20!-state game, instead of reporting a limit; I didn't need it but it's a hard failure, not a graceful "too big".
- Minor: `shortest` said "breadth-first search" without stating it is exact/minimal or how many positions it visited; I re-ran `play` with the found sequence to confirm it actually wins.
- Minor: the reach query needed all 20 `pK=V` pairs typed out on the command line; no shorthand like "start with p1,p2 swapped".
