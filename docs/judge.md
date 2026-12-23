# A judge that grades scene edits with nobody looking

December 2026. Code: `src/judge/`, command `gfl judge`. Raw data:
`bench/judge-2026-12-23/`.

## Summary

The edit benchmark (`docs/edit-benchmark.md`) found that the loop of
"render, look, fix" matters more than how GFL writes numbers. That loop can
only run unattended if something other than a person decides whether an edit
is right. The benchmark already graded automatically, but every task needed
its own hand-written check, so every new task needed a person.

This judge replaces those checks with data. A task is a **spec**: a short
list of clauses such as `(rests-on ball table)`, `(fill balloon 0.29..0.38)`,
`(visible orange-ball 0.9)` or `(looks-like :iou 0.8)`. The judge scores an
edited program against it and returns PASS or FAIL, a soft score for search,
and one line per unmet clause.

- **It gives the hand-written checks' verdict on every attempt agents
  actually made: 69 of 69**, with no per-task code.
- **Grading by the picture alone is unsafe.** On edits built to be right or
  wrong, a picture-only judge accepted **11 of 36 wrong edits**, including
  every "move the object toward the camera and shrink it" edit. The
  benchmark's own picture tasks had that hole (3 of 36). Adding physical
  clauses (what rests on what) closes it: **0 of 36**, with no right edit
  rejected.
- **A spec read off one target answer is too strict.** It agreed with the
  hand checks on only 37 of 69 attempts, because "a little to the left" has
  many right answers and the target shows one. Specs should say what is
  wanted, not copy one answer, which is the same argument the benchmark made
  for relations.
- **Most clauses need no render.** A geometric clause reads the compiled
  program: **0.14 ms** per verdict against **32 to 43 ms** for one that
  renders, about 250 times cheaper. Picture clauses render lazily, share
  renders, and can wait until the geometry passes (a cascade).
- **Tasks now write themselves.** A generator draws a scene and one or two
  edits, writes the instruction, the reference answer and the spec, and
  keeps the task only if the judge fails the start and passes the reference.
  300 tasks took about 20 seconds to make.
- **The loop ran unattended.** A blind search editor that only listens to
  the judge passed **177 of 200** single-edit tasks and **74 of 100**
  two-edit tasks in 12 minutes of CPU time, with no person and no model.
  Claude agents on 12 two-edit tasks passed **24 of 24**, 21 on the first
  check.

## Setup

**Spec.** Objects are named by id and mapped to their palette color, which
is how the judge finds them both in the compiled program (any spelling) and
in a render. Clauses (`src/judge/spec.ts`):

| clause | measures | render? |
|---|---|---|
| `rests-on item support` | gap between the item's bottom and the support's top (an object or the floor) | no |
| `over item support` | the item's center inside a share of the support's footprint | no |
| `place`, `size` | center and bounding-box size against given values | no |
| `keep item`, `keep-rest` | place and size as at the start; `keep-rest` covers every object no other clause names, the floor and the camera | no |
| `screen-move item :dx :dy` | how far the center moved across the picture | no |
| `in-view`, `left-of`, `right-of`, `nearer` | where the center lands in the picture, distance to the camera | no |
| `fill item lo..hi` | share of the picture's rows the item covers | 1 |
| `visible item min` | share of the item's silhouette not hidden by others (the scene, and the scene with only that item) | 2 |
| `looks-like :iou t` | every color's pixel overlap with the target picture | 2 (target cached) |

**Score.** Each clause returns a normalized error e: 0 is exact, 1 is the
edge of the tolerance, and the clause passes at e <= 1. Tolerances follow the
benchmark: 2% of the scene's half size for lengths, 6% for sizes. The soft
score of a clause is 1 inside the tolerance and 1 / e outside it, and the
verdict's score is their mean, so a search can tell "a little off" from
"nowhere near" while PASS stays a plain yes or no.

**Judges compared.**

| judge | what it is |
|---|---|
| hand check | the task's check in `src/eval/tasks.ts` |
| task spec | the same task written as a spec (`src/eval/specs.ts`) |
| strict spec | task spec, plus supports for the two picture tasks (`STRICT_SPECS`) |
| from target | read off the target program: place and size of whatever changed, supports inferred, everything else kept |
| picture only | `looks-like` at the benchmark's overlap, 0.8 per color |

**Experiments.**

1. `gfl judge agree`: every checked attempt in `bench/edit-2026-12-23`
   (69 that parsed), through every judge.
2. `gfl judge adversary`: from each task's reference answer, 9 edits that
   are right or wrong by construction: the answer, the answer jittered by a
   third of the tolerance, other objects jittered, the moved object lifted or
   sunk by 4 tolerances, moved toward or away from the camera and scaled by
   the same factor (0.85, 1.15; nearly the same picture), another object
   moved, another object shrunk. 54 edits, 18 right and 36 wrong.
3. `gfl judge loop`: generated tasks, edited by a search editor that only
   sees the judge's score, graded by the judge at full size.
4. `gfl judge setup`: the same generated tasks as benchmark trial folders,
   edited by Claude Code subagents through `gfl eval check`, as in the edit
   benchmark, with two kinds of feedback: `render` (PASS or FAIL and the
   picture) and `reasons` (the picture and one line per unmet clause).

**Generator.** `src/judge/generate.ts`. A scene is a floor, three to five
boxes and balls standing on it, sometimes a floating ball, at one of four
world scales, seen by a random camera that sees every object. Edits: `on`
(put one object on a box), `nudge` (move it left or right in the picture),
`fill` (resize the floating ball to a share of the picture), `match` (move
one or two objects to match a target picture, staying on the floor) and
`unhide` (a box is put in front of an object; bring the object out). Two-edit
tasks join two different edits on different objects in one instruction.

**Search editor.** `src/judge/search.ts`. Coordinate descent with step
halving and random restarts over each object's position and size,
maximizing the judge's score, at most 3000 judge calls, renders at 48 pixels
while searching, and a PASS confirmed at the judge's 96 pixels. It searches
the objects the spec names, or every object for picture tasks.

## Results

**1. Agreement on real attempts.** Share of attempts on which each judge
gives the same verdict as the hand check as it is now:

| task | attempts | logged | task spec | from target | picture only |
|---|---|---|---|---|---|
| ball-on-table | 9 | 9/9 | 9/9 | 8/9 | 8/9 |
| balloon-third | 17 | 7/17 | 17/17 | 5/17 | 5/17 |
| box-on-crate | 9 | 9/9 | 9/9 | 8/9 | 8/9 |
| match-table | 11 | 10/11 | 11/11 | 6/11 | 11/11 |
| match-yard | 14 | 13/14 | 14/14 | 9/14 | 14/14 |
| nudge-left | 9 | 9/9 | 9/9 | 1/9 | 3/9 |
| all | 69 | 57/69 | **69/69** | 37/69 | 49/69 |

"Logged" is the verdict agents saw when they ran the check. It differs on 12
attempts because the field-of-view fix landed after the run and changed how
big the balloon looks; the spec matches the check as it is now.

**2. Wrong edits.**

| judge | wrong edits accepted | right edits rejected |
|---|---|---|
| hand check | 3/36 | 0/18 |
| task spec | 3/36 | 0/18 |
| strict spec | **0/36** | 0/18 |
| from target | 0/36 | 0/18 |
| picture only | 11/36 | 0/18 |

| edit | right? | hand check | task spec | strict spec | from target | picture only |
|---|---|---|---|---|---|---|
| reference | right | 6/6 pass | 6/6 pass | 6/6 pass | 6/6 pass | 6/6 pass |
| jitter | right | 6/6 pass | 6/6 pass | 6/6 pass | 6/6 pass | 6/6 pass |
| others jitter | right | 6/6 pass | 6/6 pass | 6/6 pass | 6/6 pass | 6/6 pass |
| lifted | wrong | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass |
| sunk | wrong | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass |
| depth x0.85 | wrong | 2/6 pass | 2/6 pass | 0/6 pass | 0/6 pass | **6/6 pass** |
| depth x1.15 | wrong | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass | 2/6 pass |
| other moved | wrong | 1/6 pass | 1/6 pass | 0/6 pass | 0/6 pass | 3/6 pass |
| other shrunk | wrong | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass | 0/6 pass |

"From target" rejects no right edit here only because every right edit in
this set is close to the reference; on real attempts (table 1) it rejected
answers that were right but different.

**3. Cost of a verdict.** Mean over repeated calls, one CPU core:

| spec | clauses that render | ms per verdict |
|---|---|---|
| ball-on-table | none | 0.14 |
| balloon-third | `fill` | 31.6 |
| match-yard | `looks-like` (target cached) | 42.9 |

With the cascade, picture clauses wait until every geometric clause passes.
On 20 picture-heavy generated tasks (seed 3: `fill`, `match`, `unhide`;
at most 1500 calls), the search editor with and without it:

| judge | passed | judge calls | renders | seconds |
|---|---|---|---|---|
| cascade | 14/20 | 10,792 | 3,953 | 67 |
| no cascade | 16/20 | 9,267 | 9,377 | 148 |

On the 14 tasks both passed, the search took the same steps and the cascade
rendered 2.4 times less. It lost two tasks: a skipped picture clause scores
0, so while a geometric clause fails the search cannot see the picture get
better or worse. A cascade suits a filter (reject cheaply, then look) better
than an objective.

**4. Unattended loop.** Seed 1, 200 single-edit tasks; seed 2, 100 two-edit
tasks; search editor with the cascade on (the default).

| edit | tasks | passed | median judge calls | median renders | median seconds |
|---|---|---|---|---|---|
| fill | 21 | 21 | 22 | 6 | 0.1 |
| match | 56 | 33 | 326 | 88 | 1.6 |
| nudge | 67 | 67 | 6 | 0 | 0.0 |
| on | 44 | 44 | 57 | 0 | 0.0 |
| unhide | 12 | 12 | 3 | 10 | 0.2 |
| **single, all** | 200 | **177** | 30 | 0 | 0.0 |
| **two edits, all** | 100 | **74** | 170 | 23 | 0.5 |

Making the tasks: 200 single-edit tasks from 304 seeds and 100 two-edit
tasks from 266 seeds. Most seeds were dropped because the drawn edit had
nothing in the scene to act on (no box to stand on, no floating ball); 4 of
570 were dropped because the judge did not fail the start or pass the
reference. The 200 single-edit tasks took 11.7 seconds to generate and 5.7
minutes to edit. 111 of them were solved without one render. All 23
single-edit failures and 19 of the 26 two-edit failures are picture matches;
the other 7 join `on` with `fill`.

**5. Claude agents on generated tasks.** 12 two-edit tasks from seed 11
(`fill + nudge`, `on + nudge`, `fill + on`, `unhide + nudge`, two `match`),
each in both feedback modes, three tasks per agent, 8 agents:

| feedback | passed | first check | mean checks | agent tokens per trial |
|---|---|---|---|---|
| render | 12/12 | 11/12 | 1.1 | 45,800 |
| reasons | 12/12 | 10/12 | 1.3 | 45,773 |

Every trial that needed more than one check was a picture match, failed on
overlap (0.61 to 0.78 against 0.8) and fixed by moving the object a little.

## What the numbers say

1. **A spec is enough to replace hand-written checks.** The checks in
   `tasks.ts` are code written task by task; their specs are about 35 lines
   of data and agree on every attempt. The same clauses grade every generated task, so a
   new task costs no code and no person.
2. **The picture is weak evidence on its own.** A picture cannot tell a box
   moved toward the camera and shrunk from one left in place: picture-only
   grading accepted all six such edits. Physical clauses are cheap and close
   the hole. This matters more for a model trained against the judge than for
   one tested by it: an optimizer finds exactly these holes.
3. **Intent beats one example.** Reading a spec off a target answer is
   automatic but punishes right answers that differ from it (nudge-left: 1 of
   9). Specs that say what is wanted ("a little to the left", "on the table")
   accept all of them. The generator writes those specs because it knows
   which edit it drew.
4. **Cheap clauses first.** Geometry costs a fraction of a millisecond and
   most edits can be graded without a render, which is what lets a search run
   thousands of verdicts per task. Picture clauses are the expensive tail and
   also where the blind search fails.
5. **These tasks are still too easy for a strong model with a render.**
   Agents passed everything, mostly first time, and the clause-by-clause
   reasons did not help. The judge now makes it cheap to raise the
   difficulty; the agent side needs harder tasks before feedback modes can be
   told apart.

## Limitations

- One run per agent cell and 12 tasks: the two feedback modes are not
  distinguishable here.
- The search editor is a weak baseline (no gradients, no learned prior); its
  failures say little about the tasks' difficulty for a model.
- Tolerances were set by hand, copied from the benchmark.
- Objects are found by color, so each object needs its own color. Repeated
  or mirrored geometry has no simple bounds, and clauses on it fail as
  unmeasurable. (Turned objects are measured since the harder tasks below.)
- `visible` measures the item against a render with every other object moved
  out of sight; floors stay, since they hide nothing above them.

## Next

1. Harder generated tasks: rotation, more objects, chains of supports,
   several edits at once, partial occlusion targets. Done below, in
   "Harder tasks".
2. Use the judge as the reward and filter for the Phase 3 vision model:
   sample programs for a picture, keep those the judge passes, and train on
   them (rejection sampling), then on the judge's score.
3. Run `gfl judge adversary` and `agree` in CI so a change to the language or
   the judge that lets a wrong edit through fails the build.

## Reproduce

```sh
npm run build:cli
node dist-cli/gfl.js judge agree bench/edit-2026-12-23
node dist-cli/gfl.js judge adversary
node dist-cli/gfl.js judge loop --seed 1 --n 200 --out runs/loop1.jsonl
node dist-cli/gfl.js judge loop --seed 2 --n 100 --edits 2 --out runs/loop2.jsonl
node dist-cli/gfl.js judge setup --run runs/agents --seed 11 --n 12 --edits 2
# give an agent each folder: "read TASK.md and follow it"
node dist-cli/gfl.js eval report runs/agents --out runs/agents/summary.md
```
