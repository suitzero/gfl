# Edit benchmark run, 2026-12-23

The run behind `docs/edit-benchmark.md`: 54 trial folders (the task, the
language guide and the agent's final `scene.gfl`; pictures left out), and in
`.hidden/` each trial's answer and every checked attempt with its source.

- `summary.md`, `trials.json`: `gfl eval report` output.
- `agent-batches.json`: tokens, tool calls and time per agent. Each agent ran
  three trials; `agent-usage.json` splits that evenly per trial.
- `baseline.json`: `gfl eval baseline` output.

This run used the camera before the field-of-view fix, so its scenes have the
old camera positions (twice as far away as the current benchmark scenes).

Rebuild the tables with `node dist-cli/gfl.js eval report bench/edit-2026-12-23`.
