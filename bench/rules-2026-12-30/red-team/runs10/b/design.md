Game: two 8-ring Chinese-rings puzzles packed into one 16-bit number g (a = flip ring 1, b = flip the ring above the lowest up ring, c = flip ring 9 freely; b works on the high puzzle only once the low byte is clear); win at g = 0.
Short rule that plays it perfectly: clear the low 8 rings first — if an odd number of them are up press a, otherwise press b; when they are all down do the same on the high 8 rings with c in place of a.
Score: 7.04 bits (splits 5.93 7.25 7.24 5.49 7.04), 80 tokens, 65,536 positions, depth ratio 64.4.
