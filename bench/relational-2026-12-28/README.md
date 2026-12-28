# Relational GFL against coordinates, December 28, 2026

Write-up: `docs/relational.md`.

- `pub-*.jsonl`, `held-*.jsonl`: one answer per task. `coord` is the plain
  coordinate syntax, `rel-v1` anchored `:at` at the object's center, `rel-v2`
  at its foot. Held-out rows keep verdicts and failure types only.
- `fb-*.jsonl`: the 30 public picture tasks with up to three answers.
  `fb-rel-plain` got FAIL and a picture, `fb-rel-lines` also per-line notes.
- `refine-*.json`: failed single answers refined against the judge
  (`gfl rel refine`, 300 calls at most). The `-coord` files start from the
  coordinate answers read back into relations.
- `tokens.json`: `count-tokens.mjs` on the public tasks (o200k and the
  legacy Anthropic tokenizer).
- `refine-*-vm.json`: the same refinement as a StreetVM value driven by
  `run(value, budget)`, with the heading sweep, 300 calls at most.
