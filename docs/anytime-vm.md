# An anytime VM: tree-addressed grains on workers that may die

December 2026. Code: `src/vm/`, command `gfl vm`, demo page `vm.html`
([live](https://suitzero.github.io/gfl/vm.html)). Raw data:
`bench/vm-2026-12-23/`.

**Update, December 28:** the supervisor and the tree addressing now live in
StreetVM, the anytime VM this runtime belongs to
([suitzero/StreetVM](https://github.com/suitzero/StreetVM),
`src/runtime/distributed/`, design note `docs/distributed-runtime.md`). GFL
depends on it as `@suitzero/anytime-vm` and keeps only the picture side:
the grain kernel (render a tile), the spot-check health clause, the picture
and the demo. The behaviour and the numbers below are unchanged; the
crash, liar, restart and straggler guarantees are now tests in StreetVM.
Since the same day, StreetVM's scheduler is itself a Value (`SchedulerValue`):
each scheduling decision is one synchronous `refine()`, and the event loop
only decides when to call it. `AnytimeVM` keeps its API on top.

## Summary

GFL needs a body to run on: a runtime that spreads work over whatever
machines are around (threads, a laptop, phones, spot GPUs) and keeps going
when some of them disappear. Erlang/OTP and Orleans are the models. This
note describes the design and a first prototype for the shader case.

The whole VM does one thing: **it takes small computations named by tree
addresses, spreads them over any machine, and refines each one for as long as
it is given time.**

- **One name for where, how precise and where it runs.** A grain's address is
  a quadtree path over the picture. The path is the square it draws, its
  length is the resolution (and how many levels of the program's tree
  literals are read), and its first two digits pick the worker by rendezvous
  hashing. Going one digit deeper is "more precise"; splitting the first
  digits is "more machines".
- **Anytime is the fault tolerance.** Every level is a complete picture. The
  first picture of the Shadertoy-style test scene was on screen after
  **103 ms** with 4 workers, against **4.3 s** for one full render on one
  thread. A worker that dies only leaves its squares one level coarser until
  someone redoes them.
- **It survives crashes, liars and stragglers, and the final picture is
  exact.** In 54 of 56 benchmark runs the final picture equals the
  single-threaded render pixel for pixel; the other 2 had a lying worker and
  spot checks switched off, which is what the checks are for.
  - A worker killed with no warning is noticed **about 405 ms** later (the
    heartbeat timeout is 400 ms); its 2 in-flight grains go to others. With 2
    workers, a crash plus an OTP-style restart cost **+7%** total time; without
    the restart, **+41%**.
  - A worker returning 5% wrong pixels gave **765 wrong pixels** with no
    checks; with **2 checked pixels per grain** (0.8% extra work) it was
    caught and the final picture had **0 wrong pixels**, because every grain
    the liar had delivered before was redone too.
- **This machine is the ceiling, not the VM.** On the 4 vCPUs here, 4
  threads give 2.1x, not 4x, even with no VM logic at all (each grain costs
  1.7x more CPU when 4 run at once). The anytime VM gets 1.79x; the coarse
  levels cost 16% of wall time on top of rendering only the last level.
- **The same scheduler fits model inference.** Layer and attention tiles are
  grains, early exit is the anytime level, and logit spot checks are the
  health clause. Section 7 says what carries over and what does not
  (bandwidth, and layers depend on each other in a chain).

## 1. Grains and addresses

A grain is a pure function of its address: render a 16 x 16 tile.

```
path ""      the whole picture at 16 px        level 0
path "3"     the bottom right quarter at 32 px level 1
path "12"    x = 2, y = 1 of a 4 x 4 grid, 64 px  level 2
digit d: bit 0 = right half, bit 1 = bottom half
```

Every grain has the same pixel count, so one more digit is a quarter of the
area at twice the resolution. A grain at level L reads the program's `~` and
`@` literals at L levels (docs/surreal-coordinates.md), so the program and the
picture get finer together, and the last level reads the program exactly.
The 256 px picture is 341 grains in 5 levels, and the pixel work of all
levels together is 4/3 of the last level's.

Screens are 2D, so this is the quadtree cousin of the octree places in GFL's
literals. For 3D work, such as evaluating the distance field on a grid or
splitting a scene between machines, the same scheme uses octree paths.

## 2. Placement: the address is the directory

The first two digits of a path (16 keys) are hashed with each live worker's
id; the highest score owns the key (rendezvous hashing). There is no central
table, and when a worker leaves, only its keys move, spread over the
survivors. A subtree stays on one worker, which is where caches (compiled
scene, the parent tile, scene data for that region) would pay off.

Placement is a preference, never a wait: owners take their own grains first,
then idle workers steal from the coarsest ready level. With 4 workers 89% of
grains ran on their owner.

## 3. Supervision

The supervisor (StreetVM's `Supervisor`, used by `src/vm/vm.ts`) follows OTP's "let it crash":

| failure | how it is noticed | what happens |
|---|---|---|
| crash | no heartbeat for 400 ms | worker is fenced (terminated, later messages ignored), its grains go to the front of the queue, a replacement starts (one_for_one, at most 8 restarts) |
| wrong answers | a spot check fails | treated as a crash, and every grain it delivered earlier is redone |
| slow | a grain running 4x the usual turnaround while a worker is idle | the grain is also sent to the idle worker, first answer wins (hedging) |
| broken program | the worker reports an error | treated as a crash |

**Health clause.** The judge (docs/judge.md) grades a picture against a spec;
the VM's version is the clause `(agrees :samples k)`: the supervisor renders k
random pixels of each returned tile itself and compares them exactly. The
renderer is deterministic, so any difference is a fault. This is
deterministic replay, as in lockstep simulation, on a sample.

**Never blank.** Results are painted over their squares, finest level wins.
A deeper grain only becomes ready after its parent finished, so the picture
can lose time but never detail.

## 4. Setup

- Scene: the playground's "Primitives gallery" (after iq's Shadertoy
  "Raymarching - Primitives"), 256 x 256, tile 16, so 341 grains in 5 levels.
  It is the heaviest lesson: one full render takes 4.0 to 4.6 s on one thread.
- Workers: Node `worker_threads` under Bun, on a 4-vCPU cloud container. The
  supervisor is the main thread. In the browser the same code runs on Web
  Workers.
- Defaults: 2 grains in flight per worker, heartbeat every 50 ms, dead after
  400 ms, 2 spot-check pixels per grain, hedging on, restart on.
- Faults are injected inside the worker: `crash` terminates the thread
  without telling the supervisor, `lie` changes a share of the pixels, `slow`
  renders each grain 8 times.
- Every run's final picture is compared with `renderFrame` on one thread.
- 3 runs per row (1 for the lie rows); medians shown. `gfl vm bench --out
  bench/vm-2026-12-23` reproduces it.

## 5. Results

**Speed.** Times in ms. "Half" is when half of the final picture was at full
detail.

| workers | first picture (16 px) | 64 px | half | done | speedup vs 1 thread |
|---|---|---|---|---|---|
| 1 | 79 | 462 | 4499 | 6003 | 0.71 |
| 2 | 76 | 321 | 2395 | 3152 | 1.36 |
| 3 | 84 | 352 | 1405 | 2243 | 1.91 |
| 4 | 103 | 369 | 1502 | 2391 | 1.79 |
| 6 | 128 | 429 | 1745 | 2343 | 1.83 |
| 8 | 181 | 540 | 2011 | 2809 | 1.52 |
| 4, last level only | - | - | 1407 | 2056 | 2.08 |
| 1, last level only | - | - | 3030 | 4648 | 0.92 |

![Levels as they arrived with 4 workers](../bench/vm-2026-12-23/levels.png)

*The picture when each level was complete (4 workers; times in ms above each).*

- The first picture comes 40x sooner than a full render, and is a correct
  coarse picture, not a blur.
- One worker running every level takes 29% more CPU time than one doing only
  the last level (theory: 33%). With 4 workers, the wall-time cost of the
  coarse levels is 16%.
- The CPU, not the VM, limits scaling: the same 341-grain run used 4.3 s of
  worker CPU on one thread and 7.4 s on four (last level only). More than 4
  workers only adds contention.
- Tile size: 8 px tiles took 2683 ms (more messages), 32 px tiles 2483 ms
  with the first picture at 187 ms instead of 103 ms. 16 is the middle.

**Crash.** Worker 1 is terminated once half the grains are done.

| workers | crash | restart | done | vs no crash | noticed after |
|---|---|---|---|---|---|
| 4 | no | | 2391 | | |
| 4 | yes | on | 2436 | +2% | 410 ms |
| 4 | yes | off | 2315 | -3% | 403 ms |
| 2 | no | | 3152 | | |
| 2 | yes | on | 3382 | +7% | 406 ms |
| 2 | yes | off | 4439 | +41% | 399 ms |

With 4 workers on 4 vCPUs, three threads are as fast as four, so losing one
costs nothing measurable (the restart even costs a little, for starting a
thread). With 2 workers the loss is real, and the restart wins most of it
back. Detection is the timeout: 400 ms from the last heartbeat, checked every
20 ms, so 391 to 413 ms after the kill.

**Lies.** Worker 1 returns wrong pixels on every grain it renders.

| wrong share | checks per grain | wrong pixels in the final picture | caught after | earlier grains redone |
|---|---|---|---|---|
| 100% | 0 | 16128 of 65536 | never | |
| 100% | 1, 2, 8 | 0 | its first grain (143-171 ms) | 0 |
| 5% | 0 | 765 | never | |
| 5% | 1 | 0 | 982 ms | 29 |
| 5% | 2 | 0 | 924 ms | 24 |
| 5% | 8 | 0 | 379 ms | 7 |

A tile with a share f of wrong pixels passes k checks with probability
(1 - f)^k, so a small lie slips through for a while; redoing everything the
liar delivered is what makes the final picture right anyway. Checks cost 2 of
256 pixels per grain (0.8%). A picture that was complete before the liar was
caught can contain its wrong pixels until the redo arrives; the "first
picture" time for the 1-check row is 1057 ms because level 0 came from the
liar and was redone.

**Stragglers.** Worker 1 renders every grain 8 times.

| hedging | done | vs healthy | slow worker declared dead |
|---|---|---|---|
| off | 2736 | +14% | 1 of 3 runs |
| on | 2790 | +17% | 2 of 3 runs |

Two honest findings:

- Hedging barely matters here, because work is pulled: a slow worker only
  ever holds its 2 grains in flight, and idle workers steal everything else.
  A straggler costs its share of throughput, not a long tail.
- The failure detector cannot tell slow from dead. A worker's heartbeats go
  out between grains, and a slow worker's grains (8 renders, under CPU
  contention) sometimes passed 400 ms, so it was declared dead and replaced.
  Here that happens to be harmless, even useful, because the replacement is
  not slow. On a real slow machine, a heartbeat from a separate thread and an
  adaptive timeout (phi accrual) would fix it.

## 6. What this prototype is not

- One process, threads only. Messages are structured clones, not a network:
  no partitions, no message loss, no clocks that disagree. A worker can be
  silent but never partitioned and alive.
- The supervisor is a single point of failure. Orleans and OTP distribute the
  directory and supervise the supervisor; here a supervisor crash ends the
  run.
- No caching by placement yet: every worker compiles the whole program, so
  locality (89%) is measured but buys nothing in this test.
- Grains are independent; a deeper grain waits for its parent only so the
  picture sharpens in order. Real refinement would reuse the parent's pixels
  (adaptive sampling only where the picture changes), which would make the
  coarse levels nearly free.
- GPU tiles are not in it; every grain runs the CPU interpreter.

## 7. The same shape for model inference

The VM's grain needs three things: a name that says where and how precise, an
answer that is useful early and better later, and a cheap way to check a
result. Model inference has all three.

| shader VM | model inference |
|---|---|
| quadtree path: tile and resolution | (layer block, head or tensor shard, token chunk) |
| level L = picture at tile x 2^L | exit after L blocks (early exit), or a small draft model's answer that a big one refines (speculative decoding) |
| coarse picture on screen while finer levels run | draft tokens shown while the full model verifies |
| spot check: redraw k pixels | recompute k positions' logits (or one layer of one token) and compare within a tolerance |
| placement by path prefix | the same prefix keeps a layer block's weights on one machine (pipeline parallel) |
| redo a dead worker's squares at a coarser level | serve a dead shard's tokens from the draft model until it is replaced |

What does not carry over:

- **Grains depend on each other.** Pixels are independent; layer L+1 needs
  layer L's activations. The parallel axis is across tokens, requests, heads
  and tensor shards, not across layers, so the scheduler must schedule a
  chain per request, not a bag of tiles.
- **Bandwidth.** A tile sends back 1 KB. A layer's activations for a long
  context are megabytes, and splitting one forward pass across phones loses
  to the network. The useful cuts are at the smallest tensors (between
  pipeline stages), or whole requests per machine.
- **Checks are not exact.** GPU kernels are not bitwise deterministic across
  hardware, so the health clause becomes a tolerance on logits, which a
  clever liar can stay under. Recomputing a sample on a trusted machine is
  still the cheapest check.

So the plan is: same addresses, same supervisor, same anytime contract; a
dependency-aware queue instead of a flat one; and the first model experiment
is speculative decoding across two workers (a small draft on one, the
verifier on another), which is the inference version of "show the coarse
level first".

## 8. Built and planned

| piece | status |
|---|---|
| quadtree grain addresses, rendezvous placement with stealing | built (StreetVM `src/runtime/distributed/`; pixel geometry in `address.ts`) |
| anytime levels with literal depth, exact last level | built (`grain.ts`) |
| heartbeat failure detector, fencing, one_for_one restart | built |
| spot-check health clause, redo of a liar's earlier grains | built |
| hedging of stragglers | built (helps little here, see results) |
| worker_threads CLI and benchmark | built (`gfl vm`, `gfl vm bench`) |
| Web Worker demo page with crash, lie and slow buttons | built (`vm.html`) |
| separate-thread heartbeats, adaptive timeout | planned |
| workers on other machines (WebSocket or WebRTC), partitions | planned |
| replicated supervisor and directory | planned |
| refinement that reuses the parent tile | planned |
| GPU tiles, octree grains for 3D fields | planned |
| model inference grains (speculative decoding first) | planned |
| supervisor moved into StreetVM, GFL as a kernel on it | built (December 28) |

## 9. Running it

```sh
gfl vm --workers 4 --out picture.png                  # the gallery at 256 px
gfl vm --workers 4 --crash 1@0.5                      # kill worker 1 halfway
gfl vm --workers 4 --lie 1:0.05 --checks 2            # worker 1 lies on 5% of pixels
gfl vm --workers 4 --slow 1:8 --no-hedge              # worker 1 is 8x slower
gfl vm examples/surreal-snowman.gfl --size 128        # any program
gfl vm bench --out bench/vm-2026-12-23                # every table above
```

Each run prints when each level was complete, what the supervisor did, and
how many pixels differ from a single-threaded render.
