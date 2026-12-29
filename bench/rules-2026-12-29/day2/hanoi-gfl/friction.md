# Friction (Tower of Hanoi in GFL)

- No way to say "the smallest disc on peg p" (a min/argmin over a family where a condition holds); had to hand-write `(cond (= d1 p) 1 (= d2 p) 2 (= d3 p) 3 4)`, which lists every disc and would grow with the disc count.
- No "empty"/none value: had to invent the sentinel 4 for an empty peg and rely on it comparing larger than any disc, so `(< top<a> top<b>)` doubles as the "b is empty" test — works, but the meaning is hidden.
- `:for` cannot be used inside an expression (e.g. `(min (for i 1 3 :where (= d<i> p) i))`), only for whole forms and move assignments, so the cond above can't be a loop.
- Moving "the top disc" needed a per-disc rewrite `(for i 1 3 d<i> (if (= top<a> i) b d<i>))` instead of a direct "set d<top<a>> to b" — a computed name in an assignment target (indirect write) isn't available.
- To answer the six `same` questions I had to add six `(law ...)` forms to the game itself (or run six `ask same` lines); laws are part of the game file, so checking a throwaway question means editing the rules.
- The family `m<a><b> :for a 1 3 b 1 3 :where (!= a b)` was pleasant; no friction there.
