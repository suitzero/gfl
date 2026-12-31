# What let it through

- The learner cannot carry a value along the row (a scan/fold). Hanoi's target peg for disk k is t(k-1) = third(d(k), t(k)), which mod 3 is just t(k-1) = -(d(k) + t(k)): an alternating sum of the larger disks mod 3. Its lets combine features pairwise, so a 5-6 term alternating sum mod 3 never forms; the tree memorises the 243/729-entry policy table instead and gets paid for every node.
- Two towers make it learnable-but-large: the product game repeats each tower's configuration hundreds of times (the other tower is natural "noise" that changes distance, so nothing merges), and union of best moves lets the tree pick whichever tower is easier. One big tower (11 disks) scores 0 and one small tower (6 disks) scores 0, so the hole is specifically "short rule that needs a fold" + "enough repetition to memorise".
- The score has no floor on gain: best gains of 0.21-0.50 (the learner never gets near playing well) still produce 6.3-7.2 bits, because the 90% cut is relative to the best learnt tree, and a slowly rising memorisation ladder always cuts at depth 8.
- Fixes: (1) add scan features: for each family, a running value r(k) = f(cell k, r(k+1)) or r(k-1) for f in {+, -, -(a+b), max, min, third/xor-like} mod small m (mod 2, 3, the number of distinct values), read at "the first cell where cell != running value"; (2) build linear forms with +-1 coefficients over a whole family mod m (sum, alternating sum, prefix/suffix sums) rather than pairwise; (3) require an absolute gain floor (e.g. best gain >= 0.7) or scale the score by best gain, so "memorised a table it cannot compress" stops counting as depth; (4) in product games, measure each independent component separately (the tool can detect that moves partition the cells) so repetition from the other component is not free training data.

# Language / tools

- 80 tokens is tight for two towers: tower boundaries cost tokens ((mod k 6) trick); interleaving towers or largest-first numbering cost 2 tokens I did not have.
- No way to check a policy directly: I had to encode my rule as lets (verify2.gfl) and read "gain 1.00 with 0 questions" off the depth run to confirm the rule is optimal; a `rules check-policy game.gfl --move <expr>` would be clearer.
- Move names that are only digits (move <k><p>) are accepted and save a token, but then `--moves 00` fails to parse as a move name.
- No way to pick which split is shown in detail (only split 1 prints its ladder and rule); a --split N flag would help when the median split differs.
- Split-to-split variance is large (6.30-7.23 here, best gain 0.21-0.50) which makes --seeds 1 comparisons of variants unreliable.
