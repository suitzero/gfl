# Tiny language model forward pass

Compute next-token logits [T V] for token ids tok [T] (whole numbers 0 to V - 1): x[i] = emb[tok[i]] + pos[i] with emb [V D], pos [T D]; h = one transformer block of x as in the block task (inputs g1 b1 wq wk wv wo g2 b2 w1 c1 w2 c2, H heads of size E, causal); y = layernorm(h; gf, bf) emb^T (logits tied to the embedding).

Write the answer in `solution.gfl` as GFL tensor fields; `GUIDE.md` is the language reference. The file already declares the dims and inputs. Define the output tensor `y` and end with `(output y)`. Use the dim names, not numbers, wherever a size is meant: the check also runs your program with the dims set to other sizes.

Inputs (float32):
- `tok` [T] (whole numbers stored as floats)
- `emb` [V D]
- `pos` [T D]
- `g1` [D]
- `b1` [D]
- `wq` [D D]
- `wk` [D D]
- `wv` [D D]
- `wo` [D D]
- `g2` [D]
- `b2` [D]
- `w1` [D F]
- `c1` [F]
- `w2` [F D]
- `c2` [D]
- `gf` [D]
- `bf` [D]

Output: `y` [T V]. The example sizes are T = 8, D = 16, H = 2, E = 8, F = 32, V = 24.

## Checking

Run `bun /home/claude/gfl/src/tensor/main.ts check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
