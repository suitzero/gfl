# friction

- Traces only: w never changed lamp, and k toggled it except 4 times; finding that the misses were always the 3rd k in a row took hand-counting k indices — a "show only steps where move X did not change observable Y" view in `traces` would have helped.
- Unsure whether w fully resets the k-run counter or only some w counts do (1 and 3 w's were in traces, 2 w's were not); settled with one probe mixing 2, 4 and 6 w's between k-triples — all reset.
- Unsure whether the skip pattern holds for long k runs (period 3 forever, or a longer hidden counter); settled with a k^30 probe: strict period 3.
- Unsure whether 200-move runs reach anything the 40-move traces don't; `gaps` reported all 12 (position, move) pairs of my 6-state model tried, but it cannot tell me about hidden state my model lacks — residual risk accepted.
- :mod applies to every name in a (state ...) form; I put lamp under :mod 3 just to save a token, which is harmless only because xor keeps lamp in {0,1} — a per-name :mod would read more honestly.
- No tool to minimise token count or show which tokens cost what; tried variants by hand with `fit`.
