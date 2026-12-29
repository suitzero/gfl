# Friction (Tower of Hanoi, 12 discs, GFL)

- Biggest: the default 300000-position search limit is below the 3^12 = 531441 positions, so shortest/reachable/reach came back "none"/"300000 or more"/"unknown" and three `same` pairs came back "true?". I had to rerun everything with `--limit 1000000` (I had to know the state count in advance to pick the limit); the tool did not suggest the needed limit.
- The `structure` report said "moves only copy values and compare them with 1 2 3" yet the any-size proof did not apply (it stopped at 200000 patterns, "no group"), so nothing was proved symbolically; every answer is an exhaustive count. Hanoi's recursive structure (shortest = 2^n-1, reachable = 3^n) is not something the language can state or exploit.
- `ask shortest` and `ask reach` print the full witness path (4095 moves) on one line with no option to print only the length; I had to cut the output by hand to read it.
- No "top of a stack" notion: I encoded each peg's top as `(min k :for k 1 12 :where (= d<k> p) :else 13)` and used the sentinel 13 for "empty" so one `<` guard covers both "a empty" and "b's top smaller". Worked, but the sentinel is a trick, not the rule as stated.
- Writing to a computed name `d<top<a>>` worked, but nothing in task.md said a let name could be used inside `<...>` in an assignment target; I had to try it and confirm with `play`.
- Each exhaustive `same`/`laws` run re-explored all 531441 positions (~17 s per pair, 50 s for three); no caching of the reachable set between commands or pairs.
- I wanted to write the move family as "for every ordered pair a != b" directly; had to write `:for a 1 3 b 1 3 :where (!= a b)` (minor).
