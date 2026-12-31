Four counters start at 15; each move subtracts 1, 2, 4 or 8 from a live counter (going below 0 kills it), and you win when any counter hits exactly 0.
A skilled player only has to see the counters in binary: a counter needs exactly as many moves as it has 1 bits, and subtracting a power that is not one of its bits never helps.
Score 6.807 (splits 5.64 6.81 5.58 6.91 6.89); rule: "take a 1 bit off the live counter with the fewest 1 bits" (confirmed perfect with `rules rule`, 231855 of 231855 positions).
