# Friction

- BFS for TopSpin blows up past n=10 (11! states); Python has no group-order tool, so I hand-wrote Schreier-Sims (ss.py) to check the formula up to n=20.
- My first Schreier-Sims was wrong (new strong generators were only added at one level) and gave nonsense orders; cost a full rewrite. A library (like sympy's PermutationGroup.order) would have avoided it, but only stdlib was allowed.
- Permutation composition conventions (apply-left-then-right vs. the "new[k] = old[g[k]]" move encoding) had to be reasoned out by hand; no built-in permutation type.
- Fitting the formula was manual: printed n!/count per n and spotted the parity pattern (2*((n/2)!)^2, n!/2) by eye; no symbolic/sequence-fitting help.
- Wrote the move/step/apply-sequence plumbing for the 8 puzzle (sequence parsing, "-" as empty, edge no-ops, BFS with parent pointers for a path) from scratch; same BFS skeleton repeated from topspin.py.
- Answer expression had to be a Python string I eval'd separately against the checked function to be sure the two agree (duplication of the formula in two forms).
- puzzle.py prints a Python repr that answers.py re-parses with ast.literal_eval; a shared module import would be cleaner but puzzle.py runs its BFS at import time.
