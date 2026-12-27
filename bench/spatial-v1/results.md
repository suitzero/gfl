### Public split, one answer

| model | all | t1 | t2 | t3 | t4 |
|---|---|---|---|---|---|
| Claude Code agent | **49/60** (82%) | 15/15 | 13/15 | 11/15 | 10/15 |
| reference answer (sanity check) | **60/60** (100%) | 15/15 | 15/15 | 15/15 | 15/15 |
| blind search with the judge's score | **45/60** (75%) | 15/15 | 14/15 | 11/15 | 5/15 |
| unchanged scene | **0/60** (0%) | 0/15 | 0/15 | 0/15 | 0/15 |

Why unpassed tasks failed (last answer):

| model | relation | turn | placement | size | occlusion | picture |
|---|---|---|---|---|---|---|
| Claude Code agent | 1 | 0 | 1 | 0 | 0 | 9 |
| blind search with the judge's score | 1 | 0 | 0 | 0 | 0 | 14 |
| unchanged scene | 10 | 9 | 7 | 3 | 1 | 30 |

### Public split, up to 3 answers with a picture of each

| model | all | t1 | t2 | t3 | t4 | first answer |
|---|---|---|---|---|---|---|
| Claude Code agent | **56/60** (93%) | 15/15 | 15/15 | 13/15 | 13/15 | 44/60 |

Why unpassed tasks failed (last answer):

| model | picture |
|---|---|
| Claude Code agent | 4 |

### Held-out split, one answer

| model | all | t1 | t2 | t3 | t4 |
|---|---|---|---|---|---|
| Claude Code agent | **44/60** (73%) | 14/15 | 15/15 | 9/15 | 6/15 |
| blind search with the judge's score | **41/60** (68%) | 15/15 | 15/15 | 7/15 | 4/15 |

Why unpassed tasks failed (last answer):

| model | relation | placement | picture |
|---|---|---|---|
| Claude Code agent | 0 | 1 | 15 |
| blind search with the judge's score | 1 | 0 | 18 |

