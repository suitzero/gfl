# Feed-forward block with GELU

Compute y = gelu(x w1 + c1) w2 + c2 for x [T D], w1 [D F], c1 [F], w2 [F D], c2 [D], with the tanh form gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))).

Write the answer in `solution.gfl` as GFL tensor fields; `GUIDE.md` is the language reference. The file already declares the dims and inputs. Define the output tensor `y` and end with `(output y)`. Use the dim names, not numbers, wherever a size is meant: the check also runs your program with the dims set to other sizes.

Inputs (float32):
- `x` [T D]
- `w1` [D F]
- `c1` [F]
- `w2` [F D]
- `c2` [D]

Output: `y` [T D]. The example sizes are T = 8, D = 16, F = 32.

## Checking

Run `bun /home/claude/gfl/src/tensor/main.ts check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
