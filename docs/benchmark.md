# GFL-Spatial: a scene-editing benchmark graded by the judge

December 2026. Code: `src/bench/`, command `gfl bench`. Tasks and results:
`bench/spatial-v1/`. Page: [suitzero.github.io/gfl/bench.html](https://suitzero.github.io/gfl/bench.html).

## Summary

The judge (`docs/judge.md`) grades a scene edit from a spec, with nobody
looking, and catches edits that only look right. This turns it into a fixed,
versioned benchmark that any model can be run on: 60 public tasks in four
tiers, 60 held-out tasks that are committed to by hash and kept out of the
repository, a runner for the Anthropic, OpenAI and Gemini APIs (and anything
that speaks the OpenAI chat API, such as a local server), and a results table
that says not only how many tasks a model passed but why the rest failed.

First results, from Claude Code agents (the only frontier model this run
could use at no cost) and three baselines:

| | all | t1 one edit | t2 three edits, turned | t3 match a picture | t4 restage, turned |
|---|---|---|---|---|---|
| Claude Code agent, one answer, public | **49/60** | 15/15 | 13/15 | 11/15 | 10/15 |
| Claude Code agent, up to 3 answers with pictures, public | **56/60** | 15/15 | 15/15 | 13/15 | 13/15 |
| Claude Code agent, one answer, held-out | **44/60** | 14/15 | 15/15 | 9/15 | 6/15 |
| blind search with the judge's score, public | 45/60 | 15/15 | 14/15 | 11/15 | 5/15 |
| blind search with the judge's score, held-out | 41/60 | 15/15 | 15/15 | 7/15 | 4/15 |
| reference answer (sanity check) | 60/60 | | | | |
| unchanged scene | 0/60 | | | | |

- **Words are nearly solved; pictures are not.** Tasks said in words (t1, t2)
  passed 57 of 60 times on one answer across both splits. Tasks whose only
  goal is a target picture (t3, t4) passed 36 of 60 times, and restaging
  turned boxes from a picture passed 16 of 30.
- **Every unpassed picture task failed the same way: one object's pixels in
  the wrong place.** No answer lost an object, broke the syntax or took a
  physical shortcut (floating, sunk, moved in depth and shrunk). The failure
  is in reading the picture back into coordinates, not in writing GFL.
- **Feedback helps exactly where the model is weak.** With up to three answers
  and a picture of each failed one, picture tasks went from 21 to 26 of 30 on
  the public split; word tasks were already at 28 to 30.
- **The model beats blind search where search is weakest.** On public t4,
  10 of 15 against search's 5, although search reads the judge's score after
  every step and the model never sees it. On t1 to t3, search with the score
  is about as good, which says those tiers can be solved by trial and error
  if a model is given a check.
- **Run-to-run noise is about 5 tasks out of 60.** The public split was
  answered twice with one answer per task (the "one answer" row and the first
  answers of the feedback row): 49 and 44 passes; 40 tasks passed both times
  and 7 failed both times.

## What a task is

A task is a scene program (a floor, three to six boxes and balls, a camera),
an instruction, and a spec: clauses the judge checks, such as
`(rests-on ball box)`, `(turn box :to 20)`, `(screen-move ball :dx -0.15..-0.02)`,
`(hidden ball 0.15)` or `(looks-like :iou 0.8)`, plus `(keep-rest)` for
everything the task does not name. The generator (`src/judge/generate.ts`)
writes the scene, the edit, the instruction, a reference answer and the spec
together, and keeps a task only if the judge fails the start and passes the
reference. Grading never compares with the reference answer: any program that
meets the spec passes.

| tier | tasks | what | generator setting |
|---|---|---|---|
| t1 | 15 | one edit in words: put an object on a box, slide it across the picture, resize a floating ball to a share of the picture, bring a hidden object into view | `ops: on, nudge, fill, unhide` |
| t2 | 15 | three edits at once in words, four to six objects, some boxes turned; led by a turn, a stack, a swap or hiding an object | the harder suite, led by `turn, face, stack, swap, hide` |
| t3 | 15 | match a target picture: one or two objects moved along the floor | `ops: match` |
| t4 | 15 | restage a target picture: two or three objects moved and turned | the harder suite, led by `restage` |

**What the model sees** (`src/bench/prompt.ts`), the same for every model: a
system message with the language guide (shapes, `translate`, `rotate`,
`material`), then the instruction, the program, a 256 px camera picture with
an 8 x 8 grid and, for t3 and t4, the target picture with the same grid. It
answers with the whole program in one code block. Two settings:

- `single`: one answer.
- `feedback`: up to three answers. After a failed answer the model is told
  FAIL (or the parse error) and shown the camera picture of its answer, never
  the judge's reasons or scores.

**Failure types** (`src/bench/grade.ts`). Each failed answer gets one, the
first of these that applies:

| type | meaning |
|---|---|
| `no-program` | no program in the answer |
| `invalid` | the program does not parse |
| `lost-object` | an object the task names is gone or cannot be measured (often a changed color) |
| `shortcut` | a physical clause fails, yet the render matches the reference picture at the 0.8 bar: floating, sunk, moved in depth and resized |
| `relation` | not resting on, not over, or passing through another object |
| `turn` | wrong heading, or no longer upright |
| `placement` | wrong place, or moved the wrong way or too far across the picture |
| `size` | wrong size, or wrong share of the picture |
| `occlusion` | wrong amount hidden or shown |
| `picture` | does not match the target picture |
| `collateral` | the asked edit is right but something else changed |

## Held-out split

The held-out tasks are made by the same tiers with seeds derived from a
secret number (`tierSeed` in `src/bench/suite.ts`). The repository holds only
`bench/spatial-v1/heldout.sha256`, the SHA-256 of the tasks as canonical JSON.
The secret and the tasks themselves are kept by the maintainer. Published
held-out results keep each answer's verdict and failure type but not its
program or the judge's measurements, which would give the scenes away.

What this guards against: a model that has seen the public tasks, or a run
tuned on them. What it does not: the generator is public, so a model can be
trained on as many tasks like these as anyone wants. That is a feature for a
training signal and a limit for a benchmark.

## Results in detail

**Why answers failed.** Over every failed answer in the three agent runs (first
answers and retries):

| run | failed answers | picture | placement | relation | others |
|---|---|---|---|---|---|
| public, one answer | 11 | 9 | 1 | 1 | 0 |
| public, with feedback | 24 | 21 | 2 | 1 | 0 |
| held-out, one answer | 16 | 15 | 1 | 0 | 0 |

The two word-task failures on the public split happened in both runs, with
the same wrong program: in `p-t2-02` the scene has a blue box and a dark blue
box and the agent put the ball on the dark blue one; in `p-t2-08` "a little to
the left" was read as 0.19 of the picture against the task's 0.02 to 0.15.

**Picture failures are often close.** 12 of the 30 failed picture answers on
the public split had every color at 0.75 overlap or better against a bar of
0.80. The rest had one object clearly misplaced, most often one that is mostly
hidden behind a box in the target, where a small error in the box's heading
moves the visible sliver a lot (as in the harder-tasks run of the judge).

**Agent against blind search on picture tasks (public, one answer).** The agent
passed 21 of 30, search 16; the agent passed 8 that search failed and search 3
that the agent failed.

## How to run a model

```sh
npm ci && npm run build:cli
export ANTHROPIC_API_KEY=...      # or OPENAI_API_KEY, GEMINI_API_KEY, OPENAI_COMPATIBLE_API_KEY
node dist-cli/gfl.js bench run --provider anthropic --model <id> --setting single
node dist-cli/gfl.js bench run --provider openai --model <id> --setting feedback --max-tokens 32000
node dist-cli/gfl.js bench run --provider gemini --model <id>
node dist-cli/gfl.js bench run --provider compatible --base-url http://localhost:11434/v1 --model <local id>
node dist-cli/gfl.js bench report        # results.md, leaderboard.json and the page's data
```

Rows go to `bench/spatial-v1/results/<split>.<setting>.<name>.jsonl`, one per
task, and a run resumes where it stopped. A call that breaks (network, rate
limit after retries, a bad key) is written with its error, left out of the
scores and run again next time. `--max-tokens` covers reasoning tokens for
models that reason.

`gfl bench estimate` counts tokens: one answer for each of the 60 tasks sends
about 53k tokens and gets about 19k back, before any reasoning tokens. The
feedback setting sends the conversation again with each answer, up to about
3.5 times the input and 3 times the output.

**Agents.** `gfl bench export --dir runs/x --setting single|feedback` writes a
folder per task (PROMPT.md, start.png, target.png); the agent writes ANSWER.md
and, in the feedback setting, runs `gfl bench check <folder>`, which logs each
answer where the agent cannot see it. `gfl bench collect` turns the folders
into result rows. That is how the Claude Code rows were made: six subagents
per run, ten tasks each, one task from each tier in turn, told to use only
reading and writing files (and the check command in the feedback setting).

**Baselines.** `gfl bench baseline reference|noop|search`. The reference row
checks that every task can be passed; the unchanged scene checks that none
passes by doing nothing; blind search (`src/judge/search.ts`) moves, resizes
and turns objects at random and keeps changes that raise the judge's soft
score, at most 3000 judge calls per task.

## Limitations

- 60 tasks per split and one run per cell. A gap of 5 tasks between two runs
  of the same model is within noise; tier-level gaps of 2 or 3 tasks mean
  nothing.
- Only one frontier model has been run, and as a coding agent answering in
  files rather than through the API. Its prompt has the same words and
  pictures, but it reads them as files and its harness differs. Two agents in
  the feedback run also ran one no-op command before their first answer,
  against their instructions; neither changed what they were shown.
- The agent's model version is not recorded in the rows.
- The 0.8 overlap bar is a sharp edge: 12 of 30 failed picture answers were
  within 0.05 of it. A soft score next to the pass rate would separate models
  that are close from models that are lost.
- Colors name objects, and some scenes have similar names (blue and dark blue).
  That is part of the test, but it is a test of reading, not of space.
- `restage` grades by overlap plus objects staying on the floor; an object
  hidden behind another can be anywhere behind it.

## Next

1. Run the API models (`bench run`) on both splits and both settings; the
   runner is tested against fake servers for each API but not yet against the
   real ones.
2. A t5 tier with longer chains (stacks of four, a box turned to face another
   object) and a text-only variant of t3 and t4 where the target is described
   instead of drawn, to separate seeing from placing.
3. Report a soft score (mean overlap of the worst color) beside the pass rate.
4. Rebuild the held-out split each version, publish the old secret, and keep
   old versions' tasks frozen in the repository.

## Reproduce

```sh
npm run build:cli
node dist-cli/gfl.js bench build                       # tasks.public.json (byte-identical to the committed one)
node dist-cli/gfl.js bench baseline search --out bench/spatial-v1/results/public.single.search.jsonl
node dist-cli/gfl.js bench export --dir runs/public-single --setting single
# give each agent ten folders: "read PROMPT.md, look at the pictures, write ANSWER.md"
node dist-cli/gfl.js bench collect --dir runs/public-single --model "Claude Code agent" --out bench/spatial-v1/results/public.single.claude-code-agent.jsonl
node dist-cli/gfl.js bench report
```
