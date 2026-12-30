# Friction

- The 80-token limit dominates design: a ring move written with built names like v<(k+j)%7> costs about 8 tokens per mention, so a two-cell flow move (one cell down, neighbour up, with a guard) already took ~50 tokens, and my first three drafts (water tanks, rotary 2x2 switches, ring flow) were 137-141 tokens before I could judge them.
- No way to write a move's update for a whole neighbourhood once and reuse it: I wanted (let (nb k j) ...) usable on the left of an assignment, or a "same as move X but with +3" form, instead of repeating v<(k+j)%7> on both sides.
- A start position given as a list ([1 2 3 0 2 1 3]) costs a token per number; I used the loop variable (state v<k> k) only to save tokens, not because it was the start I wanted.
- Won positions written as an explicit list (= [x<r><c> ...] [0 1 0 ...]) cost ~25 tokens; there is no cheap "won when the board equals this named pattern" form.
- Move names built from a negative loop value come out as t1-1, t3-1; `rules play --moves t0<-1>` is rejected and it took a guess to know the name to type.
- `rules depth` on a 65,536-position version ran past two minutes with no progress output; a progress line or an estimate of time from the position count would have told me whether to wait.
- The score varies a lot between splits on small games (3.81 / 3.91 / 4.09 / 6.44 / 3.91 for one draft), so comparing two drafts needed several runs or more seeds to trust a difference.
- No tool says which positions/moves the ladder's 90% cut gets wrong at each depth; --wrong shows only the final scoring rule, so I could not see which kind of knowledge the deeper questions were buying.
- I wanted a cheap way to state a move family over both signs (+1 and -1) without the s -1 1 :where s workaround.
