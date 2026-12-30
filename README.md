# suitzero/gfl

GFL (Geometric Function Language) is a budget-aware SDF scene language designed with anytime refinement. This repository contains the GFL web app, a working visual research demo engineered to make specific relationships in computational representation visible.

## Playground

**[suitzero.github.io/gfl/playground.html](https://suitzero.github.io/gfl/playground.html)** teaches the language by example: pick a lesson on the left, edit the GFL code in the middle, and the render on the right follows as you type. The 22 lessons go from a single sphere through transforms, CSG, repetition, `define`/`let`, functions, `time` animation and level-of-detail budgets, then a primitives gallery after Inigo Quilez's Shadertoy "Raymarching - Primitives", and end with frame-relative numbers: surreal lengths and octree places, with an Anytime toggle that draws coarse to fine. The page draws the compiled GLSL with WebGL 2 and falls back to the CPU reference interpreter where WebGL 2 is missing; tabs show the node reference and the generated shader. The source is in `src/playground/`.

## Photo → program

**[suitzero.github.io/gfl/](https://suitzero.github.io/gfl/)** takes a photo and searches, in the browser, for a short GFL program whose render looks like it. The program is a scene of colored spheres and boxes in front of an optional backdrop plane. The search (`src/inverse/photoSearch.ts`, run in a web worker) adds the shape that lowers the image error most, nudges shapes one at a time and drops shapes that no longer pay for themselves; a slider trades program length against closeness. Candidates are drawn with exact ray intersections and the same lighting as the reference interpreter, so the printed program draws what the search saw, and the page redraws the final program with the interpreter to show it. A single object on a plain background comes out recognizable; busy photos come out as rough blobs.

"Start from a program" seeds the search with GFL instead of an empty scene. That is where the Phase 3 vision model's output goes: the model guesses, the search refines. The result opens in the playground through a `playground.html#code=…` link (`src/playground/share.ts`).

The older four-panel research layout described below is no longer on the page; its modules are still in the repository. Both pages are rebuilt and published to the `gh-pages` branch on every push to `main` (`.github/workflows/pages.yml`).

## Photo → program under a character budget

**[suitzero.github.io/gfl/budget.html](https://suitzero.github.io/gfl/budget.html)** gives the photo search a hard cap on program length, from 60 to 800 characters, and shows the closest program under each cap side by side with the curve of error against length. Length is the minified source (`src/inverse/charCount.ts`): comments and spare spaces are free, every character the parser reads costs one. Every entry is parsed, rendered by the reference renderer at the judge's 96 × 96 and scored there. Over 8 pictures the mean error falls from 20.4% at 100 characters to 12.6% at 200 and 9.5% at 800; the uncapped search spends about 700 characters for 10.2%. About half of every program is names and keywords rather than numbers. `gfl budget score` scores any agent's program against the same targets. Write-up: [docs/char-budget.md](docs/char-budget.md).

## Tiny games in GFL

**[suitzero.github.io/gfl/daily.html](https://suitzero.github.io/gfl/daily.html)** is a daily problem in GFL, like LeetCode's: one small task per date, a scene to match, a wave that moves with `time`, a game rule to write for a cart, or a spatial edit from the judge's generator. The judge grades it in the page, and after a pass the page shows the answer's characters and tokens next to a reference answer's. A "막힌 곳" box keeps notes on where the language felt clumsy. Write-up: [docs/daily.md](docs/daily.md); code: `src/daily/`.

**[suitzero.github.io/gfl/games.html](https://suitzero.github.io/gfl/games.html)** plays carts: GFL scenes with a `(state ...)` form naming some numbers and a `(step ...)` form saying how each changes per frame from the buttons. The same buttons always give the same frames, so a cart is exact ground truth for recovering a game from play. Four carts (Paddle, Dodge, Flap, and Bounce, which has no buttons) are 411 to 569 characters each and can be edited and run on the page. The page also shows carts *recovered from play*: an agent watches each cart played on random buttons, never reads its source, and writes the shortest cart it can under budgets from 100 to 800 characters (`gfl games infer`). It recovers Bounce's four motions and Flap's bird physics to the digit, Paddle's ball bouncing off the paddle only when the paddle is under it, a rule that reads two other objects, and both games' score bars as counters of hits. Spending the same 48 seconds of watching as one long run instead of three short ones gives a better cart on every game, and an agent that picks its own buttons gets Dodge's hidden rule for the block's new place digit for digit (`gfl games play`). The same agent recovers short *videos* (`gfl games video`): it watches 8 seconds, writes a cart, and the cart keeps matching the 8 seconds it never saw, finding a pendulum's swing and an orbit's period to four digits. Write-up: [docs/games.md](docs/games.md); code: `src/game/`.

## GFL-Spatial: a benchmark for models

**[suitzero.github.io/gfl/bench.html](https://suitzero.github.io/gfl/bench.html)** is a fixed, versioned benchmark built on the render judge: 60 public and 60 held-out scene edits in four tiers (one edit in words; three edits with turned boxes; match a target picture; restage a picture with turned boxes). A model gets the program, the instruction and a picture, returns the edited program, and the judge grades it against a spec, catching answers that only look right. `gfl bench run` calls the Anthropic, OpenAI and Gemini APIs or any OpenAI-compatible server; results say why each failed task failed. First numbers, Claude Code agents with one answer: 49/60 public, 44/60 held-out, with nearly every miss on picture tasks. Write-up: [docs/benchmark.md](docs/benchmark.md).

## Frame-relative numbers

A plain constant like `:radius 1` means nothing without a reference. GFL can instead say where something is as a path down a tree inside a `frame`: `~+-+` is a surreal number (3/4 of the frame's half size), `@73` is an octree cell. Each extra sign or digit is one more level of precision, every prefix is a valid coarser program, and Conway's simplicity rule picks the shortest literal a picture of a given size can tell apart. The design, the measurements and what is still planned are in [docs/surreal-coordinates.md](docs/surreal-coordinates.md).

```lisp
(frame :size ~++
  (scene
    (camera :position [4 5 9] :fill 0.75)        ; the frame fills 75% of the picture
    (sphere :radius ~+-- :center @5)
    (frame :at @5 :size ~+-                      ; zoom into cell 5
      (sphere :radius ~+-- :center [~ ~+-+ ~]))))
```

## Edit benchmark: which spelling can a model edit best?

`gfl eval` sets up scene-editing tasks for a coding agent, gives it a pass/fail check command and nothing else, and logs every attempt outside the agent's reach. Six tasks (nudge an object, rest it on another, make it a third of the picture, match a target picture) in four number spellings (decimals, frame decimals `~0.6`, surreal tree paths `~+-+ @73`, relations `on`/`fill`) and three feedback modes, 54 trials:

| spelling | passed | first try | scene tokens | guide tokens |
|---|---|---|---|---|
| decimal | 12/12 | 9/12 | 205 | 172 |
| frame decimal | 12/12 | 11/12 | 247 | 288 |
| relational | 11/12 | 10/12 | 203 | 352 |
| tree | 17/18 | 17/18 | 197 | 522 |

With a rendered picture after each check every spelling passes every task. Without one, picture-relative edits are where agents fail, and `fill` turned "a third of the picture tall" from 3 to 5 checks or a fail into one check, because the compiler owns the camera math. A blind coordinate search needed 814 and 8,318 renders for the two picture-matching tasks. The benchmark also found that `:fov` drew half the stated angle; that is fixed, and `:fov 45` now means 45 degrees top to bottom. GFL's default is now decimals plus relations plus a gridded render in the loop. Setup, metrics, every trial and what is next: [docs/edit-benchmark.md](docs/edit-benchmark.md).

```lisp
(scene
  (camera :position [0 1.3 4.25] :fov 50)
  (on floor-plane
    (on table cup))                    ; heights solved from bounding boxes
  (fill 0.33 balloon))                 ; size solved from the camera
```

## Render judge: grading edits with nobody looking

`gfl judge` grades an edited scene against a spec, a short list of clauses like `(rests-on ball table)`, `(fill balloon 0.29..0.38)`, `(visible orange-ball 0.9)` or `(looks-like :iou 0.8)`, and returns PASS or FAIL, a soft score for search and one line per unmet clause. Geometric clauses read the compiled program and cost 0.14 ms; only picture clauses render (32 to 43 ms).

| result | |
|---|---|
| agrees with the benchmark's hand-written checks | 69 of 69 recorded attempts |
| wrong edits accepted, picture-only grading | 11 of 36 |
| wrong edits accepted, spec with supports | 0 of 36 (no right edit rejected) |
| generated tasks passed by a blind search that only sees the judge | 177 of 200 single edits, 74 of 100 two edits |
| generated two-edit tasks passed by Claude agents | 24 of 24 |

A generator writes tasks (scene, instruction, reference answer, spec) and keeps one only if the judge fails its start and passes its answer, so the edit loop now runs without a person writing tasks or checking results. Setup, every table and what is next: [docs/judge.md](docs/judge.md).

## Anytime VM: grains on workers that may die

GFL's runtime is meant to work like Erlang/OTP or Orleans: small computations with names, spread over whatever machines are around, supervised. In the prototype a grain's name is a quadtree path over the picture, and the path is at once the square it draws, its resolution and (by its first digits) the worker it runs on. Every level is a complete picture, so the first one of the Shadertoy-style gallery was up after about 100 ms with 4 workers against 4.3 s for one full render, and a worker that crashes, lies or stalls only leaves its squares one level coarser until the supervisor hands them to someone else; the final picture still matches a single-threaded render pixel for pixel. Try crashing workers on the [demo page](https://suitzero.github.io/gfl/vm.html); the design, the measurements and the path to model inference are in [docs/anytime-vm.md](docs/anytime-vm.md).

## ML tasks: tensor fields, graded like scene edits

A tensor field is the shader idea applied to arrays: a pure function from indices to a number, evaluated once per element in float32, `(tensor y [i T] [j H] (sum [k D] (* (x i k) (w k j))))`. That is enough to write a one-block language model with causal multi-head attention in 36 lines, and because no element shares state, the result is the same bits however the elements are split: on the VM it matched a single-threaded run in 18 of 18 runs with 1 to 4 workers, a worker killed and a worker returning wrong numbers. NumPy's float32 matrix product changes 59,331 of 65,536 elements when computed one row at a time. `gfl ml` grades answers in GFL or NumPy against nine tasks (matrix product to a tiny language model, and a model served in batches) with clauses for the example, fresh inputs, other sizes, float32 stability, causality, determinism and, for serving, the same bits for a request whatever shares its batch:

| result | |
|---|---|
| wrong answers accepted, example only | 15 of 24 |
| wrong answers accepted, full spec | 0 of 24 (no right answer rejected) |
| Claude agents, GFL | 8 of 8 passed, 1.1 checks, 18.9 lines, 33.7k tokens per task |
| Claude agents, NumPy | 8 of 8 passed, 1.4 checks, 17.6 lines, 33.3k tokens per task |
| the eight reference answers on the GPU (compiled to GLSL, one float-texture pass per tensor) | all within 1.4% of the judge's tolerance; matmul and linear-relu to the bit |
| blocks of tensors (layer norm written once, `(norm a x g1 b1)`), fresh agents on block and tiny-lm | both passed on the first check, 37 and 47 lines (42 and 52 before) |
| serving in batches (each row's bits must not depend on its batch) | GFL holds by construction (13 lines); NumPy's batched product fails, and the passing NumPy agent loops over requests, 2.7x slower at B = 256 |

Setup, every table, what GFL still lacks for ML and what is next: [docs/ml-judge.md](docs/ml-judge.md).

## The Core Idea

The demo does not aim for architectural completeness. Instead, it optimizes for illustrating three key relationships:

1. **budget -> representation complexity:** How computational constraints dictate the structural detail of a scene.
2. **budget -> error:** The trade-off between available resources and the reconstruction accuracy of the render.
3. **program complexity -> reconstruction quality:** How programmatic abstractions (like loops and macros) can dramatically reduce cost while maintaining high quality (compression as explanation).

## Project Layout

The application interface is divided into a four-region layout:
- **Target:** Displays the reference image or goal.
- **Render:** Shows the current GFL scene output.
- **Controls:** Provides interactive budget sweeping and parameter tuning.
- **Metrics:** Visualizes real-time performance and error graphs.

The repository is divided into dedicated workstreams:
- `src/app/`: Foundation workstream. Handles the app shell and four-region layout.
- `src/gfl/`: WS-A. The core GFL compiler, AST types, and SDF mapping.
- `src/render/`: WS-B. Renderer handling the raymarcher, budget system, and structural LOD.
- `src/ui/`: WS-B. UI components for metrics graphs and budget controls.
- `src/inverse/`: WS-C. Inverse-programming loop, error metrics, and the compression demo.
- `src/photon/`: WS-D. Photon and shot-noise simulation modules.

## Running Locally

To run the project locally, install dependencies and start the dev server:

```bash
npm install
npm run dev
```

## Building

To create a static production build:

```bash
npm run build
```

## Testing

To run headless tests (via Vitest):

```bash
npm run test
```

`npm run test:gl` draws the generated shaders in headless Chrome and compares them with the reference interpreter. It uses the installed Chrome, or the binary in `CHROME_PATH`.

## Command Line

```bash
npm run build:cli
node dist-cli/gfl.js render examples/carousel.gfl --size 64 --out out/a.png
```

This needs only Node. It writes the image and three control maps (skip them with `--no-maps`):

| File | Format |
| --- | --- |
| `a.png` | 8-bit RGBA |
| `a.depth.png` | 16-bit gray, distance along the view direction = value / 65535 × 100; background 65535 |
| `a.normal.png` | 8-bit RGB, camera-space normal × 0.5 + 0.5; background black |
| `a.material.png` | indexed, palette color + 1; background 0 |

`--frames 32 --fps 30` renders an animation to `a_0000.png`, `a_0001.png`, ... and adds `a_0001.motion.png`: 16-bit RGB in the KITTI flow encoding, dx = (R − 32768) / 64, dy = (G − 32768) / 64, valid where B = 1. Adding (dx, dy) to a pixel gives the position of the same surface point in the previous frame. The first frame has no previous frame, so its map is all invalid. `--time` sets the start time in seconds.

`compact`, `views` and `sheet` work with frame-relative numbers:

```bash
node dist-cli/gfl.js compact scene.gfl --size 64        # places as @digits, lengths as ~signs, half-pixel precise
node dist-cli/gfl.js views scene.gfl --out views.png     # top, front, side and camera, each with an 8 x 8 grid
node dist-cli/gfl.js sheet scene.gfl --literal 2 --out sheet.png   # 8 renders, one per next digit of a literal
```

`eval` runs the edit benchmark (`gfl eval help`):

```bash
node dist-cli/gfl.js eval setup --run runs/a --rep all --mode render,code   # one folder per trial
node dist-cli/gfl.js eval check runs/a/nudge-left.tree.render                # what the agent runs: PASS or FAIL
node dist-cli/gfl.js eval report runs/a --out runs/a/summary.md
node dist-cli/gfl.js eval baseline                                           # coordinate search on the picture tasks
```

### Training data

```bash
node dist-cli/gfl.js gen --n 100000 --out data/
```

This writes random (program, image) pairs as [WebDataset](https://github.com/webdataset/webdataset) shards of 1000 pairs, `shard-00000.tar.gz` and so on. Each pair is three files:

| File | Content |
| --- | --- |
| `000000042.gfl` | the program |
| `000000042.png` | 64×64, 4-bit indexed, the 16-color palette in `src/gfl/palette.ts` |
| `000000042.txt` | the same image as text: 64 lines of 64 hex digits, `0` is the background |

Pixels are shaded and then snapped to the nearest palette color. The shards depend only on the options, including `--seed`, and not on the number of workers. `stats.json` records the throughput and the failure count; the command exits with 1 if any program failed to compile or render. On a 4-core cloud container, 100,000 pairs took 260 s (385 pairs/s) with 0 failures; 92,482 of the programs were distinct.

The programs use every node that affects the image. They do not use `refine`, `define`, `let` or `time`. Programs whose image is almost empty or one flat color are redrawn.

## Phase-1 Milestone Summary

Phase 1 of the GFL MVP is now complete. The following capabilities have been successfully integrated:
- **Scaffold:** Initial project structure and static build pipeline.
- **First Render:** Baseline GFL to GLSL compilation and WebGL rendering.
- **Anytime Core:** Budget-aware structural LOD and real-time budget sweeping.
- **Inverse Loop:** Error metrics and an iterative optimization loop for target matching.
- **Compression as Explanation:** A demo proving that structural compression (e.g., using macros for repeats) reduces programmatic complexity without increasing reconstruction error.
- **Phase-1 Complete:** All foundational pipelines are now wired into the four-region app shell layout.