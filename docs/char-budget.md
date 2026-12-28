# Photo → GFL under a character budget

Page: [suitzero.github.io/gfl/budget.html](https://suitzero.github.io/gfl/budget.html) · code: `src/inverse/budget*.ts`, `src/inverse/charCount.ts`, `src/inverse/shortScene.ts`, `src/budget/page.ts`

## The question

Give the agent a picture and a hard cap on program length: 60, 100, 150, 200, 300, 400, 600 or 800 characters. How close can a GFL program of that length get? Doing this for every budget gives a curve of error against length, per picture and on average. It is a rate–distortion curve for a scene language: the same idea as fitting a shader in a tweet, turned into a measurement.

## Result

Mean over 8 pictures, error as root mean square pixel error in percent of full scale (lower is closer):

| budget | 60 | 100 | 150 | 200 | 300 | 400 | 600 | 800 | no cap |
|---|---|---|---|---|---|---|---|---|---|
| mean error | 23.8% | 20.4% | 15.0% | 12.6% | 11.1% | 10.5% | 9.8% | 9.5% | 10.2% |
| mean length used | 58 | 90 | 137 | 188 | 291 | 369 | 539 | 690 | 699 |

- **The knee is near 200 characters.** Going from 100 to 200 characters cuts the error from 20.4% to 12.6%. After 300, each further 100 characters buys well under one point.
- **The uncapped search wastes characters.** The plain photo search, with its usual penalty per shape and no cap, used 699 characters on average and landed at 10.2%, no better than the 600-character cap (9.8% at 539). On the apple it used 1,227 characters for the same 11.1% that the 600 cap reached in 590.
- **About half of every program is names, not numbers.** In the 300-character entries, 52% of the characters are node and parameter names (`material :color` alone is 18%), 23% brackets and spaces, 21% numbers and 4% color names. So at these sizes the curve measures GFL's spelling as much as the search. A terse positional form, like the one-letter names twigl gives shaders, should fit roughly twice the shapes in the same budget. That is an estimate from these counts, not a measurement.
- **Lighting sets a floor.** GFL shades every surface with one fixed light, so a flat red disc on a white wall cannot come out flat. The disc is recognizable at 100 characters (11.1%) and only creeps down to 7.4% at 800, mostly by adding shapes that patch the shading.
- **Known programs show the search's gap.** Two targets are renders of GFL programs whose short form is 292 characters ("Ball, block, ball") and 394 characters ("Snowman"). At the 300 and 400 caps the exact program fits, but the search reached 4.3% and 6.5%, not 0%. At 600 it found a 306-character program for the first at 2.9%, with the small green ball moved toward the camera and shrunk: from one viewpoint, nearer-and-smaller looks like farther-and-bigger. The depth ambiguity of inverse graphics shows up directly as a second program of almost the same length.

Per picture (error at each cap):

| picture | 60 | 100 | 150 | 200 | 300 | 400 | 600 | 800 | no cap (chars) |
|---|---|---|---|---|---|---|---|---|---|
| Red disc on white | 21.0 | 11.1 | 10.4 | 8.8 | 8.3 | 8.0 | 7.8 | 7.4 | 7.9 (544) |
| Apple | 25.8 | 21.7 | 14.0 | 13.0 | 12.4 | 11.5 | 11.1 | 10.4 | 11.1 (1227) |
| Sunset | 24.0 | 21.5 | 14.7 | 13.5 | 13.3 | 11.8 | 10.9 | 10.6 | 13.2 (512) |
| House | 26.0 | 24.4 | 22.6 | 20.6 | 19.2 | 18.1 | 17.0 | 16.7 | 16.1 (1167) |
| Mountains | 24.5 | 22.2 | 15.9 | 15.1 | 14.6 | 14.2 | 13.9 | 13.5 | 13.5 (577) |
| Three balls | 16.8 | 16.2 | 13.6 | 11.6 | 10.3 | 9.2 | 8.5 | 8.0 | 8.6 (587) |
| Snowman (GFL, 394 ch) | 30.9 | 24.1 | 15.1 | 8.2 | 6.5 | 6.5 | 6.4 | 6.4 | 7.9 (675) |
| Ball, block, ball (GFL, 292 ch) | 21.7 | 21.7 | 14.0 | 9.8 | 4.3 | 4.3 | 2.9 | 2.9 | 3.1 (306) |

## What counts as a character

`gflChars` (`src/inverse/charCount.ts`) rebuilds the program from the reference tokenizer's tokens: comments are dropped, and one space is kept only between two atoms (numbers, symbols, keywords) that would otherwise run together. Brackets and strings need no space. So layout and comments are free, and every character the parser reads costs one. Nothing else is normalized: `.5` costs 2 and `0.5` costs 3, because both are legal and the author picked one. A program that does not parse has no count and no score.

This cannot be gamed by formatting. It can be "gamed" only by writing shorter GFL, which is the point.

## How entries are checked

Every entry in `public/budget/results.json` is the minified source itself, so the stored text is exactly what was counted. Each one is parsed by `parseGFL`, rendered by the reference CPU renderer (`renderFrame`, the renderer the judge uses) at the judge's 96 × 96, and scored against the target painted at 96 × 96. The search's own fast score at 48 × 48 is never the reported number. `gfl budget check public/budget/results.json` re-does all of this, and a test runs it on every push, so the page cannot drift from the programs.

## How the search works under a cap

It is the photo search from `src/inverse/photoSearch.ts` (add the best shape, nudge shapes, drop shapes that do nothing) with three changes:

1. **A hard length check.** Every candidate scene is measured with the short printer before it is scored, and a scene over the cap is never accepted, not even for a moment during a climb.
2. **A short printer** (`src/inverse/shortScene.ts`) writes the scene as compactly as GFL allows: defaults left out (no material for white, no `:center` at the origin), no leading zeros, a bare `(union ...)`, and for each color the shorter of its palette name and an `[r g b]` triple that maps to the same palette entry (`[.3 0 1]` for lavender instead of `"lavender"`).
3. **Precision as a choice.** Each budget is searched with numbers rounded to 1 and to 2 decimals. One decimal leaves room for more shapes; two place them better. Small caps mostly pick 1, large caps 2.

Budgets run from small to large, and each also starts a run from the best program of the cap below, the way an anytime algorithm refines a coarse answer. The entry for a cap is the best checked program that fits it, so the error never rises with the budget. Where no run under a cap beat the smaller cap's program, the page marks it `=` (3 of 64 entries, all on "Ball, block, ball").

Runs count rounds, not seconds (1,500 rounds, seeds 1 and 2), so the same command gives the same numbers on any machine: `gfl budget run`.

## For other agents

The scoring is open to any agent, not only the search. `gfl budget score --target apple --budget 100 program.gfl` prints `OK: 97/100 characters, error 21.7%` or `FAIL` with the reason (over budget, does not parse). The targets are listed by `gfl budget targets`. A language model given the picture and a cap is the obvious next entrant, and it would land on the same chart as the search.

## Limits

- **Small sample.** 8 pictures, 2 seeds per setting. Differences under about one point between neighboring caps are within run-to-run noise; the 3 carried entries show that a single run can miss the improvement a bigger cap allows.
- **Not real photographs.** Six pictures are painted in code (gradients, soft edges, triangles the search cannot draw exactly) and two are GFL renders. They stand in for photos so the numbers are reproducible; real photos can be tried live on the page, scored by the search at 48 × 48.
- **One kind of program.** The search only writes spheres, boxes turned about the view axis and a backdrop plane. GFL's `repeat`, `mirror`, `smooth-union` and functions could say more per character, and a smarter writer would beat these curves.
- **One metric.** Root mean square error rewards getting large areas of color right and barely notices a thin stem or a window. A perceptual or edge-weighted score would rank some entries differently.
- **The frame-relative literals (`gfl compact`, docs/surreal-coordinates.md) are not used.** Their frame header costs more than it saves at these sizes; they pay off on longer programs.
