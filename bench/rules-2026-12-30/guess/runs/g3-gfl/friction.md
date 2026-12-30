# Friction

- Game 2's answer has no closed form in the allowed operators (the natural one needs sqrt(3)); I had to use `guess`'s generating-function digit trick, which is correct but unreadable. A "recurrence" answer type, or sqrt/round in the formula language, would be cleaner.
- `guess` printed its whole-number formula with `(B := ...)`, which the answers format does not list; I had to inline B by hand (`B**n` -> `8**(n*(n+1))`) and re-run `sweep --expect` to make sure I hadn't broken it.
- Checking the formula at n=14..30 needed a separate `sweep ... --limit 10` run just to print formula values; `sweep` shows "shortest none?" there, which reads like an error rather than "search skipped".
- `shortest` for game 2 is plain search (3^n positions), so exact answers stop around n=12 (needed `--limit 600000`); the values at 14..30 rest on the fitted recurrence, not on a proof from the tool.
- `rules structure` said game 2 is "rearrangements" but then "every value is special, so plain search" — the proof-for-any-size path does not help Tower-of-Hanoi-style games with a min-over-family let.
- Writing "the wheel two places on" needed `w<(i+1)%n+1>`; the off-by-one between 1-based names and % is easy to get wrong (I checked it with `play`). A 1-based wrap helper would help.
- To name the three Hanoi moves I needed the `(move <mv> :each [mv f t] ...)` trick; fine once known, but `<mv>` as a whole name is not obvious.
