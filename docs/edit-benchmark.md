# Which number spelling lets a model edit a scene best?

December 2026. Harness: `src/eval/`, command `gfl eval`. Raw data: `bench/edit-2026-12-23/`.

## Summary

GFL now has four ways to write the same scene: plain decimals, frame-relative
decimals (`~0.6`), surreal tree paths (`~+-+`, `@735`), and relations solved
by the compiler (`on`, `fill`). I built a small benchmark in which a coding
agent edits scenes through a check loop, ran 54 trials, and compared.

- **When the agent can see a render of its edit, the spelling barely matters.**
  All four passed 24 of 24 tasks, 22 on the first check.
- **Without a render, the hard tasks were the ones tied to the picture**
  ("make it a third of the picture tall", "match this target picture").
  There the relational spelling won outright where its relation applied:
  `fill` passed "a third of the picture" on the first check, while decimals
  took 3 and 4 checks and tree paths failed after 5.
- **Tree paths cost more and bought nothing for editing.** Their scenes were
  the same size in tokens (197 against 205), but the language guide an agent
  needs is 3 times longer (522 against 172 tokens), and the one tree failure
  was an arithmetic slip in a packed octal digit.
- **The benchmark found a real bug, now fixed.** Agents that had to reason
  about the camera from numbers alone kept landing at half the expected
  size: the renderer drew half the field of view that `:fov` said (see
  "Finding"). Relations hid that from the model because the compiler owns
  the camera math, which is the general argument for them.

**Default chosen for GFL:** plain decimals on the surface, relations (`on`,
`fill`) for anything that is a relation, and a rendered picture with an 8 x 8
grid in the agent's loop. Tree paths stay as the compiler's inner form for
anytime rendering and compaction (see `docs/surreal-coordinates.md`), not as
what a model writes.

## Setup

**Scenes.** Two scenes kept as data (`src/eval/scenes.ts`) and written out
in each spelling: a table room (world units around 1) and a crate yard
(units around 3, so the two scenes have different scales).

**Spellings.**

| spelling | example | what the compiler does |
|---|---|---|
| decimal | `(sphere :radius 0.3 :center [-1.1 -0.7 0.9])` | nothing |
| frame-decimal | `(frame :size 2 ... :radius ~0.15 ...)` | multiplies by the frame's half size; digits are the tree path in base ten |
| tree | `:radius ~+-11 :center @42465126` | surreal sign expansion and octree address, rounded to half a pixel at 128 px |
| relational | `(on floor (on table ball))`, `(fill 0.33 balloon)` | solves heights from bounding boxes and sizes from the camera |

**Tasks.** Six edits, three per scene (`src/eval/tasks.ts`):

| task | kind | passes when |
|---|---|---|
| nudge-left | small move | ball moves left 2 to 15% of the picture width, stays on the floor |
| ball-on-table | relation | ball's bottom within 2% of the frame of the tabletop, near the middle |
| match-table | picture | every color's pixels overlap the hidden target's by at least 0.8 (IoU) |
| balloon-third | picture-relative size | balloon spans 29 to 38% of the picture rows, center unchanged |
| box-on-crate | relation | box rests on the crate's top within tolerance |
| match-yard | picture | as match-table, two objects moved |

Every check also fails the edit if anything else moved or changed size. A
check reads the compiled AST, so all spellings are scored the same way.
Unit tests confirm that each starting scene fails and a reference edit
passes, in every spelling.

**Loop.** Each trial is a folder with `scene.gfl`, `TASK.md` (the task, the
rules and a language guide for that spelling) and, for picture tasks,
`target.png`. The agent edits the file and runs `gfl eval check`, which says
only PASS, FAIL or the parse error, never why. Five checks at most. The
answer and a log of every attempt are kept outside the folder.

**Feedback modes.** `code` (no pictures of your own scene), `render` (the
camera picture with an 8 x 8 grid after each check), `sheet` (orthographic
top, front and side views plus contact sheets of one literal's eight next
digits; tree only).

**Agent.** Claude Code subagents (the same model as the session running the
benchmark), told to use only the check command, to write no scripts and to
read nothing outside the trial folder. Each agent ran the three tasks of one
scene in one spelling and mode, so 18 agents ran 54 trials. That shares some
context within a scene, equally for every spelling.

**Metrics.** Pass or fail, checks to pass, parse errors, tokens of the scene
and of the guide (Anthropic's legacy tokenizer, a proxy: no current model's
tokenizer runs offline), tokens of the edit (a line diff), and the agent's
total tokens.

## Results

By spelling, all modes together:

| spelling | passed | first try | mean checks | scene tokens | guide tokens | edit tokens |
|---|---|---|---|---|---|---|
| decimal | 12/12 | 9/12 | 1.3 | 205 | 172 | 73 |
| frame-decimal | 12/12 | 11/12 | 1.3 | 247 | 288 | 88 |
| relational | 11/12 | 10/12 | 1.5 | 203 | 352 | 114 |
| tree | 17/18 | 17/18 | 1.2 | 197 | 522 | 34 |

Checks to pass per trial (x = failed after 5):

| task | decimal code | decimal render | frame-dec. code | frame-dec. render | relational code | relational render | tree code | tree render | tree sheet |
|---|---|---|---|---|---|---|---|---|---|
| nudge-left | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ball-on-table | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| box-on-crate | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| balloon-third | 3 | 2* | 4 | 1 | **1** | **1** | x | 1 | 1 |
| match-table | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 |
| match-yard | 1 | 2 | 1 | 1 | x | 1 | 1 | 1 | 1 |

\* the first check was a parse error (a dropped space).

Search baseline on the picture tasks: coordinate search with random restarts
over every object's position and size, scored by pixel overlap with the
target (`gfl eval baseline`). It needed **814 renders** for match-table and
**8,318 renders** for match-yard. The agent needed 1 to 3 checks, or failed.

Cost: 2.76 million agent tokens over 19 agents (including one pilot), about
140,000 per agent, most of it the agent's fixed starting context.

## What the numbers say

1. **Seeing beats spelling.** With a render after each check, every spelling
   passed every task, mostly first time. For a strong model, the feedback
   loop matters more than how numbers are written.
2. **Relations remove the step models get wrong.** `on` tasks were easy in
   every spelling: adding a radius to a tabletop height is simple arithmetic.
   `fill` was different: working out a radius from the camera depends on
   the camera model, and that is exactly where agents went wrong (next
   section). With `fill` the compiler does that step, and the agent passed
   first time in both modes.
3. **Relations do not help where no relation applies.** In code mode the
   relational agent did worst on matching pictures (3 checks, then a fail).
   Those tasks are reverse projection from pixels, and `on` gives nothing
   for "the box moved to here". The extra nesting also makes larger edits
   (114 edit tokens against 73).
4. **Tree paths gave the smallest edits and no accuracy gain.** Changing one
   octal digit moves a point by a known step, so edits were short (34
   tokens). But the guide is long, and the only tree failure came from the
   spelling itself: the agent meant a radius of 1.375 and wrote `~+-1-+`,
   which is 0.6875. Packed digits are easy for a compiler and error-prone to
   do in one's head. Sign literals also glue to the next keyword when a
   space is dropped (`~+-+-+-:center`).
5. **Contact sheets were not needed here.** The sheet mode passed everything
   first time, as did plain renders, so this set of tasks cannot tell them
   apart.

## Finding: `:fov` drew half the stated angle (fixed)

`cameraBasis` set `focal = 1 / tan(fov / 2)` but `pixelRay` spans the
picture height as v in [-0.5, 0.5], so the visible half angle was
`atan(0.5 · tan(fov / 2))`: about 23 degrees of view for `:fov 45`. The GLSL
shader, `camera :fill`, `fill` and the compactor all used the same
convention, so GFL was consistent with itself, but not with what "field of
view" means anywhere else. Seven of the 18 agents noticed the gap on their
own, measured it from the pictures and worked around it.

Fixed right after this run: the focal length now lives in one place,
`src/gfl/camera.ts` (`0.5 / tan(fov / 2)`), so `:fov 45` draws 45 degrees
from the top of the picture to the bottom, and `camera.test.ts` checks it.
To keep existing pictures looking the same, the default camera moved from
[0 0 5] to [0 0 2.5], and every example, lesson and benchmark scene with a
fixed camera position moved its camera halfway to the origin. That frames
the scene the same way, with a little more perspective. The numbers in this
document were measured before the fix.

## Limitations

- One run per cell, so single differences (3 checks against 4) are noise.
  The clear signals are the ones that repeat: all render trials passing, and
  picture-relative tasks failing without a render unless a relation covers them.
- One strong model. A smaller model, or one fine-tuned on GFL, may well
  behave differently, and that is the case the language is ultimately for.
- Six tasks, mostly too easy with a render. The next task set should be
  harder: more objects, occlusion, rotation, targets that differ in several
  places at once.
- Token counts use a legacy tokenizer as a proxy.

## Next

1. ~~Fix the field of view so `:fov` means the vertical angle.~~ Done (see
   "Finding").
2. More relations where the benchmark shows numbers are hard: `next-to`, `in
   a row`, `facing`, `fill` for width, frames anchored to an object's bounds.
3. Harder tasks and repeated runs, with the fixed camera, then the same benchmark on a small model
   (the Phase 3 vision model) to see whether its errors look different.
4. Track the benchmark in CI as a regression suite for the language: a
   language change that makes edits harder shows up as more checks.
5. ~~Grade without hand-written checks, so the loop can run unattended.~~
   Done: `docs/judge.md`.

## Reproduce

```sh
npm run build:cli
node dist-cli/gfl.js eval setup --run runs/a --rep all --mode render,code
# give an agent each folder: "read TASK.md and follow it"
node dist-cli/gfl.js eval report runs/a --out runs/a/summary.md
node dist-cli/gfl.js eval baseline
```

`gfl eval check <trial>` is the only command an agent runs. `agent-usage.json`
in a run folder, if present, adds the agent's own token counts to the report.
