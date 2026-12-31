Ring of Five: 18 lamps in a circle; button k flips the five lamps k..k+4 around the ring; turn every lamp off (262,144 positions, at most 9 presses, blind search looks at tens of thousands of positions).
A skilled player has to know which buttons belong to the unique press-set of a position, which is a parity over many lamps; no local "press near the first lit lamp" trick works, so the learnt rule gains nothing until depth 6 and keeps improving up to depth 8 (~210 questions).
Score: 7.735 (rules depth game.gfl --round 9; splits 7.74 7.62 7.17 7.73 7.75), 67 tokens.
