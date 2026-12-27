# Transformer block

Compute one pre-norm transformer block on x [T D]: a = layernorm(x; g1, b1); q = a wq, k = a wk, v = a wv; att = causal multi-head attention of q, k, v with H heads of size E (D = H E, head h in columns h E to h E + E - 1, scores scaled by 1/sqrt(E), later positions masked); h1 = x + att wo; y = h1 + gelu(layernorm(h1; g2, b2) w1 + c1) w2 + c2. layernorm(x; g, b) = (x - mean) / sqrt(var + 1e-5) * g + b per row with the biased variance; gelu(u) = 0.5 u (1 + tanh(0.7978845608 (u + 0.044715 u^3))). It must also work when the attention scores are in the thousands.

Write the answer in `solution.gfl` as GFL tensor fields; `GUIDE.md` is the language reference. The file already declares the dims and inputs. Define the output tensor `y` and end with `(output y)`. Use the dim names, not numbers, wherever a size is meant: the check also runs your program with the dims set to other sizes.

Inputs (float32):
- `x` [T D]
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

Output: `y` [T D]. The example sizes are T = 8, D = 16, H = 2, E = 8, F = 32.

## Checking

Run `bun /home/claude/gfl/src/tensor/main.ts check .` in this folder. It prints PASS or FAIL and one line per check, saying what is still wrong. It runs your answer on the example, on fresh inputs, at other sizes, and on whatever else the task statement asks for. Stop as soon as it prints PASS. Run it at most 5 times.

## Rules

- Work only inside this folder. Do not open files outside it.
- Read and edit files with the Read, Write and Edit tools; use the shell only for the check command.
