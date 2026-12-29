# friction

- Probes are capped at 30 moves from the start, but grading uses 200-move runs; nothing past move 40 (traces) can be checked, so a slow hidden clock (e.g. something changing after 50+ moves) would be invisible. I assumed none.
- The hidden counter (moves so far mod 3) had to be guessed from the pattern of a-increments (0/1/2); no tool helps propose hidden state, I hand-traced run 2 to see that b also advances it.
- x wraps at 7 is seen only through a few wraps (6+1=0, 6+2=1); the traces never show a value at 7 or above, so mod 7 rather than some other reset rule rests on those few steps.
- Unsure whether the hidden counter is "moves mod 3" or a counter that both moves advance by different steps; traces plus 6 probes (a^30, b^29 a, alternations, aab/bba patterns) all fit "both +1", so I kept that.
- :mod applies to every name in one (state ...) form, so x (mod 7) and y (mod 3) need two separate state forms — a few extra tokens.
- `fit` reports only the first mismatch; fine here, but for a wrong guess a per-run mismatch count would have been quicker to read.
