# Serving a feed-forward model in batches

Compute y = gelu(x w1 + c1) w2 + c2 for a batch of requests x [B D], with w1 [D F], c1 [F], w2 [F V], c2 [V], and gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))). The model is served: requests are batched together as they arrive, so each row of y must come out with exactly the same bits however many other requests share its batch (the checker computes every row alone too and compares the bits).

Write the answer in `solution.gfl` as GFL tensor fields; `GUIDE.md` is the language reference. The file already declares the dims and inputs. Define the output tensor `y` and end with `(output y)`. Use the dim names, not numbers, wherever a size is meant: the check also runs your program with the dims set to other sizes.

Inputs (float32):
- `x` [B D]
- `w1` [D F]
- `c1` [F]
- `w2` [F V]
- `c2` [V]

Output: `y` [B V]. The example sizes are B = 6, D = 64, F = 96, V = 48.

## Checking

Run `node /home/claude/gfl-d62/gfl.js ml check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
