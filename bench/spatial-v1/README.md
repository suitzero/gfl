# GFL-Spatial v1

The benchmark described in [docs/benchmark.md](../../docs/benchmark.md); results page at
[suitzero.github.io/gfl/bench.html](https://suitzero.github.io/gfl/bench.html).

- `tasks.public.json`: the 60 public tasks (scene, instruction, spec, reference answer). Frozen: `gfl bench build` regenerates it byte for byte, and a test checks that it does.
- `heldout.sha256`: the SHA-256 of the 60 held-out tasks as canonical JSON. The tasks and the secret they are made from are not in the repository.
- `results/*.jsonl`: one row per task per run (`<split>.<setting>.<name>.jsonl`). Public rows keep each answer's program and the judge's reasons; held-out rows keep only verdicts and failure types.
- `results.md`, `leaderboard.json`: written by `gfl bench report`.
