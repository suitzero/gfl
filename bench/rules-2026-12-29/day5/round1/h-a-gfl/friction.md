# Friction

- `probe --moves a^3,b^27` fails with "Not a move: a^3 b^27": task.md says `r^12` works "on the command line", but probe does not accept it; I had to spell out 30 moves by hand. (The failed calls were not counted or logged, which was good.)
- The error message shows the commas turned into spaces, which hid whether the comma split or the `^` was the problem.
- Unsure: traces only cover 40 moves per run, so a rule that changes after long play (a counter, a phase) could hide; I spent 2 probes on 30-move runs (b repeated with x=3, a repeated 30 times) and saw plain mod-5 behaviour, so I kept the simplest rule.
- Unsure: nothing in the traces rules out hidden state that never shows in x or y; with 180/180 matching and the rule reading cleanly as a=x+1, b=y+x (mod 5), I did not hunt further.
- Wanted: a way for `fit` to report the token length that grading uses, so I could compare two equivalent spellings without guessing.
