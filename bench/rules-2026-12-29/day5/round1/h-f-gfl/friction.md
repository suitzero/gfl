# friction

- No real friction from the language here: a clamp is (max 0 (min 4 ...)) and a turn is (- d); the game fit in three forms.
- No built-in clamp/saturating operator; nesting max/min costs a few tokens. :mod wraps, but nothing saturates.
- Traces never show pos outside 0..4. I took 4 as a hard upper wall (pos stuck at 4 for up to 5 f's in a row), not a bounce; one probe of 8 f's against each wall confirmed staying put, with direction kept.
- Unsure whether hitting a wall changes the hidden direction; the traces and my probe (t after a wall, then f moves away) show it does not, so d only flips on t.
- Unsure whether d could have more than two values (e.g. a 0/stop state or speed); every t in traces flips parity cleanly, so I kept d = +1/-1.
- fit reports only a match count; when everything matches there is no hint of what unseen behaviour (e.g. bounds that depend on something) might still differ, so I spent one probe on long wall pushes to check.
- I could not see how tokens are counted, so I picked the shortest form I could think of (d as +1/-1 with (- d) rather than a 0/1 flag with (if ...)).
