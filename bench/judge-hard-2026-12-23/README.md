# Harder judge tasks, 2026-12-23

The runs behind "Harder tasks" in `docs/judge.md`.

- `agents-1/`: 20 tasks, four per lead edit (`--hard --lead turn --seed 61 --n 4`, then face 62, stack 63,
  swap 64, hide 65), each in the `render` and `reasons` feedback modes, run by 10 Claude Code subagents
  (four trials each, one mode per agent). Made before two fixes: the face edit's wording disagreed with
  its reference answer, and `apart` treated a ball's footprint as a square. The specs in `.hidden/` are
  the ones the agents were graded with.
- `agents-2/`: 20 tasks: 12 picture tasks (`--hard --lead restage --seed 71 --n 12`), 4 led by face
  (seed 72), 2 by stack (seed 73), 2 by hide (seed 75), both modes, 10 subagents. Made after the face
  fix, graded before the `apart` fix.
- `loop-hard.jsonl`: `gfl judge loop --hard --seed 1 --n 100`, one row per task, with the final code.

Trial folders hold the task, the guide and the agent's final `scene.gfl` (pictures left out); `.hidden/`
holds each trial's spec, answer and every checked attempt. `summary.md` is `gfl eval report` output from
the logged verdicts; `agent-batches.json` has tokens, tool calls and seconds per agent.
