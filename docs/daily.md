# GFL 오늘의 문제 (daily problem)

Page: [suitzero.github.io/gfl/daily.html](https://suitzero.github.io/gfl/daily.html) · code: `src/daily/`

Like LeetCode's daily problem, but in GFL. Solving small problems in the language every day is how its author gets fluent in it, and every place where a solution feels longer than it should is a candidate fix to the language.

## What a day gives

One problem per local date, the same on every machine. Day 1 is 2026-12-27. The first 42 days follow a fixed list, easy to hard (`schedule.ts`); after that every day is a harder generated edit.

| kind | where it comes from | how it is graded |
|---|---|---|
| 셰이더 장면 (scene) | hand-written, `problems.ts` | the judge's `looks-like`: every palette color in either picture must overlap the hidden answer's by 0.8 |
| 파도 (wave) | hand-written; scenes that move with `time` | `looks-like` at five times (0, 0.6, 1.3, 2.1, 3.4 s) |
| 게임 규칙 (game) | hand-written carts with an empty `(step)` | both carts played on the same button presses, 2 runs of 150 frames at 40 × 40; worst frame error at most 2% |
| 공간 편집 (edit) | the judge's task generator, seeded by the day | the generated spec (rests-on, place, turn, keep-rest, …) |

The judge gained one option for the moving scenes: `JudgeContext.time`, the seconds `time` reads in its renders.

`daily.test.ts` checks that the judge fails every starting program and passes every reference answer, for every hand-written problem and every generated day in the list.

## Lengths

After a pass or a give-up the page shows the answer's length next to the reference answer's: characters as the budget work counts them (`gflChars`: comments and spare spaces free), and tokens of that minified code with Anthropic's published legacy tokenizer, the same proxy as `src/eval/tokens.ts`. The tokenizer runs on WebAssembly in the package, so the page has its own small byte-pair encoder over the same ranks (`tokens.ts`); the test checks it gives the same counts. Hand-written references are by Claude; edit references are the generator's own answers.

## 막힌 곳 (friction notes)

A note box under the editor. Notes are kept in the browser's localStorage only (this browser, this device). Buttons copy them as Markdown, download them as a file, or open a prefilled GitHub issue on this repo to submit by hand.
