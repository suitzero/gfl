# Friction

- task.md doesn't say how rule length is counted in tokens (Python tokenizer? does `3 * (m == 'j')` cost more than `(4 if m == 'j' else 1)`?), so I guessed and picked the slightly shorter-looking form.
- `fit` prints only a match count, no token count, so I can't compare two equally correct versions by the length score.
- Reading the traces as raw JSON was hard; I had to write a small Python one-liner to print move/observation pairs side by side.
- Unsure: whether the state space is exactly 27 (vs. a bigger counter with only base-3 digits shown). The traces wrap past 26 many times and look identical after each wrap, and one 30-j probe (wraps at 120) matched too, so I settled on mod 27.
- Unsure: whether there is any edge behaviour that 120 random moves didn't hit; with only two moves and a 27-state cycle that all three traces covered well, I judged one confirming probe was enough.
- `fit` says "120/120 moves" but each run has 40 moves plus a start state; not clear whether the start observation is checked too.
