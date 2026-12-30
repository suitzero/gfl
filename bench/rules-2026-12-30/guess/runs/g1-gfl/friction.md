# Friction

- `sweep --expect` takes a different expression language from the .gfl file: my first try in GFL prefix syntax failed ("Unknown function floor"); it wants Python-style infix (`**`, `//`, `gcd`). Nothing in the task text says which; I found out from the error.
- In that GFL-syntax attempt I had to repeat `(pow 4 (+ n 2))` five times; there is no local `let` inside an `--expect` expression (nor in Python style: I wrote `4**(n+2)` five times).
- `guess --at n=14,18,22,30` only predicted n=14 and printed `at 18=NaN 22=NaN 30=NaN`: the comma list is read as separate params, not as values of n. I had to run guess three more times, one size each.
- `guess` found no closed form for the one-way Hanoi (the true one needs sqrt(3) or a big-number trick), only a recurrence; turning the recurrence a(n)=2a(n-1)+2a(n-2)+3 into an integer closed form was manual work outside the tool, with no way to ask the tool to do it.
- No integer square root / no `sqrt` allowed in the answer grammar, so the natural Binet form ((1+√3)^(n+1)-(1-√3)^(n+1))/(2√3)-1 can't be written; I used the polynomial-remainder trick b^(n+1) mod (b²-2b-2) with b=4^(n+2).
- Wrapped ring index needed `w<(i+1)%n+1>` written twice in the move (old value and target); an alias for a built name inside a move would avoid the repetition.
- Hanoi needed three near-identical moves m12/m23/m31; an `:each` family would work but naming the peg pairs plus the wrap made the explicit three lines clearer.
