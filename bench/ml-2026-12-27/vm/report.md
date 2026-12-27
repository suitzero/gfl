| run | median ms | same bits as one thread | wrong elements | deaths | grains redone |
|---|---|---|---|---|---|
| one thread, no VM | 267 | | | | |
| 1 worker | 823 | 3/3 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 2 workers | 463 | 3/3 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 3 workers | 343 | 3/3 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 4 workers | 298 | 3/3 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| 3 workers, one killed | 764 | 3/3 | 0, 0, 0 | 1, 1, 1 | 0, 0, 0 |
| 3 workers, one returns 5% wrong, 2 spot checks | 366 | 3/3 | 0, 0, 0 | 1, 1, 1 | 6, 0, 50 |
| 3 workers, one returns 5% wrong, no spot checks | 350 | 0/3 | 2976, 2976, 2976 | 0, 0, 0 | 0, 0, 0 |

| NumPy matmul n x n | elements | one row at a time | two halves of rows | reduction split in two |
|---|---|---|---|---|
| 16 | 256 | 0 | 0 | 154 |
| 64 | 4096 | 3365 | 0 | 3171 |
| 256 | 65536 | 59331 | 0 | 57567 |
