# Judge run, 2026-12-23

The runs behind `docs/judge.md`.

- `agree.json`: `gfl judge agree bench/edit-2026-12-23`, one row per checked attempt.
- `adversary.json`: `gfl judge adversary`, one row per constructed edit.
- `loop-single.jsonl`, `loop-two-edits.jsonl`: `gfl judge loop --seed 1 --n 200` and
  `--seed 2 --n 100 --edits 2`, one row per generated task.
- `cascade-on.jsonl`, `cascade-off.jsonl`: `gfl judge loop --seed 3 --n 20 --ops match,unhide,fill
  --max-calls 1500`, with and without `--no-cascade`.
- `agents/`: `gfl judge setup --run agents --seed 11 --n 12 --edits 2`, run by 8 Claude Code
  subagents (three trials each). The trial folders hold the task, the guide and the agent's final
  `scene.gfl` (pictures left out); `.hidden/` holds each trial's spec, answer and every checked
  attempt. `summary.md` and `trials.json` are `gfl eval report` output; `agent-batches.json` has
  tokens, tool calls and time per agent, split evenly per trial in `agent-usage.json`.

Rebuild the agent tables with `node dist-cli/gfl.js eval report bench/judge-2026-12-23/agents`.
The loop and adversary runs are deterministic: the same command gives the same rows (times aside).
