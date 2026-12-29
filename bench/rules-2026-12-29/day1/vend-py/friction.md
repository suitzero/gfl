# Friction (Python as the rule language)

- State had no names: I wanted "credit" and "stock" as fields but used a bare tuple (credit, stock), so every move unpacks and re-packs it by position.
- "Credit never goes above 30" is one invariant, but I had to write min(..., 30) separately in both n and d; Python has no way to declare a clamped/bounded field once.
- "Otherwise nothing happens" had to be spelled as an explicit `return state`; no built-in notion of a guarded move that is a no-op when its guard fails.
- Moves are an if-chain on strings plus a ValueError fallback; the move set lives only in that chain and had to be copied again as MOVES = ['n','d','r','p'] in the solver.
- observe() repeats the field names and their tuple positions a third time (start, move, observe all must agree by hand).
- Every designer question (shortest, reachable, same-sequence, canReach) needed a hand-written BFS harness in solve.py; nothing in the language knows the state space is finite or can enumerate it.
- "Same position" means equal observations, so I had to build a hashable key from the observe dict (sorted items tuple) instead of comparing states directly.
- Sequences like "d n p" and "-" had to be parsed by a small run() helper; no native notion of a move sequence or the empty sequence.
- Nothing checked that game.py stays "rules only" or that observe covers exactly the observed names; mistakes there would surface only as wrong answers.
