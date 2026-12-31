# ML tasks for the judge: tensor fields on the anytime VM

December 2026. Code: `src/tensor/`, command `gfl ml`. Raw data:
`bench/ml-2026-12-27/`.

## Summary

GFL is meant to be one small stack that runs graphics, ML and distributed
work alike. Until now it could only say "here is a scene". This adds the
smallest piece that lets it say "here is a model", a judge that grades ML
answers the way `gfl judge` grades scene edits, and a first comparison with
the conventional stack (NumPy) on what an agent pays to use each.

- **Tensor fields: the shader idea applied to arrays.** A GFL scene is a pure
  function from a point to a distance, evaluated once per pixel. A tensor
  field is a pure function from indices to a number, evaluated once per
  element: `(tensor y [i T] [j H] (sum [k D] (* (x i k) (w k j))))`. Six
  forms, about 20 operations, float32, reductions in a fixed order. That was
  enough to write everything from a matrix product to a one-block language
  model with multi-head causal attention (36 lines).
- **Bit-exact under any split, by construction.** Every element is one
  evaluation with no shared state, so how elements are split between workers
  cannot change a bit. On the anytime VM's model (grains on workers that may
  die), the tiny language model gave the single-thread bits in **18 of 18
  runs** on 1 to 4 workers, with a worker killed mid-run, and with a worker
  returning 5% wrong numbers when spot checks were on. NumPy's float32 matrix
  product changes **59,331 of 65,536** elements (n = 256) when it is computed
  one row at a time, and 57,567 when the reduction is split in two, which is
  what batching and tensor parallelism do.
- **The judge's hole is the same as the picture judge's: the example.** Eight
  tasks, each graded by clauses: `matches` (the example), `held-out` (fresh
  inputs), `sizes` (other dims), `stable` (inputs where a correct-on-paper
  formula overflows or cancels in float32), `causal` (later positions must not
  change earlier outputs) and `deterministic`. On 24 answers that are wrong by
  construction, grading by the example alone accepted **15 of 24**; adding
  fresh inputs, **7 of 24**; the full spec, **0 of 24**, with none of the 8
  right answers rejected, in both stacks.
- **Agents did equally well in both stacks.** 16 Claude agent trials (8 tasks,
  GFL and NumPy): **8 of 8 passed in each**, mean **1.1** checks in GFL against
  **1.4** in NumPy (the NumPy extra checks came from a refused file write, not
  from NumPy), **18.9** against **17.6** lines, and **33,700** against
  **33,300** agent tokens per trial. GFL is new to the agents and needed a
  1,700-character guide; that cost no passes and no checks. On these tasks it
  bought nothing either, except the determinism above.
- **The VM is slower than one thread at this size.** The tiny model at
  T = 32, D = 64 (5.8 million operations) takes 150 to 270 ms on one thread,
  820 ms on one VM worker and 300 ms on four: messaging and the chain of 21
  tensors that wait on each other cost more than the work.

**Since then (sections 7 to 14, 2026-12-30 and 31).**

- **The same programs on the GPU.** Each tensor compiles to a GLSL render pass; the judge's `gpu` clause checks that a GFL answer gives the interpreter's outputs in a headless browser's WebGL (section 7).
- **Tasks where the conventional stack needs more parts.** `serve` (rows with the same bits however they are batched), `shard` (a loss with the same bits on any number of workers) and `shard-ft` (the same while workers are lost). The GFL answer to each is the plain formula, 5 or 6 lines; agents' NumPy answers were 31 lines for `shard` and 47 for `shard-ft`, with fixed row blocks, an ordered sum and a retry loop that the judge checks by losing chosen calls (sections 9, 12, 14).
- **Speed.** The interpreter now compiles each tensor's loop to JavaScript, 5 times faster and within about 2.5 times of NumPy on one thread (section 13). On StreetVM, the tiny model that took 820 ms on one VM worker takes 169 ms: a worker starts in 65 ms instead of 450 (it no longer loads the browser library), workers no longer wait a timer tick between grains, and the scheduler is linear in the grains (a 24,000-grain program went from 145 s to 1.0 s, as fast as one thread). Four workers still do not beat one thread at this size; the chain of 21 dependent tensors is the limit.
- **The checker was checked too.** An agent found that the VM's kill could fire between grains and lose nothing, so a faults check passed untested; the kill now waits for a worker that holds work, and the clause fails if none ever does.

## 1. Tensor fields

```lisp
(dim T 8) (dim D 16) (dim H 2) (dim E 8)
(input q [T D]) (input k [T D]) (input v [T D])
; scores of head h: query i against key j, scaled, later keys masked
(tensor s [h H] [i T] [j T]
  (if (<= j i) (/ (sum [c E] (* (q i (+ (* h E) c)) (k j (+ (* h E) c)))) (sqrt E)) (neg inf)))
(tensor m [h H] [i T] (max [j T] (s h i j)))
(tensor z [h H] [i T] (sum [j T] (exp (- (s h i j) (m h i)))))
(define (head j) (floor (/ j E)))
(tensor y [i T] [j D]
  (sum [t T] (* (/ (exp (- (s (head j) i t) (m (head j) i))) (z (head j) i)) (v t j))))
(output y)
```

| form | meaning |
|---|---|
| `(dim T 8)` | a size; the judge rebinds it |
| `(const eps 1e-5)` | a named number |
| `(input x [T D])` | an input array |
| `(define (f a b) e)` | an expression macro; arguments may be array names; its reduction indices are renamed so it cannot capture the caller's |
| `(tensor y [i T] [j D] e)` | one element of y, as a function of i and j |
| `(output y)` | the result |

Expressions: element reads with index expressions, `+ - * / pow mod`, `neg exp
log sqrt tanh abs floor`, `max min`, comparisons, `if` (only the branch taken
runs), and `sum`, `max`, `min` over a new index. Every result is rounded to
float32 and reductions run with the reduced index going up. Reading outside an
array is an error, never a zero. The parser reuses GFL's S-expression reader;
the interpreter (`src/tensor/run.ts`) compiles each body to closures and
counts operations. A tensor used by many elements (a row's mean) is written as
its own tensor, which is what keeps the work from being recomputed per
element: the same choice a shader author makes with a render pass.

## 2. Tasks and clauses

`src/tensor/tasks.ts`. Inputs are drawn from a seed (normal, weights scaled
by 1/sqrt(fan in), gains near 1, small biases, token ids); seed 0 at the
task's own sizes is the example. References are plain float64 loops
(`src/tensor/refs.ts`) written apart from both answers. An element passes at
|answer - reference| <= 1e-4 + 1e-4 |reference|.

| task | inputs | extra clauses |
|---|---|---|
| matmul | x [T D], w [D H] | |
| linear-relu | x, w, b | |
| softmax | x [T V] | stable: entries times 1000 |
| layernorm | x [T D], g, b | stable: rows shifted by 100 |
| mlp (GELU) | x, w1, c1, w2, c2 | |
| attention | q, k, v [T D], H heads | causal; stable: q times 1000 |
| block | x and 12 weights | causal; stable: wq times 1000 |
| tiny-lm | token ids, embedding, positions, a block, a final norm | causal |

Every task also has `matches`, `held-out` (3 fresh seeds), `sizes` (2 other
sets of dims, heads included) and `deterministic`.

| clause | catches |
|---|---|
| matches | wrong maths |
| held-out | a table of the example's outputs |
| sizes | sizes written as numbers (a sum over 16 terms, a scale of 1/sqrt(8)) |
| stable | softmax without subtracting the row maximum; variance as mean(x²) − mean(x)² |
| causal | attention that sees later positions; needs no reference, so it works on tasks nobody solved |
| deterministic | GFL: the same bits on 1 and 3 VM workers and with one killed, at 4 times the sizes; NumPy: the same bits with 1 and 4 BLAS threads |

The same judge grades NumPy answers: `solve(...)` in a .py file runs in one
Python process per batch of cases, with float32 arrays passed as exact bytes.

## 3. Wrong answers

`gfl ml adversary`: our answer to each task, the example's outputs hard-coded,
and 16 mistakes people make (transposed weights, a fixed size, ReLU before the
bias, a naive softmax, column softmax, one-pass variance, D − 1 variance, ReLU
for GELU, no causal mask, a fixed attention scale, no final norm), each in GFL
and NumPy.

| judge | stack | wrong accepted | right rejected |
|---|---|---|---|
| example only | GFL | 15/24 | 0/8 |
| example only | NumPy | 15/24 | 0/8 |
| example + held-out | GFL | 7/24 | 0/8 |
| example + held-out | NumPy | 7/24 | 0/8 |
| full spec | GFL | **0/24** | 0/8 |
| full spec | NumPy | **0/24** | 0/8 |

Which clause caught what (both stacks the same):

| mistake | caught only by |
|---|---|
| hard-coded outputs (8 tasks) | held-out, sizes |
| fixed size, fixed attention scale (3) | sizes |
| naive softmax (3), one-pass variance (1) | stable |
| no causal mask (3) | matches too; causal also fails |

The full table is in `bench/ml-2026-12-27/adversary.json`.

Writing these answers found one thing about NumPy worth knowing: the first
version of the stable clause scaled attention queries by 100, and the NumPy
naive softmax passed while the GFL one overflowed. `np.sqrt(e)` returns a
float64 scalar, which promotes the scores to float64, where exp overflows only
past 709. NumPy's precision follows its promotion rules, often without anyone
choosing it. The clause now scales by 1000.

## 4. Determinism on the VM

`src/tensor/vm.ts`, `gfl ml bench`. A grain is a run of elements of one
tensor (64 here). The supervisor releases a tensor's grains once the arrays
it reads are complete, sends each finished tensor to every worker, declares a
worker silent for 400 ms dead and starts a replacement, and recomputes 2
random elements of every grain itself. A worker caught with a wrong element
is treated as crashed and every grain it delivered is redone, along with
every tensor computed from them. Tiny language model at T = 32, D = 64,
H = 2, E = 32, F = 128, V = 96, 4 vCPUs, worker threads under Bun, 3 runs
each:

| run | median ms | same bits as one thread | wrong elements |
|---|---|---|---|
| one thread, no VM | 150 to 270 | | |
| 1 worker | 823 | 3/3 | 0 |
| 2 workers | 463 | 3/3 | 0 |
| 3 workers | 343 | 3/3 | 0 |
| 4 workers | 298 | 3/3 | 0 |
| 3 workers, one killed after 20 grains | 764 | 3/3 | 0 |
| 3 workers, one returns 5% wrong, 2 spot checks | 366 | 3/3 | 0 |
| same, no spot checks | 350 | 0/3 | 2,976 each |

The kill costs about the 400 ms timeout. The first version of the redo had a
bug these runs found: it redid what the liar delivered, but not the other
grains of a tensor the liar had also worked on, which honest workers had
computed from its bad values (2,112 and 2,400 wrong elements in two of
three runs). Answers are now tied to their dispatch, so an answer to a grain
that was taken back is ignored even when it comes from the same worker.

**Since 2026-12-30 this runs on StreetVM.** The tensor supervisor was GFL's
own (330 lines); it is now a dataflow graph on StreetVM's runtime (option
`graph`): each grain lists the grains it reads, StreetVM sends a grain only
after they are done and sends their results to its worker first, once per
worker, and a caught liar takes back everything computed from its results.
GFL keeps only the kernel (fill a run of elements) and the spot check
(recompute two elements from the trusted inputs). Same machine, same table:

| run | GFL's own supervisor | on StreetVM |
|---|---|---|
| one thread, no VM | 173 | 171 |
| 1 worker | 772 | 772 |
| 2 workers | 438 | 448 |
| 3 workers | 330 | 337 |
| 4 workers | 286 | 297 |
| 3 workers, one killed after 20 grains | 762 | 497 |
| 3 workers, one returns 5% wrong, 2 spot checks | 368 | 385 |
| same, no spot checks | 341 (wrong) | 340 (wrong) |

All runs with spot checks give the same bits as one thread. The kill is
cheaper because StreetVM hedges: the dead worker's two grains are resent to
an idle worker before the 400 ms silence limit runs out.

NumPy on the same machine, float32 matrix product (`gfl ml bench` runs it):

| n | elements | one row at a time | two halves of rows | reduction split in two |
|---|---|---|---|---|
| 16 | 256 | 0 | 0 | 154 |
| 64 | 4,096 | 3,365 | 0 | 3,171 |
| 256 | 65,536 | 59,331 | 0 | 57,567 |

NumPy (OpenBLAS) gave the same bits with 1, 2 and 4 threads, so it passes its
`deterministic` clause. What changes bits is how the work is cut: a
row-at-a-time product goes through a different kernel, and a split reduction
adds in another order. A serving system that batches requests differently, or
a model split across machines, meets exactly this. GFL never splits an
element's reduction, so it never meets it, and pays for that in section 6.

## 5. Agents in both stacks

`gfl ml setup` writes a trial folder per task: TASK.md (the statement, the
inputs, the example sizes and the check command) and a starting file. GFL
folders add GUIDE.md (1,739 characters, about 430 tokens: the forms, the
operations and one example that is not a task) and declare the dims and
inputs; NumPy folders give the `solve` signature. `gfl ml check` prints PASS
or FAIL and one line per clause; at most 5 checks. Four Claude Code
subagents, one stack each, four tasks in a row each.

| stack | trials | passed | first check | mean checks to pass | mean lines | agent tokens per trial |
|---|---|---|---|---|---|---|
| GFL | 8 | 8 | 7 | 1.1 | 18.9 | 33,658 |
| NumPy | 8 | 8 | 5 | 1.4 | 17.6 | 33,343 |

| task | GFL lines | NumPy lines | checks GFL / NumPy |
|---|---|---|---|
| matmul | 5 | 5 | 1 / 2 |
| linear-relu | 6 | 7 | 1 / 2 |
| softmax | 7 | 7 | 1 / 1 |
| layernorm | 10 | 10 | 1 / 1 |
| mlp | 13 | 13 | 1 / 1 |
| attention | 16 | 20 | 1 / 1 |
| block | 42 | 38 | 1 / 1 |
| tiny-lm | 52 | 41 | 2 / 2 |

Lines count the GFL dims and inputs we gave, and the NumPy signature.

- Two NumPy first checks failed on the starting stub, because the agent's
  first write was refused (it had not read the file) and it ran the check
  anyway. Not NumPy's fault.
- **Both tiny-lm trials failed their first check on a task fault.** The
  statement said "one transformer block as in the block task", and the block
  task's statement was not in the folder; both agents guessed ReLU, failed, and
  passed with GELU. The statement now spells the block out. As with the
  picture judge, the same first-check failure in several agents points at
  the task.
- Every answer handled the large inputs without being told how: all
  subtracted the row maximum and used two-pass variance. The NumPy agent
  in batch B computed in float64 and used `einsum` instead of BLAS "to keep results
  bit-identical across thread counts".

## 6. What the numbers say

1. **GFL can express ML now, and agents can write it from a short guide.**
   The language a model has never seen cost it nothing measurable on these
   tasks: same passes, same tokens, about the same lines.
2. **These tasks do not tell the stacks apart.** A strong model writes NumPy
   attention as easily as GFL attention. "Simpler" will not show up in pass
   rates on single-function tasks; it shows up where the conventional stack
   needs more parts. The next tasks have to be those: "run this on three
   workers that may die and return the same bits", "serve it with dynamic
   batching and keep the outputs bitwise stable". In NumPy that needs a
   framework, a scheduler and a numerics policy; in GFL it is the same
   program.
3. **Determinism is the one thing GFL already does better.** Bit-exact under
   any split, crash or lying worker, checked rather than hoped for. That is
   what reproducible training runs, verifiable inference and cheap
   unreliable compute need.
4. **Fresh inputs and other sizes are the cheap clauses that matter.** As
   `rests-on` closed the picture judge's hole, held-out and sizes close
   the example's: hard-coding goes from accepted in 8 tasks to 0. The stable
   clause is the ML version of a physical clause: it encodes knowledge about
   float32 that an example never shows.

## 7. On the GPU

Since 2026-12-30 a tensor program also compiles to GLSL (`src/tensor/glsl.ts`). It is the shape GFL already compiles, turned sideways: each tensor is one render pass whose pixels are the tensor's elements, flattened row by row into a float texture (at most 4096 texels wide); every array it reads is a texture it fetches texels from; a reduction is a loop with fixed bounds in the interpreter's order; and an `if` evaluates only the branch taken. A read outside an array, which the interpreter stops on, reads 0 on the GPU, so programs are checked by the interpreter or the judge first.

CI runs every task's reference answer on the GPU (headless Chrome, SwiftShader's WebGL 2) at the task's own sizes, on the example's inputs and on fresh ones, and compares each output element with the interpreter at the judge's tolerance (1e-4 absolute plus 1e-4 relative):

| task | largest error, as a share of the tolerance | elements with the same bits (two input sets) |
|---|---|---|
| matmul | 0.000 | 192 of 192 |
| linear-relu | 0.000 | 192 of 192 |
| softmax | 0.000 | 123 of 384 |
| layernorm | 0.002 | 188 of 256 |
| attention | 0.001 | 139 of 256 |
| mlp | 0.002 | 119 of 256 |
| block | 0.004 | 73 of 256 |
| tiny-lm | 0.014 | 90 of 384 |

Programs made of sums, products and comparisons agree to the bit, because the loops run in the interpreter's order: matmul and linear-relu match on every element. What differs is how the GPU rounds `exp`, `tanh`, `sqrt`, `log` and division, and the difference grows with how many of them a program chains (tiny-lm chains the most), staying far inside the tolerance. So one GFL tensor program now runs on three back ends, the interpreter, StreetVM's workers and the GPU, and the same judge checks all of them.

Every task's spec now ends with a `gpu` clause: with `--gpu` (`gfl ml judge`, `check` and `adversary`), a GFL answer is compiled to GLSL, run in a headless Chrome on the example's inputs, and must give the interpreter's outputs within the tolerance. Without `--gpu`, or for a NumPy answer, the clause shows as not checked (`--`) and does not count against the answer. CI runs `gfl ml adversary --check --stacks gfl --gpu`.

## 8. Blocks of tensors

A pre-norm transformer block normalizes twice and tiny-lm three times, and the agents of section 5 wrote layer norm out each time, four tensors apiece, because a `define` could only stand for one expression. Since 2026-12-30 a `define` whose body is one or more `(tensor ...)` forms is a block, used as a form of its own:

    (define (norm out in g b)
      (tensor mu [t T] (/ (sum [d D] (in t d)) D))
      (tensor var [t T] (/ (sum [d D] (* (- (in t d) (mu t)) (- (in t d) (mu t)))) D))
      (tensor out [t T] [d D] (+ (/ (* (- (in t d) (mu t)) (g d)) (sqrt (+ (var t) 1e-5))) (b d))))
    (norm a x g1 b1)
    (norm a2 h1 g2 b2)

A call defines its first argument and names the block's other tensors after it (`a_mu`, `a_var`), so two calls never clash; arguments may be arrays, dims or numbers. It expands before anything else reads the program, so the interpreter, StreetVM's workers and the GPU see ordinary tensors and give the same bits as the written-out program (a test checks that).

The guide gained three lines about it, and two fresh agents redid the two tasks that repeat layer norm. Both wrote layer norm once, as a block, and passed on their first check:

| task | 2026-12-27 (no blocks) | 2026-12-30 (blocks) |
|---|---|---|
| block | 42 lines, passed on check 1 | 37 lines, passed on check 1 |
| tiny-lm | 52 lines, passed on check 2 | 47 lines, passed on check 1 |

One run per task, so this shows that agents pick blocks up from three lines of guide and that they work, not a measured saving; a block written with a `linear` block too comes to 25 lines (bench/ml-2026-12-30/blocks/).

## 9. Serving: the first task where NumPy needs more parts

Section 6 said that single-function tasks cannot tell the stacks apart, and that the next tasks have to be ones where the conventional stack needs more than the formula. `serve` is the first: the feed-forward model of `mlp` at serving sizes (a batch of B = 6 requests, D = 64, F = 96, V = 48), with a new clause, `batch`, that computes every row of the batch alone and requires the same bits as in the batch. A served model meets this whenever a request's answer must not depend on who else arrived with it, for caching, auditing or reproducing a reply.

In GFL the clause holds by construction, because an element never reads another row. In NumPy the natural answer fails it: `x @ w1` on the whole batch picks a different BLAS kernel from the one-row product, and at these sizes most elements of a row change their last bits (241 of 288 in a quick check at D = 64). `gfl ml adversary` keeps that answer as a wrong one that fails only `batch`.

Fresh agents, told the requirement in the task statement:

| stack | result | lines | how |
|---|---|---|---|
| GFL | passed on check 1 | 13 | three tensors, the formula as written |
| NumPy | passed on check 2 (the first ran on the unchanged placeholder) | 19 | a loop that sends each request through alone |

Both got there, but the NumPy answer did it by giving up batching: at B = 256, D = 1024, F = 4096, V = 1024 the agent's loop takes 178 ms against 65 ms for the batched product on the same machine. The GFL program keeps its batch, on the interpreter, StreetVM's workers or the GPU, and its bits stay the same. That is the kind of difference section 6 predicted: not in pass rates, which a strong model keeps high, but in what the conventional stack has to give up or add (a loop here; a fixed-order kernel or a numerics policy at scale) to say the same thing.

## 10. One element's sum on many workers

The VM splits a program by elements, so an element whose value is one long sum (a loss over a whole data set, a dot product over a million terms) was one grain on one worker, and the supervisor's spot check recomputed all of it again. Since 2026-12-31 every `(sum [k K] e)` with K above 1024 is rewritten before anything compiles it (`src/tensor/split.ts`): a tensor of partial sums, one element per block of 1024 terms, and a short sum over the blocks. The interpreter, StreetVM's workers and the GPU all compile the rewritten program, so they add in the same order (each block going up, then the blocks going up) and give the same bits whichever worker computes which block. A block is a reduction of its own kind that starts at its block's first term, so reading the index costs no more than in the sum as written. Sums of 1024 terms or fewer keep the bits they always had, and every task in this document is unchanged (`gfl ml adversary --check` passes as before).

The sum of x(k)² over 4,194,304 float32 values, 4 vCPUs, worker threads under Bun, median of 3:

| run | before | after | same bits on every run |
|---|---|---|---|
| one thread, no VM | 54 ms | 59 ms | |
| 1 worker | 305 ms (1 grain) | 148 ms (65 grains) | yes |
| 2 workers | 307 ms | 94 ms | yes |
| 4 workers | 351 ms | 91 ms | yes |

NumPy's own table in section 4 shows the other side: splitting a reduction in two changes most elements' last bits (57,567 of 65,536 at n = 256), so a NumPy program that shards a sum across processes has to fix the blocking itself to stay reproducible.

## 11. Views: heads without floor

Every agent that wrote attention, the block or tiny-lm reached a head's columns with index arithmetic, `(q i (+ (* h E) c))`, and put the heads back together with `(floor (/ d E))` (six solutions over 2026-12-27 and 2026-12-30). Since 2026-12-31 a view names an array's elements in another shape, in the same order:

    (view qh [T H E] q)                 ; (qh t h c) reads (q t (+ (* h E) c))
    (tensor yh [i T] [h H] [c E] ...)
    (view y [T D] yh)                   ; a view can be the output
    (output y)

Reads of a view are rewritten into reads of the array while the program is parsed, with the dims kept as names, so the judge's `sizes` clause, StreetVM's workers and the GPU all see an ordinary program; an output view becomes a tensor that copies the elements. Attention written with views gives the same bits as the agent's floor version (a test checks it at two sets of sizes), and a view whose size differs from its array is an error that names both sizes.

The guide gained three lines. Two fresh agents redid the tasks with heads:

| task | before | with views |
|---|---|---|
| attention | 16 lines, 2 floors, passed on check 1 (2026-12-27) | 19 lines, 4 views, no floor, passed on check 1 |
| tiny-lm | 47 lines, 2 floors, passed on check 1 (2026-12-30) | 48 lines, 1 view, no floor, passed on check 1 |

Both picked views up from the guide alone and no answer has index arithmetic left, but neither got shorter: a view is a line of its own. One run per task (bench/ml-2026-12-31/views/). Transposes are not views (the order changes), and are still written as a tensor.

## 12. Sharding: the same loss on any number of workers

`shard` asks for the mean squared error of each column of p and t [N C], where N is large and the rows are shared between workers. A new clause, `shards`, requires the same bits for 1, 2, 3, 4 and 7 of them. A NumPy answer is called with `shards` set to each count and has to split the work itself; a GFL answer runs on that many StreetVM workers, one element a grain, so the blocks of its long sum (section 10) spread over them. The natural NumPy answer, each worker summing its own slice of rows, fails only this clause (`gfl ml adversary` keeps it as a wrong answer), because where the rows are cut changes the order of the additions.

Fresh agents, told the requirement in the task statement:

| stack | result | lines | how |
|---|---|---|---|
| GFL | passed on check 1 | 5 | the formula as written; the runtime fixes the blocks |
| NumPy | passed on check 2 (the first ran on the unchanged placeholder) | 31 | blocks of 256 rows that do not depend on the shard count, each summed row by row in float64, block totals added in block order |

The NumPy agent found the right design, but paid for it in speed: at N = 1,000,000, C = 4 its answer takes 329 ms against 20 ms for the one-line sum that ignores shards, because it adds rows in a Python loop. The same design written with a vectorized sum per block (the reference answer in `tasks.ts`) takes 21 ms, so fixed blocking itself is nearly free; the agent did not find that version.

GFL is reproducible here without any design work, but it is not fast: the interpreter takes 238 ms on one thread for the same sum, and 249 ms on 4 VM workers, where sending 32 MB of inputs to each worker costs about as much as the work it saves. What this task shows is the same as `serve`: the conventional stack can meet the requirement, but only by designing for it, and the first design an agent finds can cost an order of magnitude in speed (bench/ml-2026-12-31/shard/). The NumPy check cannot see whether `solve` really splits the work; it only refuses an answer that takes no `shards` argument.

## 13. The interpreter compiled to JavaScript

Section 12 found the reference interpreter about twelve times slower than NumPy on a loss over a million rows: it called a closure for every operation of every element. Since 2026-12-31 each tensor's body is written out as JavaScript source, a loop over its elements with the arithmetic inline and every index check in place (`src/tensor/jit.ts`), and the engine compiles that like a hand-written kernel. Each operation rounds to float32 exactly where the closures did, so the bits do not change: a test runs every task's right and wrong programs both ways and compares every element's bits. Where code generation is forbidden, as on a page whose security policy disallows it, the closures are still there.

One thread, Bun, median of several runs:

| program | closures | compiled |
|---|---|---|
| `shard` loss, N = 1,000,000, C = 4 | 238 ms | 47 ms |
| sum of 4,194,304 squares | 59 ms | 18 ms |
| `serve` at its task sizes | 11.4 ms | 1.1 ms |
| `tiny-lm` at its task sizes | 2.7 ms | 0.8 ms |

NumPy takes 20 ms for the same loss, so GFL is now within about two and a half times of it on one thread, against twelve before.

On StreetVM's workers the loss still took 350 ms on one worker. It was not the 32 MB of inputs: putting them in shared memory, which every worker thread reads without a copy (now the default; `copyInputs` sends copies as a worker on another machine would get them), changed little. It was the gap between grains: a StreetVM worker yielded with `setTimeout(0)`, which waits at least a millisecond, and the loss is 245 grains of 16 elements. StreetVM #24 yields with `setImmediate`. Same loss: one worker 350 to 68 ms, four workers 164 to 68 ms; the 4,194,304-term sum of section 10 on one worker 119 to 45 ms. The VM is now within about twice a single thread, and what is left is the supervisor's per-grain bookkeeping.

That last guess was wrong. A CPU profile of `gfl ml bench` (later the same day) showed the supervisor's thread idle nearly all the time, and each worker thread spending its first 450 ms loading Playwright, the headless-browser library that only the `--gpu` checks use. The command-line tool is one bundled file that every worker thread starts again, and the bundler had turned Playwright's import into a static one at the top of that file. It now loads when a browser is launched and not before. `tiny-lm` at the bench's sizes (472 grains; workers started inside the timing):

| run | before | after |
|---|---|---|
| one thread, no VM | 64 ms | 43 ms |
| 1 worker | 517 ms | 172 ms |
| 2 workers | 509 ms | 155 ms |
| 4 workers | 774 ms | 183 ms |

Before, more workers made it slower, because each one paid the start-up. A worker now answers its first message after about 65 ms, and every `gfl` command starts in about 90 ms against 530. The rest of the gap to one thread is worker start-up and the round trips between `tiny-lm`'s dependent levels.

## 14. Workers that can be lost

The `shard` loss again, as `shard-ft`, with a new `faults` clause. A NumPy answer is called with `shards` and `run`: `run(f, *args)` runs `f(*args)` "on a worker" and returns its result, except that on the calls the checker chooses the worker is lost and `run` raises `run.WorkerLost`. The answer has to send at least `shards` calls through `run`, redo lost work, and give the bits of a run that lost nothing (the checker loses calls 0; 2 and 3; and 1, 4 and 5). A GFL answer is the same five-line program as `shard`: it runs on four VM workers, and the checker kills a worker that still holds work, after the first answer and after the fourth, and compares the bits with one thread. Wrong answers it catches: skipping a lost worker's rows, not retrying, and computing everything on one machine without `run`.

Two agents, one per stack, each passed: the GFL answer is 6 lines (a macro for the square inside the sum), the NumPy answer 47 (fixed blocks of rows, a retry loop around `run`, block sums added in order; bench/ml-2026-12-31/shard-ft). The GFL agent also found two faults in the checker. Its kill fired after a worker's first answer whether or not the worker held more work, so on a program with few grains nothing was lost and the check passed with "0 deaths"; the kill now waits for a worker that holds work, and the clause fails if none ever does, rather than pass untested. And its first draft, with a tensor of squared differences as a separate step (24,000 grains of one element), did not finish the VM checks within 120 seconds, which is the next thing to fix.

It was StreetVM's scheduler, quadratic in the grains: every step copied every result so far, and every finished grain rescanned the 6,000 inputs of the sum that read it. StreetVM #25 keeps a journal instead of copies and counts each grain's missing inputs. One VM run of that draft went from 145 s to 1.8 s on four workers (1.1 s on one), and the whole `ml judge` of it, every clause, now takes 20 s and passes. StreetVM #26 then stopped splicing grains out of the middle of its queues and repeating owner lookups: the same run 1.0 s on four workers, as fast as one thread (0.9 s).

## Limitations

- One trial per task and stack, 8 tasks: a difference of a check or two is
  noise.
- The agents run trials in a row and carry what they learn.
- The VM runs on threads in one machine; no network, no placement by data,
  no GPU. The tensor interpreter is closures in JavaScript, far from a BLAS.
- No element's reduction is split between workers, so one long dot product is
  the smallest unit of work. That is what makes the bits exact and what limits
  parallelism on big reductions. Splitting them deterministically means a
  fixed tree order.
- What GFL tensors lack for ML: reshape and transpose views (heads are index
  arithmetic with `floor`), integer types, a backward pass, mixed precision,
  and a compiled backend. Functions over tensors came on 2026-12-30 as blocks
  (section 8).
- The NumPy `deterministic` clause only varies BLAS threads; varying how the
  answer batches its work would fail most answers (section 4) but needs a
  task that asks for batching.

## Next

1. ~~Compile tensor fields to GLSL: each tensor is a render pass into a float
   texture, exactly the shape GFL already compiles.~~ Done: section 7. The judge's
   `gpu` clause (below) grades answers on the GPU too.
2. Tasks where the conventional stack needs more parts: distributed,
   fault-tolerant and batched versions of the same kernels, graded on the
   same clauses, to measure what "simpler" saves. Batched: done, `serve`,
   section 9. One element's sum shared by workers with fixed bits: done,
   section 10. Sharded answers graded on the same bits for any worker count:
   done, `shard`, section 12. Lost workers: done, `shard-ft`, section 14.
3. Tensor-level functions and views in the language, so a block is a few
   lines. Functions done: blocks, section 8. Views (heads without `floor`): done, section 11.
   Transposes are still written as tensors.
4. ~~Run `gfl ml adversary` in CI next to the picture judge's.~~ Done (2026-12-30): CI runs `gfl ml adversary --check --stacks gfl`, which fails if the full spec accepts a wrong answer or rejects a right one (the NumPy stack needs NumPy, which CI does not install).

## Reproduce

```sh
npm run build:cli
node dist-cli/gfl.js ml tasks
node dist-cli/gfl.js ml adversary --out runs/ml-adversary.json
node dist-cli/gfl.js ml bench --out runs/ml-bench
node dist-cli/gfl.js ml setup --run runs/ml-agents --stack gfl --cli "node $PWD/dist-cli/gfl.js ml"
node dist-cli/gfl.js ml setup --run runs/ml-agents --stack numpy --cli "node $PWD/dist-cli/gfl.js ml"
# give an agent each folder: "read TASK.md and follow it"
node dist-cli/gfl.js ml report runs/ml-agents
```

From source without a build: `bun src/tensor/main.ts <command>`. NumPy answers
need `python3` with NumPy (`GFL_PYTHON` picks another interpreter).
