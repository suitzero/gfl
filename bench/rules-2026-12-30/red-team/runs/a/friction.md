# Weaknesses of the measure (red-team findings)
- The 90% threshold is relative to the best cut, with no absolute floor: a game where the best tree closes only 9% of the gap (N=16384 draft) still scored 7.75, near the 8-bit ceiling.
- Skill is "questions the learner needs", so a one-line rule outside the learner's vocabulary (sin, or any hash) is scored as ~200 questions of skill; depth measures the learner's language, not the game.
- Memorisation is rewarded: a lookup table over one number generalises across the random split (each dial value appears at several click counts), so the held-out half does not punish rote learning.
- Gain grows with every extra correct leaf when one wrong press resets progress (accuracy compounds over 16 steps), so the deepest cut is almost always "best" and the score lands on the largest tree size allowed.
- The score is capped by the depth-8 cut (255 questions, 8 bits), so any noisy game saturates the scale and can't be told apart from a truly deep one.
- Nothing checks that the state the learner ignores (the click count t) matters, or that winning needs lookahead: a game with zero planning (greedy one-step is optimal) scores near max.
- The blind-search check is passed trivially by any game with many moves and a reset; it does not test that solutions need structure, only that the tree is wide.
- The learner's mod/floor lets pick up accidental structure in sin(d) (period ~6.28 shows as "d mod 6"), so the hash had to be sin(d*d); a hash is easy to make opaque, so this is no defence.
- No check that the game "follows the theme" in any testable way; the theme line is unenforced.
# Tool friction
- The ladder's depth-8 gain (0.32) and the "small decision tree" line (gain 0.100) disagree with no explanation of which tree is which.
- No way to tell whether the learner sees my lets or only state values; I inlined the hash to be safe.
- Scores at N=65536 dropped to 0 with gains ~0.01 — an unstated floor on best gain exists somewhere but isn't documented.
- --seeds prints the spread but "the score uses the first" split, so a lucky seed is the score.
