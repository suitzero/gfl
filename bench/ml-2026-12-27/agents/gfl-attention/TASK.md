# Causal multi-head attention

Compute causal self-attention with H heads of size E from q, k, v [T D], D = H E; head h uses columns h E to h E + E - 1. For each head, scores[i][j] = (q row i) . (k row j) / sqrt(E) for j <= i (later positions are masked out), softmax over j, and the output row i of that head is the softmax-weighted sum of v rows. y [T D] puts head h in columns h E to h E + E - 1. It must also work when the scores are in the thousands.

Write the answer in `solution.gfl` as GFL tensor fields; `GUIDE.md` is the language reference. The file already declares the dims and inputs. Define the output tensor `y` and end with `(output y)`. Use the dim names, not numbers, wherever a size is meant: the check also runs your program with the dims set to other sizes.

Inputs (float32):
- `q` [T D]
- `k` [T D]
- `v` [T D]

Output: `y` [T D]. The example sizes are T = 8, D = 16, H = 2, E = 8.

## Checking

Run `bun /home/claude/gfl/src/tensor/main.ts check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
