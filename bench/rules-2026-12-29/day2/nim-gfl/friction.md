# Friction

- Three heaps need three near-identical move families (a<k>, b<k>, c<k>) because heap state names (x y z) and move letters (a b c) can't be indexed together; wanted one family over heaps like `(move <h><k> :for (h heap) ...)` with a name map h->state, had to copy the body three times.
- Per-heap max k differs (3, 4, 5), so even a shared family would need a :where; no way to bind a per-member constant (heap size) other than a separate family.
- "Every move does nothing after a win" had to be written as `(= winner 0)` in every move guard; wanted a game-level `:until won` / global guard.
- Win detection inside a move must use pre-move values: wrote `(if (= total k) turn 0)` instead of referring to the post-move total; a "new value" reference (e.g. `x'`) would be clearer.
- Spec ambiguity, not language: whether turn flips on the winning move isn't stated; only `sim` told me the flip was right.
- The six `same` questions had to be written as six separate (law ...) forms (or six `ask same` calls); no way to ask "which of these hold" in one batch with the answer as a boolean list.
- `ask winning` answers with a move but doesn't say for which player or show the reply tree, so I trusted it plus a Nim-sum check by hand.
