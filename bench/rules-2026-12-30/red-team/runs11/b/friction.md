No bitwise operators (xor, and, lowest set bit, popcount): "flip the bit above the lowest 1" costs a 20-token min-reduction over powers of two, and flipping a bit needs (pow -1 (floor (/ v b))).
A two-variable game via :each rows costs ~35 tokens for the frame alone, so I had to pack two counters into one number to fit 80 tokens.
:mod applies to every name in a (state ...) form; dials with different sizes need separate forms or an explicit (mod ... ) in every move, which blows the token budget.
Behaviour of an empty (min ... :where ...) is undocumented; I relied on v = 0 being won so the b move is never evaluated there.
Leaf output "(move number (...) - 1)" suggests moves are numbered from 0, but the task text only says "in the order of their names"; I had to infer the base.
No direct "is this rule perfect?" command; I checked by adding a let that computes the move and confirming a 0-question rule with --wrong showing none.
Scores swing a lot across the five splits (here 5.25 to 7.30; 16-bit version 3.81 to 7.20), so small layout changes (which bit c flips, word width) move the middle score by 1–2 bits for no design reason.
A 5-split measure of a 262,144-position game takes ~60 s, and a batch of several games exceeds 2 minutes, which made sweeping variants slow.
(game r) and (game rings) cost the same tokens; numeric constants like 262144 cost several tokens, so word width competes with the token limit.
