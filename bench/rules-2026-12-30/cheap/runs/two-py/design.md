A dial of 299,993 notches (prime) with two levers, x→2x and x→3x+1 (mod 299,993); turn it from notch 1 to notch 208,978 (18 moves).
The two affine maps scramble the dial like a random expander: every notch is a distinct position, almost nothing is off-limits, the numeric distance to the target says nothing about move distance, and the target sits deep (depth 18 of 22, in the far part of the BFS layer), so every blind search visits ~60–80% of the 300k notches.
Score 9699.3 (BFS 198,127, DFS 184,287 avg, greedy 234,843, best win 19 positions; 64 tokens).
