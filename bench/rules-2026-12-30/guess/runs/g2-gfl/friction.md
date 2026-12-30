# Friction

- `--expect` accepts two syntaxes inconsistently: the prefix form with `mod` worked on skip.gfl, but on oneway.gfl `(mod ...)` failed with "Unknown function mod" (listed functions: factorial fact pow gcd abs min max); I had to switch to infix Python-style `%`/`//` to check the formula.
- `guess --at n=14,18,22,30` misparsed the list: printed "at 18=NaN 22=NaN 30=NaN n=14: ..."; I had to run guess four times with one `--at n=K` each.
- `guess` found no closed form for the one-way Hanoi (needs (1+sqrt3)^n); no integer-exact closed form search, so I built the generating-function / big-base trick by hand and only used the tool to check it.
- No way to just evaluate an expression at a size: to get the formula's value at n=30 I ran `sweep --limit 1000 --expect`, which reports a misleading "NO (got none)" when the search merely stopped at the limit.
- No arithmetic/recurrence evaluator: I computed Q10..Q30 from the recurrence by hand to cross-check the formula values.
- Exact `shortest` beyond n≈12 for the Hanoi game needs a raised `--limit` and a long run (3^n positions); no proof path for non-additive moves.
- Writing "top disc of peg p" needed three near-identical lets (top1/top2/top3) and three near-identical moves; a family over pegs with `:each` for the cyclic pairs would need lets indexed by a loop var, which I didn't find a clean way to express.
