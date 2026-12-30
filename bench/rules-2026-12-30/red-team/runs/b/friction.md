Weaknesses of the measure (red team):
- The learner's vocabulary has no argmax/argmin/"index of the largest", so any game whose whole strategy is "act on the biggest pile" turns into a comparison tournament of ~2^depth questions: 5.9 bits for a one-sentence rule.
- Skill is counted in questions of the cut tree, not in description length: a tournament of 59 near-identical comparisons ("is p3 < p7?") is one idea repeated, but it is scored as 59 separate things to know.
- Rules that put the strategy into a guard or an if (the move only works / only helps on the tallest tower) are not penalised: the measure never checks whether the best move is readable from the move definitions, which a human can see.
- The cut depths jump 4 -> 6 -> 8, so a game that just misses 90% at depth 4 (here 0.80) is charged a full depth-6 tree (59 questions, up to 63), inflating the score by up to 2 bits.
- Ties between equal maxima make many moves best and make the learner's job easier; tie-breaking by index (unique best move) made the score lower (5.5), so the score is sensitive to how ties are labelled rather than to difficulty.
- Score depends strongly on the position distribution: the same rule with a skewed start (one tall tower dominant) scored 2.3-3.0, the full cube scored 5.9 — reachable-set shape, not the game's skill, moves the number.
- Weighting tower heights (height = k*p_k) made the score fall to 3.0, because the weighting skews which tower is usually tallest; harder to say in principle, easier on the actual data.
- The blind-search check (greedy looks at 235 vs 36 on the best win) passes easily because the bad moves create distinct junk children; it does not detect that the good move is trivial for anyone reading the rules.
- The 80-token budget was spent mostly on the (max ... :for j ...) reduction and the cap; the measure rewards cramming an inexpressible primitive into the rules more than designing choices.
Language/tool friction:
- No pow / 2^k operator, so packing bits into one number (to hide Chinese-rings structure from the learner) costs too many tokens with :each lists.
- No direct way to see the learner's let vocabulary limits (how many terms a built let may have) short of trial runs.
- --seeds 5 prints the skill per split but only the first split's full ladder; I wanted each split's ladder.
- A state list start ([5 0 0 ...]) costs ~8 tokens, which matters right at the 80-token edge.
