# Friction

- Reachable count: 12! states is too many to BFS in plain Python, so I had to argue by hand that s=(1 2) and r=12-cycle generate S12 and check that claim by brute force on n<=8 (check_small.py); the language has no way to ask "what group do these moves generate / how big is the orbit".
- Shortest: had to write bidirectional BFS myself and give each move's inverse by hand (inv = {s:s, r:q, q:r}); game.py has no way to declare that moves are invertible or what their inverses are.
- "same" questions: I relied on the outside fact that every move is a fixed permutation of positions (so comparing from the start state is enough); game.py can't say "this move is a position permutation", so nothing checks that shortcut.
- canReach with a restricted move set: had to copy the BFS loop again with 'rq' instead of 'srq'; no built-in "reachable using only these moves".
- Move names and the observed names p1..p12 are plain strings repeated between task.md, game.py and solver code; typos would fail silently (move() raises, but observe keys are unchecked).
- Parsing "-" as the empty sequence and space-split move lists had to be hand-written.
