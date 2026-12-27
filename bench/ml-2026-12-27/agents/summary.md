| stack | trials | passed | first check | mean checks to pass | mean lines | mean agent tokens |
|---|---|---|---|---|---|---|
| gfl | 8 | 8 | 7 | 1.1 | 18.9 | 33658 |
| numpy | 8 | 8 | 5 | 1.4 | 17.6 | 33343 |

| trial | passed | checks | lines | first check failed on |
|---|---|---|---|---|
| gfl-attention | yes | 1 | 16 |  |
| gfl-block | yes | 1 | 42 |  |
| gfl-layernorm | yes | 1 | 10 |  |
| gfl-linear-relu | yes | 1 | 6 |  |
| gfl-matmul | yes | 1 | 5 |  |
| gfl-mlp | yes | 1 | 13 |  |
| gfl-softmax | yes | 1 | 7 |  |
| gfl-tiny-lm | yes | 2 | 52 | matches, held-out, sizes |
| numpy-attention | yes | 1 | 20 |  |
| numpy-block | yes | 1 | 38 |  |
| numpy-layernorm | yes | 1 | 10 |  |
| numpy-linear-relu | yes | 2 | 7 | matches, held-out, sizes, deterministic |
| numpy-matmul | yes | 2 | 5 | matches, held-out, sizes, deterministic |
| numpy-mlp | yes | 1 | 13 |  |
| numpy-softmax | yes | 1 | 7 |  |
| numpy-tiny-lm | yes | 2 | 41 | matches, held-out, sizes |
