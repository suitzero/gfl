# friction

- No real friction from Python itself; the rules fit in three short functions.
- My first read of the traces lined each move up with the observation before it (off by one), so `t` seemed to move pos. A small script that printed each move next to the change it caused fixed this. The trace format (observed has one more entry than moves) is easy to misalign.
- Unsure whether hitting a wall bounces (flips direction) or just clamps. The traces settle it: after f at 4 then t, the next f goes down to 3, so it clamps without flipping. f at 0 then t then f goes up the same way.
- Unsure whether the bounds are fixed at 0..4 or depend on something. Every run and the all-f probe stop at exactly 4 and never go below 0, so I took them as fixed. This is not checked against longer or different hidden runs.
- Unsure whether t does anything besides flip direction, such as a hidden counter. 30 t's in a row never changed pos, and odd/even runs of t flipped direction exactly as expected, so I took t as a pure flip.
- The fit tool only reports how many moves match. It has no option to show which move first goes wrong, which would have sped up debugging if anything had failed.
- I don't know how the grader counts tokens, so I didn't try to shorten the code further.
