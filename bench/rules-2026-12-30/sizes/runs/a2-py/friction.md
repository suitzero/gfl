# Friction

- Wrote a BFS-over-tuples skeleton twice (ring.py and hanoi.py); there is no shared "state + moves -> reachable set" helper, so the same queue/seen loop was retyped.
- Move semantics were re-implemented by hand from the prose (wheel wraparound, Hanoi "move does nothing" rule); no way to declare the game rules once and have both search and law-checking use them.
- Checking a law needed a hand-rolled "apply sequence" + "find first state in BFS order where sides differ"; wanted a built-in equivalence/counterexample search returning the shortest witness.
- Brute force only reaches small n, m (m**n states); the general formula had to come from algebra (Smith normal form of the circulant I+P over Z) and was only confirmed on sizes up to ~140k states — no tool to fit or prove a closed form.
- Parsing "-" as the empty sequence and printing "" back as "-" was manual special-casing.
