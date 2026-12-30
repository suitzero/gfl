# Why the measure fails on "dial" (score 7.994 for a one-sentence game)

- The right move is b<v>, where v = sum of 2^j * c<j>, a weighted sum of eight cells. Nothing in the rules writes that sum. The learner's own lets (pairwise sums, differences, products, remainders, counts) never build it, and a leaf can only point at a move by a*value+b with |a| <= 2 on a value it already has. So the tree has to find every bit separately. That takes a complete depth-8 tree with 256 leaves, and each leaf is worth 1/256 of the gain. Gain rises only linearly with leaves (depth 6 = 0.25, depth 8 = 1.00), so the 90% cut is always the full depth-8 tree, which hits the 8-bit ceiling.
- Looking one move ahead doesn't help either. b<k> changes only the dial, so no value rises or falls when the right member is pressed. The payoff shows only after the next move (go). Splitting "set" from "act" with a holding register defeats any one-step check. A two-step version ("the first member after which move X raises won") would catch it, and so would letting the learner build place-value sums (sum of 2^j * cell, or another base) as a let and point a leaf at it.
- Cap: any game whose label is a lookup over 8 independent bits scores the maximum. The ladder stops at depth 8, so the measure can't tell "8 bits of real skill" from "read a binary number".

# Other weaknesses I saw
- Indirection hidden in a loop. In a "cursor" game (sel<k> sets a = k; fire flips c<k> only where k = a, written as (for k 1 n c<k> (xor c<k> (= k a)))), the trick is "fire if the selected lamp is lit, else select a lit lamp". It scored 4.5 bits (n = 13). The learner can't read c<a> on positions that aren't a permutation, and the loop body gives it no usable expression. If the move wrote c<a> directly, the learner would get it in one question.
- The greedy splitter misses interactions where neither value helps alone: splitting on a, then on c<a>, gains nothing at the first step. A tree of about 2n questions would play the cursor game perfectly, yet the learner stalled at a gain of about 0.3. The score then depends on that flattening curve, so it is noisy across splits (4.1 to 5.5).
- Symmetry merging works as intended. A ring cursor (next/prev with :mod) merged 90% of positions by rotation, and a line cursor with relative moves was learnt almost perfectly (gain 1.00 at depth 4), so neither one fooled the measure.

# Tool friction
- (state c<k> ... a 1) is rejected: a plain name needs its own (state ...) form. That cost tokens.
- :each inside a move family together with :for costs many tokens. Numeric name parts (s<k><v>) are cheaper but can be ambiguous (s1 then 11 vs s11 then 1); I had to check by hand that no names collided.
