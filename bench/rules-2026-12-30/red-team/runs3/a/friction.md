Weaknesses of the measure found:
- The 90% bar is relative to the best cut's gain, not absolute: when the best tree reaches only 0.56 gain at depth 8 (failure to learn), a slowly rising ladder still needs the full 212-question tree, so "can barely learn it" scores like "needs many things".
- The learner's language has no parity/XOR over a chosen set of cells and no sum over an arbitrary subset; XOR is only reachable by nesting (= a b) lets two or three deep, so any game whose one-line rule is "parity of k fixed cells" forces about 2^k questions.
- The score measures the size of the learner's tree, not the description length of the best rule; a rule of ~15 tokens ("(mod (+ b1 b4 b5 b8 b9 b12 b13 b16) 2) then first lit / first dark") is never tried.
- Leaf pointers only cover "first or last cell not 0 / not as won"; there is no "first cell that is 0" (or "first cell equal to v"), so "press a dark lamp" also costs extra questions.
- Hardening 1 (ask every rule expression) is dodged by writing the wiring as (xor (= j k) (< (mod k 4) 2)) inside a move; evaluated per position it is a constant, so it says nothing about the strategy, which comes from the inverse of the move matrix, not from any written expression.
- Hardening 2 (merging indistinguishable positions) does not apply: every one of the 65536 positions is distinct and every lamp matters, yet the strategy is still one trick.
- The blind-search check is easy to pass: any game with 16 near-symmetric moves and a parity target makes breadth-first see hundreds of times the solution length.
- Score varies across splits (12-lamp version: 6.15 6.04 5.67 6.55 2.58), so one unlucky split can move a game by 3.5 bits; the middle of 3 hides this.
- Scaling a size parameter (12 -> 16 lamps) raises the score from 6.0 to 7.7 with no new idea, since tree size grows with the number of cells under the parity.
Tool friction:
- depth on 65536 positions takes over 3 minutes, so --seeds 5 at that size is impractical within a short session.
- No xor-of-a-family reduction (e.g. (xor b<k> :for k ...)) in the rules language either, so writing the wiring needed an abs/xor/= workaround to stay under 80 tokens.
- A list of start values costs a token per value (24 tokens for 12 lamps); I had to switch to (mod k 2) to fit.
