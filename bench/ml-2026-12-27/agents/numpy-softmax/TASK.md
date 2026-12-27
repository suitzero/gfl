# Row softmax

Compute the softmax of each row of x [T V]: y[i][j] = exp(x[i][j]) / sum over k of exp(x[i][k]). It must also work when the entries of x are in the thousands.

Write the answer in `solution.py`: `def solve(x):` returning a NumPy array. The inputs are float32 NumPy arrays. Take sizes from the input shapes: the check also runs your function at other sizes.

Inputs (float32):
- `x` [T V]

Output: `y` [T V]. The example sizes are T = 8, V = 24.

## Checking

Run `bun /home/claude/gfl/src/tensor/main.ts check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
