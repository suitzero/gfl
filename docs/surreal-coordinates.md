# Frame-relative numbers: writing where things are as paths down a tree

Status: design note with a working prototype (December 2026). Section 9 lists
what is built and what is only planned.

## 1. The problem with constants

`(sphere :radius 1 :center [0.6273 -1.1 0.3])` looks precise and says almost
nothing.

- **No reference.** Radius 1 is big or small only once you know the size of
  the scene, where the camera is and how many pixels the picture has. None of
  that is in the literal. A person fills the gap by dragging a slider and
  looking; a model that reads tokens cannot.
- **No precision.** `0.6273` claims four digits. Maybe two would draw the same
  picture; maybe the object is close to the camera and needs six. The digits
  are noise or not enough, and the code does not say which.
- **The wrong order for a model.** A language model writes left to right and
  should make the big decision first. A decimal does, inside one number, but
  the tokenizer cuts digits wherever it likes, and the three axes of a point
  are three separate decisions in a row.

The goal: a literal should say *where in the pyramid the thing probably is*.
More precision means going deeper, and every prefix is still a valid, coarser
answer.

## 2. A literal is a path, and a path is an interval

Take the binary tree of Conway's surreal numbers (the dyadic part, which is
all a computer needs). A number is written by its sign expansion, the path
from the root 0:

| signs | value | | signs | value |
|---|---|---|---|---|
| (empty) | 0 | | `+-` | 1/2 |
| `+` | 1 | | `+-+` | 3/4 |
| `++` | 2 | | `+--` | 1/4 |
| `-` | -1 | | `--+` | -3/2 |

The first run of equal signs walks out by whole units; every sign after the
first change halves the step. Three facts carry the whole design:

1. **A prefix is an interval.** The node `+-+` is 3/4, and everything below it
   lies in (1/2, 1). Writing a prefix states the uncertainty explicitly; each
   further sign halves it. `treeNode()` returns that interval.
2. **Depth is precision, and truncation is coarsening.** Drop signs from the
   end and you get the ancestor: a simpler number that is still inside every
   interval above it. A program read at depth k is a valid program, which is
   exactly what anytime evaluation needs (section 6).
3. **Simplicity picks the literal.** Conway's simplicity rule: in any interval
   there is exactly one number with the shortest expansion, and it is found by
   walking down from 0. If you know how far a value may move before anyone
   could see a difference, the simplest number in that interval is the
   shortest honest way to write it (`simplestBetween()`). This is minimum
   description length with a built-in, canonical answer.

Two smaller consequences:

- **The log scale is already there.** The left spine below `+` is `~+-`,
  `~+--`, `~+---`: 1/2, 1/4, 1/8. Size grades ("small, smaller, much smaller")
  are counted minus signs, so a model can pick an order of magnitude with one
  token and refine the mantissa afterwards.
- **Surreals have infinitesimals and infinities.** Real code is full of
  magic constants that stand in for them: `0.001` for "touching", `100` for
  "far away", a huge distance for a directional light. Proposed (not built):
  `ε` as a literal for "infinitely close", so "resting on the floor" is
  `floor + ε` and the compiler turns it into the right contact offset for the
  renderer, and `ω` for "at infinity", so a sun or a horizon is a direction
  with no fake distance.

## 3. Frames: the one constant that remains

A tree path needs a root. In GFL that root is a **frame**: a cube with a
center and a half size, like `box :size`. Every literal inside is measured in
it.

```lisp
(frame :size ~++                       ; a cube of half size 2
  (sphere :radius ~+- :center @7))      ; radius 1, centered in the upper right front cell
```

Inside a frame the integer run is short (lengths are about the frame's size),
so almost every sign is a bisection bit. Frames nest, and a frame can sit on a
place, which is the quadtree "zoom in and use another 64 × 64 grid" step:

```lisp
(frame :at @5 :size ~+-                 ; zoom into cell 5 at half the size
  (sphere :radius ~+-- :center [~ ~+-+ ~]))
```

Functions use the frame of the place they are called from, so a component
written in frame units works at any scale, like `em` in CSS.

What the root frame is anchored to is the only real constant left, and it
should be a choice, not a number:

- **the world** (the default, half size 1),
- **the picture**: `(camera ... :fill 0.6)` moves the camera along its
  direction until the frame fills 60% of the picture height. This is the
  first piece of relational intent: you say how much of the picture the thing
  takes, and the compiler finds the distance (built),
- **another object**: `(on support item ...)` rests items on a support's top
  and `(fill fraction item)` sizes an item against the picture, both from
  bounding boxes read off the parameters (`src/gfl/bounds.ts`; built). "Next
  to" and frames anchored to an object's bounds are planned.

## 4. Points: three trees interleaved

A point is three numbers, but the three axes should be refined together, not
one after the other. Interleave one sign of x, y and z per level and each
level picks one of the eight octants of the current cell: an octree, in
Morton order. Three signs make one octal digit:

```
@7361   level 1: 7 = +x +y +z    level 2: 3 = +x +y -z    ...
        bit 0 = x, bit 1 = y, bit 2 = z, set bit = +
```

- One digit refines all three axes at once, and the eight children of a cell
  are independent, so they can be evaluated in parallel.
- An address is shorter than the decimals it replaces: `@706221754` instead of
  `[0.11 0.91 0.56]` at the same visible precision.
- Cell centers never lie on the frame's middle planes, so a point with x = 0
  is only ever approximated. For those, a place can also be written per axis,
  `[~ ~-+ ~]`, where a bare `~` literal is measured from the frame's center and
  `~` alone is exactly 0. The compactor picks whichever form is shorter.

The same octal packing works for single numbers: a digit stands for three
signs (`~+-5` is `~+-+-+`). The opening run and its first change stay as
signs because they carry the scale; the rest is packed. One sign is one bit
per character, which is three times less dense than a decimal digit, so
packing matters for token count (section 8).

Eight-way choice is the unit everywhere: one octree level, one packed digit
of a length, one pick from an eight-picture contact sheet (section 5). A wider
step (a byte per axis per level, 256 choices) fits low-precision parallel
hardware: each level adds one int8 lane of precision. That ties this to the
anytime VM and photonic work, and is planned, not built.

## 5. Looking: making the tree visible to a model

A model gets intuition the way a person does, by changing something and
looking. Each view below is built so that what the model sees and what it
writes are the same symbols.

- **A grid at patch size.** Vision models cut an image into a grid of patches.
  An 8 × 8 grid numbered 0 to 7 drawn on the render makes "where" in the
  picture a word the model can say. In the playground this is the Grid toggle;
  `withGrid()` burns it into any image.
- **Orthographic views with the address grid.** `gfl views scene.gfl` draws
  top, front and side views of the frame and the camera picture, each with
  the grid. On a frame view, column c written in binary is the x signs of the
  first three address digits (1 = +); rows work the same for y or z. So a
  model can read `@` digits straight off the picture: placement uses the
  orthographic views (like a technical drawing), and only "does it look good"
  uses the perspective one.
- **Contact sheets as a model's slider.** `gfl sheet scene.gfl --literal 3`
  renders the eight children of one literal, one octal digit deeper, labelled
  0 to 7, in value order. The model answers with a digit and appends it. That
  is a slider implemented as a step down the tree: three picks give nine more
  bits, more precise than a hand on a slider.
- **People keep sliders.** A human drags the exact value; snapping a slider
  to tree levels (and showing the literal it lands on) is planned.

## 6. Anytime and parallel refinement

`parseGFL(source, { depth: k })` reads every literal at k levels: k signs per
`~` (at least one, so positive lengths stay positive) and k digits per `@`.
Level k is the scene with every coordinate known to k bits.

`refinementSteps()` pairs that with the picture: each step reads literals one
level deeper and splits every pixel into four, until both are exact.

- Every step is a complete, valid program and picture, so you can stop at any
  moment and have the best answer so far.
- The work units of a step (four child pixels per pixel, one more sign per
  literal) do not depend on each other. All the pixel work together is 4/3 of
  the final picture's.
- The playground's Anytime toggle shows this live on the CPU interpreter.

Measured on the "Places in an octree" lesson (RMS color error against the
final 128 px picture; work in units of one final picture):

| step | literal depth | size | RMS error | work so far |
|---|---|---|---|---|
| 1 | 0 | 8 | 80 | 0.00 |
| 2 | 1 | 16 | 110 | 0.02 |
| 3 | 2 | 32 | 49 | 0.08 |
| 4 | 3 | 64 | 7.5 | 0.33 |
| 5 | 3 | 128 | 0 | 1.33 |

Each literal's interval shrinks at every level, but the picture error does not
fall at every step: at depth 1 the objects move to their octants and can
cover more wrong pixels than the depth-0 picture with everything in the
center. A guarantee would need a bound from the interval to the picture, which
is planned. The steps run one after another on one thread today; workers or
GPU tiles per step are planned.

## 7. Three layers

| layer | what it says | who edits it | status |
|---|---|---|---|
| intent | relations: "fills 60% of the picture", "on the floor", "three in a row, the middle one biggest" | a model or person, in words | `camera :fill`, `on`, `fill` built; others planned |
| address | frame-relative tree paths: `@73`, `~+-5` | a model, by looking at grids and sheets | built |
| exact | the solved numbers, like a package lock file | the compiler | the parsed AST is this layer (`serializeGFL`); a lock file next to the source is planned |

People work in the exact layer with sliders, models in the address layer with
pictures, and both edit the same scene at different resolutions.

## 8. Measurements

`gfl compact scene.gfl --size N` rewrites places and lengths as the simplest
literals within half a pixel at N pixels (at the frame's nearest corner, so it
is conservative). Angles, directions and colors stay as they were.

Five programs from the photo search (2 decimals per number), averaged:

| picture size | characters | characters in numbers | pixels that differ |
|---|---|---|---|
| original | 574 | 127 | - |
| 16 | 551 | 111 | 3.3% |
| 32 | 556 | 117 | 1.6% |
| 64 | 564 | 124 | 0.9% |
| 128 | 575 | 136 | 0.4% |
| 256 | 581 | 141 | 0.3% |

("Differ" means any channel off by more than 24 of 255, at that size.)

What this shows, honestly:

- On machine-made numbers the tree form is at parity or a little shorter, and
  its length now follows the picture: small pictures get short code. The
  decimals cost the same at every size.
- On hand-written round decimals it loses: the "Primitives" lesson goes from
  36 to 47 characters of numbers, because 0.6 is not a dyadic number. The gain
  there is not length but meaning: every literal says its frame and its
  precision.
- Characters are not tokens. No tokenizer is available in this environment,
  so real token counts are still to measure.

**The metric to keep.** Plot code length against picture error over picture
sizes: a rate-distortion curve. A better language is a lower curve: fewer
tokens for the same visual information. Tokens per visual information is the
number GFL can own, and it measures the language, the compactor and a model
writing GFL with one ruler. The photo search's λ (code length against image
error) already optimizes one point on this curve; with tree literals, code
length becomes the bits actually needed, log2(frame / tolerance) per axis.

## 9. What is built and what is planned

Built in this change:

- `src/gfl/surreal.ts`: sign expansions, tree intervals, the simplicity rule,
  octal packing, octree addresses and sub-frames.
- Parser: `~signs` lengths, `@digits` places, `[~ ~ ~]` places per axis,
  `(frame :at :size body)`, `camera :fill`, and `parseGFL(src, { depth })`.
  All of it compiles away to plain numbers, so the GLSL compiler and the
  interpreter are unchanged.
- `src/gfl/compact.ts` and `gfl compact`: pixel-tolerance rewriting and code
  statistics.
- `src/gfl/views.ts`, `gfl views`, `gfl sheet`: orthographic views, grids,
  contact sheets, anytime steps.
- Playground: Anytime and Grid toggles, two lessons ("Numbers with a frame",
  "Places in an octree"), reference entries; `examples/surreal-snowman.gfl`.

Planned:

- `ε` and `ω` literals; relations beyond `:fill` (on, next to, in a row);
  frames anchored to an object's bounds.
- A lock file for the exact layer; sliders that snap to tree levels.
- A frame for angles (the turn), so `~` can mean fractions of a turn in
  `rotate :angle`. Today a `~` literal is always a length in frame units, even
  where a parameter is not a length, so angles stay plain numbers.
- Per-literal tolerance (a far object needs fewer digits than a near one; the
  compactor now uses one conservative tolerance for the whole program).
- Parallel steps on workers or the GPU, an error bound per step, byte-wide
  levels for int8 hardware.
- A model in the loop is now measured: `docs/edit-benchmark.md` compares
  these literals with decimals, frame decimals and relations on scene edits.
  Short version: tree literals are a good inner form for anytime and
  compaction, but not the best surface for a model to write.
