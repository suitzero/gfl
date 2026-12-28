# Relational GFL: the model writes relations, a solver writes numbers

December 2026. Code: `src/relational/`, command `gfl rel`. Raw data: `bench/relational-2026-12-28/`.

## Summary

The idea under test: language models are good at relations and bad at
numbers, so a scene language for models should let the model say "the ball is
on the box, behind the cup" and leave the coordinates to a solver. I built
such a language, ran it against the plain coordinate syntax on all 120
GFL-Spatial tasks (60 public, 60 held-out) with the same agents, pictures and
judge, and counted real tokenizer tokens.

- **Words are solved either way; relations remove the last mistakes.** On tasks
  given in words (t1, t2), relations passed 58 of 60 on one answer against
  56 for coordinates. Every coordinate miss was a number: three "move it a
  little to the left or right" edits landed outside their range (the public one
  went 0.161 of the picture against at most 0.15), and one ball floated 0.43
  above its box. The two relational misses were a
  missing `:radius` next to `:fill`, now allowed; with that, the same answers
  pass 60 of 60.
- **Pictures are slightly worse in relations, and the anchor matters.** On
  target-picture tasks (t3, t4), relations passed 29 of 60 on one answer
  against 34 for coordinates. A first version that anchored `:at` at the
  object's center passed 21 of 30 public picture tasks (coordinates 19), but
  broke swaps; anchoring at the foot fixed swaps (t2 public 10 to 15 of 15)
  and cost picture reading (21 to 15 of 30). Both gaps are near the run-to-run
  noise of about 5 tasks in 60.
- **Fewer tokens out, more in.** Scenes are 22% fewer o200k tokens (233 to
  181) and 32% fewer characters, and the agents' answers 24% fewer (236 to
  180). The language guide is 197 tokens longer (269 to 466), so one task
  with its guide costs more to send; over many tasks the guide is paid once.
- **The agents worked much faster.** Ten tasks took a relational agent
  about 185 seconds against about 310 for a coordinate agent, and about 12k
  fewer tokens, on both splits. Most of the coordinate agents' time goes into
  camera arithmetic the solver now does.
- **With three tries and a picture, all three settings tie at 26 of 30.**
  Coordinates, relations, and relations with per-line directions ("line 6:
  move it about 0.4 right and 0.2 down") all passed 26 of 30 public picture
  tasks. Relational first answers were worse (17 and 19 against 24) but were
  rescued more often. The per-line directions added nothing over the
  picture, as the magnitude-only reasons did in the harder-tasks run.
- **VALUE then REFINE is the big win, and it is not the syntax's.** Letting a
  solver refine the numbers of a failed answer against the judge's score
  (anytime: every step keeps the best program so far) fixed 24 of 31 failed
  relational answers within 300 judge calls, about 86 calls each. The same
  refinement on coordinate answers, read back into relations, fixed 22 of
  30. Totals after refinement: relations 111 of 120 (113 with the `:fill`
  fix), coordinates 112 of 120. Blind search from the unedited scene, with
  up to 3000 calls, passes 86 of 120. So the model's first guess is what
  makes search cheap, and relations are the right interface for the
  refiner: picture points and headings to move, with supports held fixed.

**What this says for GFL:** relations should be the language's interface to
the solver and to the refiner, and they help a model wherever the edit is a
relation (on, beside, behind, a share of the picture, a nudge in the picture).
They are not a win for reading positions off a picture, where the model's
error is in seeing, not in arithmetic. The design that fits both: the model
writes a coarse value in relations, and the anytime VM refines the numbers
for as long as it is given.

## The language

```lisp
(scene
  (camera :position [1.515 1.559 5.166] :fov 52)
  (floor dark-green :y -1.2)
  (box brown :size [0.615 0.248 0.407] :turn -25.3 :on floor :at [3.12 5.22])
  (ball pink :radius 0.231 :on floor :behind brown)
  (ball dark-gray :radius 0.302 :on brown)
  (ball green :radius 0.268 :height 1.112 :at [2.39 2.46] :fill 0.2))
```

- Every object says what holds it up: `:on floor`, `:on <box color>`, or
  `:height y` for an object in the air. The solver keeps it exactly on its
  support, so an edit can never leave it floating or sunk.
- And where it is, one of: `:at [x y]`, the point in the picture where it
  stands, in the 8 x 8 grid's units (the middle of its base on its support,
  or its center for an object in the air); `:left-of`, `:right-of`,
  `:in-front-of` or `:behind` another object, with an optional `:gap`; or,
  on a box with no place, centered on its top.
- Boxes turn with `:turn degrees`, `:turn across` (long sides across the
  picture) or `:turn along`. `:fill f` sizes an object to a share of the
  picture height.
- Objects are named by color, one line each. A line names other objects only
  through `:on` and the beside/behind relations.

The solver (`src/relational/rgfl.ts`) intersects the camera ray through `:at`
with the plane the object stands on, computes the reach of turned boxes for
the beside/behind relations, and writes an ordinary scene, so a relational
answer is graded by the same judge as a coordinate one. Every benchmark scene
written relationally solves back to within 0.6% of its frame, the reference
answers written relationally pass all 60 public tasks, and the start scenes
fail all 60 (`rgfl.test.ts`).

**Errors name the line and the way to fix it:**

```
line 5: the red ball is :on orange but not over its top: move it about 1.6 right in the picture (the middle of the top is at [4.00 5.31])
line 4: :at [4 1] is above the horizon for the green ball: where it stands it can only be below row 3.9. Move it down the picture (raise the second number)
line 5: :on green: the green ball is round, so nothing can rest on it. Put the red ball on a box or the floor
```

and overlaps, which solve but are almost never meant, come back as warnings
with a direction. In the runs these mattered little: no answer in the
feedback runs failed to solve, and only two single answers did.

## Setup

- **Tasks:** GFL-Spatial v1 (`docs/benchmark.md`), all four tiers, public and
  held-out, single answer; and the 30 public picture tasks with up to three
  answers.
- **What the model sees:** the same task words and the same pictures with
  the 8 x 8 grid in both syntaxes; only the guide and the scene's spelling
  differ (`src/relational/bench.ts`, `REL_GUIDE`).
- **Agents:** Claude Code subagents (the session's own model), ten tasks
  each, one task from each tier in turn, told to use only reading and
  writing files (and the check command in the feedback setting). Each agent
  worked in one syntax only. 39 agents in all.
- **Fresh coordinate runs** were made alongside the relational ones, so both
  columns come from the same model on the same day. They land within noise of
  the published coordinate rows (public 47 against 49 and 44; held-out 43
  against 44).
- **Tokens:** o200k (GPT-4o's tokenizer, a current model's real one) and
  Anthropic's legacy tokenizer as a proxy; no current Claude tokenizer runs
  offline. `count-tokens.mjs` in the data folder.

## Results

**One answer:**

| run | t1 | t2 | t3 | t4 | words (t1+t2) | pictures (t3+t4) | all |
|---|---|---|---|---|---|---|---|
| coordinates, public | 14 | 14 | 12 | 7 | 28/30 | 19/30 | **47** |
| relations v1 (`:at` = center), public | 15 | 10 | 12 | 9 | 25/30 | 21/30 | **46** |
| relations v2 (`:at` = foot), public | 15 | 15 | 9 | 6 | 30/30 | 15/30 | **45** |
| coordinates, held-out | 13 | 15 | 10 | 5 | 28/30 | 15/30 | **43** |
| relations v2, held-out | 13 (15\*) | 15 | 9 | 5 | 28/30 (30\*) | 14/30 | **42** (44\*) |

\* with `:fill` allowed without `:radius`, a rule added after the run; the
same two answers then pass.

Why v1 lost the swaps: swapping two balls of different sizes by trading their
`:at` values puts each center at the other's picture point but at its own
height, so on the floor they land a few centimeters off the other's spot
(0.036 against a tolerance of 0.020 in `p-t2-01`). Anchoring `:at` at the
foot makes "where it stands" the same point for any object on that floor,
and v2 passed every swap. The price was reading pictures: an agent sees a
ball's center easily and has to guess where a box's hidden foot is.

Failure types over both splits (v2 against coordinates): relations had 31
picture misses and 2 unparsable answers; coordinates had 26 picture misses,
3 placement misses and 1 support miss. No relational answer floated or sank
anything, because it cannot.

**Agent cost**, mean per agent of ten tasks:

| run | tokens | seconds |
|---|---|---|
| coordinates, single, public / held-out | 167k / 167k | 313 / 307 |
| relations, single, public / held-out | 154k / 155k | 179 / 192 |
| coordinates, feedback | 193k | 550 |
| relations, feedback, plain / per-line notes | 168k / 165k | 324 / 291 |

About 140k of each agent's tokens are its fixed starting context, so the
difference is a large share of the part the tasks control.

**Tokens** (public tasks, mean per task):

| | o200k coordinates | o200k relations | legacy coordinates | legacy relations |
|---|---|---|---|---|
| guide | 269 | 466 | 277 | 472 |
| scene | 233 | 181 | 219 | 167 |
| smallest edit (changed lines of the reference) | 82 | 59 | 81 | 58 |
| agent's answer (whole program) | 236 | 180 | 221 | 167 |

Scene characters: 576 against 391. The coordinate spelling spends its tokens
on `(material :color "..." (translate :offset [...] (rotate :axis [0 1 0] :angle ...)))`;
the relational one on picture points with two decimals.

**Up to three answers, public picture tasks:**

| run | passed | first answer | answers used |
|---|---|---|---|
| coordinates, FAIL and a picture | 26/30 | 24/30 | 40 |
| relations, FAIL and a picture | 26/30 | 17/30 | 47 |
| relations, picture and per-line directions | 26/30 | 19/30 | 46 |

**Refining failed single answers** (`gfl rel refine`, at most 300 judge calls):

| answers | refined to a pass | mean calls | total after refining |
|---|---|---|---|
| relations, public | 12/15 | 88 | 57/60 |
| relations, held-out | 12/16 | 85 | 54/60 (56\*) |
| coordinates, public (read back into relations) | 8/13 | 36 | 55/60 |
| coordinates, held-out (read back into relations) | 14/17 | 48 | 57/60 |
| blind search from the start scene, up to 3000 calls (published) | | | 45/60, 41/60 |

The refiner moves only `:at` points (from half a cell down to a hundredth)
and box headings, keeping each object on its support. It reads the judge's
score, which includes the hidden target picture, so it has the same
information as the blind-search baseline and more than the model had.
What was left after refining was mostly t4: 11 of the 15 answers still
failing are restaging tasks with turned boxes, where the refiner's turn steps
(20 degrees, then smaller) are local and an agent's guess at a heading can be
far off.

## The refiner as a StreetVM value

The refiner is now a StreetVM `Value` (`RefinedScene` in
`src/relational/refine.ts`), driven by StreetVM's own budget runner
`run(value, budget)` with no change to StreetVM:

- **VALUE** is the model's relational answer. `current()` is the best scene
  so far and `quality()` its judge score (2 once the judge passes it).
- **REFINE** is one judge call: try the next number (a picture point or a
  heading) one step up or down, keep it if the score rose, halve the step
  after a sweep that found nothing. Quality never falls, so the core
  invariant `quality(refine(V)) >= quality(V)` holds by construction, and a
  test checks it step by step.
- **Budget** is judge calls, counted by `run`. It is synchronous and never
  waits, as the Scheduler = Value design asks; whatever decides how many
  calls to give (a person, a deadline, a scheduler over many tasks) sits
  outside.

Ported as is, it gives exactly the same results as the loop it replaced, task
for task and call for call (the old loop could spend one call over its
budget; `run` does not).

**One change on top:** when the local search runs out of step without a
pass, it now sweeps every box's heading 15 degrees at a time once, then
searches locally again. Steps of 20 degrees and less could not cross a
heading that was a quarter turn off.

Passes out of 120 on one answer and then refining, by judge calls (with the
heading sweep):

| answers | 0 | 10 | 30 | 100 | 300 | 1000 |
|---|---|---|---|---|---|---|
| relations | 87 | 88 | 90 | 103 | 112 | 113 |
| coordinates (read back into relations) | 90 | 98 | 101 | 111 | 113 | 115 |

The 0 to 100 columns were measured before the sweep was added; the sweep only
starts after the local search stalls, so it cannot change them. With the
`:fill` rule relaxed, add 2 to every relational cell. Coordinate answers
converge faster because they start closer (the ones that pass need 36 to 48
calls on average, against about 86); by 300 calls the two are equal within one task. The
heading sweep fixed 2 more at 300 calls in each syntax, all restaging tasks.
Most of what is left involves an object mostly hidden behind a box in the
target, so moving its picture point barely moves the score.

## Locality

- **Lines per edit are the same.** The smallest edit changes 2.1 lines in
  both syntaxes on average.
- **Moving a support is safer.** Move a box that has a ball on it: in
  coordinates the ball stays in the air with no error; in relations an
  object `:on` the box without a place follows it, and one with `:at` is
  reported as "not over its top" with the direction to move it.
- **Moving the camera is not local.** `:at` is measured in the picture, so a
  new camera moves every object that uses it. In coordinates nothing moves.
  For a language where the camera is part of the edit, picture anchors would
  need a world-anchored alternative.
- **Depth is ill-conditioned near the horizon.** A picture point on a plane
  seen at a grazing angle moves a long way for a small change. The encoder
  writes three decimals where two would move an object by more than 0.5% of
  the frame: 13.5% of `:at` values in the v1 scenes (anchored at centers),
  9% and 7% in the v2 public and held-out scenes (anchored at feet).

## Limitations

- One run per cell. Gaps of 2 to 5 tasks in 60 are within noise; the picture
  gap of 5 in 60 is at the edge of it, and v1 against v2 on pictures (6 in
  30) is the largest single difference here.
- One model, which has seen far more coordinate code than this language. A
  model trained on relations, or a smaller one, may behave differently.
- The language changed once after looking at public results (center to
  foot); the held-out split was run only with v2. The `:fill` rule was
  relaxed after the runs and is reported separately.
- Relations here are the ones the tasks need. Picture reading would favour
  relations that point at visible features ("its left edge at column 2"),
  which this version does not have.

## Next

1. Let the model write qualitative relations and picture points, and always
   run the refiner after it: the measured best pipeline here.
2. ~~Give the refiner global turn moves.~~ Done: a heading sweep after the
   local search stalls, 2 more passes per syntax at 300 calls.
3. Try relations anchored at visible features (an edge, a top corner) for
   picture tasks, to get back what the foot anchor lost.
4. ~~Put the refiner in StreetVM as a REFINE step.~~ Done: see "The refiner
   as a StreetVM value". Next for it: a scheduler value that spends one
   budget across many tasks, giving calls where the score rises fastest.

## Reproduce

```sh
npm run build:cli
node dist-cli/gfl.js rel export --dir runs/rel --setting single         # relational folders
node dist-cli/gfl.js bench export --dir runs/coord --setting single     # coordinate folders
# give each agent ten folders: "read PROMPT.md, look at the pictures, write ANSWER.md"
node dist-cli/gfl.js rel collect --dir runs/rel --model rel --out rel.jsonl
node dist-cli/gfl.js bench collect --dir runs/coord --model coord --out coord.jsonl
node dist-cli/gfl.js rel refine --dir runs/rel --budget 300
node dist-cli/gfl.js rel refine --dir runs/coord --syntax coordinate --budget 300
node dist-cli/gfl.js rel texts --out texts.json --rows coord.jsonl,rel.jsonl
NODE_PATH=<where js-tiktoken is installed> node bench/relational-2026-12-28/count-tokens.mjs texts.json
node dist-cli/gfl.js rel solve scene.rgfl     # any relational program: coordinates, or errors by line
```
