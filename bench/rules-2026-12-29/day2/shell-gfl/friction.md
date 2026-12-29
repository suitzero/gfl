# Friction

- The six "same" questions needed six separate `ask same` calls (or six `law` forms); wanted one command that checks a list of pairs, or `laws` to print a machine-readable true/false per law.
- Wrote each pair twice: once as a `(law ...)` in game.gfl and again as quoted strings on the command line; no way to ask `same` by law name.
- `laws` prints "holds/FAILS" and `ask same` prints "true/false" for the same question; two vocabularies to map back to answers.json.
- `won` had to spell out (and (= p1 3) (= p2 2) (= p3 1)); wanted a compact "position equals" form like (is p1 3 p2 2 p3 1), mirroring how `reach` takes "p1=3 p2=2 p3=1".
- A swap is written as two crossed assignments (p1 p2 p2 p1); fine, but a (swap p1 p2) shorthand would say the intent directly.
- No command emits answers.json directly; I copied numbers from five kinds of output by hand.
