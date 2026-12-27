# Linear layer with ReLU

Compute y = relu(x w + b) for x [T D], w [D H], b [H]; relu(v) = max(v, 0).

Write the answer in `solution.py`: `def solve(x, w, b, heads):` returning a NumPy array. `heads` is the number of heads H. The inputs are float32 NumPy arrays. Take sizes from the input shapes: the check also runs your function at other sizes.

Inputs (float32):
- `x` [T D]
- `w` [D H]
- `b` [H]

Output: `y` [T H]. The example sizes are T = 8, D = 16, H = 12.

## Checking

Run `bun /home/claude/gfl/src/tensor/main.ts check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
