# Friction

- `sweep --expect` formulas accept only factorial/fact/pow/gcd/abs/min/max (+ mod, if), not floor/sqrt, even though the game language has floor and sqrt; my first Binet-style check `(floor (+ 0.5 (/ (pow (+ 1 (sqrt 3)) ...))))` was rejected with "Cannot read the formula", and the error did not name which function was missing until I tried a smaller formula.
- `/` in `--expect` errors when the result is not whole and there is no integer division (`//`), so floor(X/D) had to be spelled `(/ (- X (mod X D)) D)`, which repeats X and D.
- No `let` / named sub-expressions inside an `--expect` formula: B = (pow 4 (+ n 1)) had to be pasted 5 times (I built it with shell variables).
- The answer format (Python: `//`, `**`, `if/else`) and the `--expect` format (s-expressions, different function set) differ, so every formula had to be written twice by hand and the two could drift apart.
- Game 2 has a linear recurrence (Q(n) = s(n) - 1, s(k) = 2s(k-1) + 2s(k-2)) but there is no way to state a recurrence as the expected answer; I needed the big-base generating-function trick to get a closed integer form.
- `shortest` for game 2 has no exact/symbolic mode (the guard on the move makes it plain search), so n=12..14 needed `--limit 5000000` and ~4 minutes; n=18, 22, 30 cannot be checked by search at all, only the formula's own value is printed.
- Asking sweep only to print the formula's value at large n (with `--limit 10`) still reports "NO (got none)" and "0 of 4 sizes match", which reads like a failure; a "formula only / no search" option would help.
- `structure` explains why a game is or is not exact, but there is no way to ask it for the group structure itself (e.g. Smith normal form / invariant factors of the move vectors) for game 1, which would have given the reachable-count formula directly instead of deriving it by hand and checking.
