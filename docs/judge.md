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
3. ~~Run `gfl judge adversary` and `agree` in CI so a change to the language or
   the judge that lets a wrong edit through fails the build.~~ Done (2026-12-30): CI runs both with `--check`, which fails if the strict judges let a wrong edit through, any judge rejects a right one, or the spec and the hand checks disagree.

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

# Harder tasks

Later the same day. Code: `src/judge/generate.ts` (`HARD`, `HARD_OPS`),
`src/eval/geometry.ts`, `src/judge/judge.ts`; command `gfl judge ... --hard`.
Raw data: `bench/judge-hard-2026-12-23/`.

## Summary

The first agent run ended with "these tasks are still too easy". This part
makes them harder and runs the comparison again: 80 Claude agent trials, half
told only PASS or FAIL with a picture (`render`), half also told what is still
wrong (`reasons`).

- **The judge now measures turned objects.** It follows `rotate` through the
  program and reads an object's own size, its heading and whether it still
  stands upright. New clauses: `turn` (by an angle, or to a heading), `hidden`
  (at most a share of the object can be seen) and `apart` (two objects do not
  pass through each other).
- **Tasks stated in words stay easy, even three edits at once with turned
  boxes.** 28 such tasks over two runs passed in both modes; once the two judge
  faults below were fixed, 25 of 28 passed on the first check in `render` and
  24 of 28 in `reasons`. Most of the misses were typos (a dropped space that
  stopped the file parsing).
- **Difficulty only shows up when the goal is a picture.** On 12 tasks where
  two or three objects moved and turned and the agent sees only the target
  picture (`restage`), each mode passed **9 of 12**, 4 of 12 on the first check.
- **Saying what is wrong did not help.** Same passes, the two tasks where the
  modes disagree split one each way, and on passed picture tasks `reasons` took
  more checks (2.3 against 1.8, within noise). Its lines say how much is wrong ("pink overlap
  0.76") but not which way to move, and the picture already shows that much.
- **The agents found three faults in the tasks, by failing where they should
  have passed.** One instruction disagreed with its own reference answer, the
  `apart` clause treated a ball as a square, and both are fixed; 8 of 137 checked
  attempts would now get the other verdict, all from fail to pass. A first check that fails on
  the same clause for several agents is a cheap way to find a bad task.
- **The blind search editor passes 38 of 52 word tasks and 9 of 48 picture
  tasks.** Picture matching with turns is where search fails, as with plain
  `match` before.

## Setup

**Geometry.** A scene's transforms are tracked as scale, rotation and offset.
A box's world bounds come from its eight turned corners; its own size is read
in the frame of its first box, so `keep` and `size` see a turned box as the same
box. Heading is where the object's own x axis points, counter-clockwise seen
from above, as the language's `rotate` turns it (checked against the
interpreter's field in `hard.test.ts`). Turns that look the same count as the
same: half a turn for a box, a quarter turn for one with a square footprint.
`keep` now also fails a box that turned, unless only its place is kept.

**New clauses.**

| clause | measures | render? |
|---|---|---|
| `turn item :by d` / `:to d` | heading change, or heading, within 5 degrees; must stay upright | no |
| `hidden item max` | share of the item's silhouette that can be seen, as `visible` | 2 |
| `apart item other` | footprints on the floor do not overlap (rectangles turned with each box, discs for balls), unless one is wholly above the other | no |

`over` is now measured along the support's own sides, so a turned box has the
footprint it looks like.

**Harder suite (`--hard`).** Four to six objects instead of three to five; each
box starts turned with even odds; three edits per task, the first always one of
the harder ones; the instruction adds "and the way they face". The agent's guide
gains one line on `rotate` when a scene has a turned box. Harder edits:

| edit | instruction (short) | clauses |
|---|---|---|
| `turn` | turn a box 30 to 120 degrees, clockwise or counter-clockwise seen from above | turn :by, keep place, size |
| `face` | turn a long box so its long sides run level across the picture | turn :to, keep place, size |
| `stack` | put B on C and A on B | rests-on and over, twice |
| `swap` | two floor objects trade places | place both, rests-on |
| `hide` | move an object behind a box so at most a sliver shows | hidden 0.15, apart, rests-on |
| `restage` | match target.png: two or three objects moved, the boxes among them turned | looks-like 0.8, rests-on |

`restage`, like `match`, is never joined with another edit. Seeds made without
`--hard` give byte-identical tasks (seeds 1 and 2 compared) and the same loop
results (seed 5), so the first part's numbers still reproduce.

**Runs.** Two runs of 20 tasks, each task in both modes, four trials per
Claude Code subagent, one mode per agent, five agents per mode, at most 5 checks.

1. Four tasks led by each of turn, face, stack, swap and hide (seeds 61 to 65).
2. Twelve `restage` tasks (seed 71) and eight word tasks led by face, stack and
   hide (seeds 72, 73, 75), after fixing the face wording.

## Results

**Agents, run 1 (word tasks).**

| feedback | passed | first check, as logged | first check, judge fixed | tokens per trial | seconds per trial |
|---|---|---|---|---|---|
| render | 20/20 | 16/20 | 17/20 | 37,600 | 46 |
| reasons | 20/20 | 15/20 | 16/20 | 35,400 | 24 |

Why first checks failed: a dropped space that stopped the file parsing (4
trials), the face wording (2, and 3 more trials failed a later check on it),
the ball-as-square fault in `apart` (2), a ball sized for a tenth of the
picture instead of a fifth (1). In run 1 the face
instruction said both "faces the camera squarely" and "runs straight across the
picture"; the reference followed the first (perpendicular to the line from the
box to the camera), while the second means perpendicular to the camera's view.
In these tasks the two readings differed by 7 to 22 degrees, past the 5
degree tolerance. Agents who
read it the second way failed and then turned the box to pass. The wording and
the reference now both say "level across the picture".

**Agents, run 2.**

| feedback | tasks | passed | first check | mean checks when passed | tokens per trial | seconds per trial |
|---|---|---|---|---|---|---|
| render | restage, 12 | 9 | 4 | 1.8 | | |
| reasons | restage, 12 | 9 | 4 | 2.3 | | |
| render | words, 8 | 8 | 8 (6 as logged) | 1.0 (1.5 as logged) | | |
| reasons | words, 8 | 8 | 8 | 1.0 | | |
| render | all, 20 | 17 | 12 | 1.4 | 41,400 | 83 |
| reasons | all, 20 | 17 | 12 | 1.7 | 39,800 | 66 |

First checks and mean checks use the fixed judge; it changes two render
trials' verdicts in run 2, both word tasks.

Checks to pass on the picture tasks (x: not passed in 5):

| task | render | reasons |
|---|---|---|
| gen-71-1 | 1 | 4 |
| gen-71-2 | x | 4 |
| gen-71-3 | 4 | 4 |
| gen-71-4 | 2 | 3 |
| gen-71-5 | 2 | 1 |
| gen-71-6 | 1 | 1 |
| gen-71-7 | 2 | x |
| gen-71-9 | x | x |
| gen-71-10 | 1 | 2 |
| gen-71-11 | 1 | 1 |
| gen-71-13 | x | x |
| gen-71-14 | 2 | 1 |

Unpassed trials ended with one or two colors below the 0.8 overlap: five of
six at 0.65 to 0.76, one at 0.47. Agents reported adjusting a turned box's
heading over and over; in gen-71-13 both modes stopped at the same 0.68 on a
ball the task never moved, whose visible part depends on where a turned box
in front of it stands. Tokens and seconds are per agent divided by its four trials;
agents ran in parallel, so seconds include waiting for the shared machine.

**Search editor, `gfl judge loop --hard --seed 1 --n 100`.** 100 tasks from 397
seeds (294 drew an edit the scene had nothing for, 3 failed their own check), 28
seconds to generate. Picture tasks are over-represented (48) because a
`restage` lead fits almost any scene while the others often do not; no task in
this suite stacks, for the same reason.

| tasks | count | passed | median judge calls | median renders | median seconds |
|---|---|---|---|---|---|
| word tasks | 52 | 38 | 387 | 7 | 0.5 |
| word tasks without `fill` | 33 | 32 | 336 | 0 | 0.1 |
| restage | 48 | 9 | 3010 | 1054 | 18.9 |

The word tasks it fails are nearly all ones with `fill`: with the cascade on,
the picture clause scores nothing until every geometric clause passes, the
weakness the first part already found.

## What the numbers say

1. **Words are not hard for a strong agent.** With coordinates in the program
   and the edit spelled out, an agent computes the answer, three edits or one,
   turned or not. Making word tasks harder means making the arithmetic longer,
   which tests care more than understanding.
2. **Pictures are hard.** Matching a picture where boxes turned is where both
   agents and search fail, and where checks get used. This is also the Phase 3
   job (picture to program), so `restage` is the suite to train and test on.
3. **Feedback has to point.** "What is wrong" helped no more than the picture
   because it named the problem without a direction. The next feedback to test
   is one the judge can compute from the target picture without giving away
   coordinates: for each color, how far its pixels sit from the target's
   (left, right, up, down) and how its area compares.
4. **Agents are a test of the tasks.** Clauses that fail many agents' first
   checks the same way point at a task or a judge fault. Two of the three
   faults here were found that way, at the cost of one run.

## Limitations

- One run per cell, 12 picture tasks: a gap smaller than two or three tasks
  is noise. The two runs differ in more than one way (the task mix and the face
  fix), so they are reported apart.
- Agents did four trials in a row and carried what they learned (the face
  convention) to later trials in the same batch.
- In run 1 most agents ran one `ls` or `cat` inside their folder and a few
  edited with `sed`, against the trial rules; run 2 asked for the Read and Edit
  tools and one agent ran a no-op `echo`. Nobody opened files outside their
  folder, and grading does not depend on how the file was edited.
- The logged verdicts in run 2 are from before the `apart` fix; the tables say
  where the fixed judge differs.
- `restage` grades by overlap only, plus objects staying on the floor; an object
  hidden behind another can be anywhere behind it.

## Reproduce

```sh
npm run build:cli
node dist-cli/gfl.js judge loop --hard --seed 1 --n 100 --out runs/loop-hard.jsonl
node dist-cli/gfl.js judge setup --run runs/hard2 --hard --lead restage --seed 71 --n 12
node dist-cli/gfl.js judge setup --run runs/hard2 --hard --lead face --seed 72 --n 4
node dist-cli/gfl.js judge setup --run runs/hard2 --hard --lead stack --seed 73 --n 2
node dist-cli/gfl.js judge setup --run runs/hard2 --hard --lead hide --seed 75 --n 2
# give an agent each folder: "read TASK.md and follow it"
node dist-cli/gfl.js eval report runs/hard2 --out runs/hard2/summary.md
```
