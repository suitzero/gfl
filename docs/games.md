# GFL carts: tiny games written in GFL

Page: [suitzero.github.io/gfl/games.html](https://suitzero.github.io/gfl/games.html) · code: `src/game/`

## Why

The character-budget work ([char-budget.md](char-budget.md)) asks how short a program can be and still draw a picture. The next step is a program that draws a *game*: frames that change with time and with buttons. Before an agent can recover a game from playing it, there has to be a game whose exact source is known, so every recovered program can be checked frame by frame. These carts are that ground truth.

## The format

A cart is a GFL program with two forms in front:

```lisp
(state x 0 v .03)                          ; names and starting values
(step x (+ x v)                            ; each name's next value
      v (if (> (abs (+ x v)) .9) (- v) v))
(sphere :radius .1 :center [x 0 0])        ; ordinary GFL; state names read as numbers
```

- Each frame, every state name is defined to its current value and the GFL after the two forms is drawn. Then `step` runs once and computes **all** next values from the current ones at the same time, so the order of rules never matters.
- Inside `step`: the buttons `L R U D A` are 1 while held, `f` is the frame number, and besides GFL's number operators (`+ - * / mod min max sin cos tan abs sqrt floor`) there are `if < > <= >= = and or not`. These extra operators live only in `step`: the picture part is plain GFL that compiles to GLSL as before.
- There is no randomness. Games that need variety take it from the frame number, as Dodge does with `(mod (* f .618) 1.7)`. So the same buttons always give the same frames, on every machine. That is the property the inverse task needs.
- Frames run at 30 per second. The picture part's `time` is `f / 30`.

The whole cart counts toward a character budget with the same rule as before (`gflChars`: comments and spare spaces free).

## The four carts

| cart | buttons | characters | what it does |
|---|---|---|---|
| Paddle | left, right | 569 | keep a bouncing ball up with a paddle; a bar counts the hits |
| Dodge | left, right | 545 | a block falls at a new place each time, a little faster; a bar counts the hits taken |
| Flap | action | 495 | flap on a press (not while held) through gaps that scroll in |
| Bounce | none | 411 | two things bounce around by themselves: a game with no player, which is a video |

(Counts are the minified length: the comment line and the layout are free.)

## Checking

`compareCarts(a, b, runs, size)` plays two carts on the same runs of buttons and compares every frame: mean and worst root mean square pixel error, and how many frames are identical. A recovered program passes when its frames match the cart's on runs of buttons it never saw. Frames can be drawn by the reference renderer (what the judge uses) or by the fast exact-intersection path for scenes made of spheres, boxes and a backdrop; the two differ only along edges, and two carts are always compared with the same one.

## Recovered from play

The inverse task: an agent watches a hidden cart being played, never reads its source, and writes the shortest cart it can under each character budget (100 to 800). It is scored on two runs of buttons it never saw, frame by frame against the hidden cart, with the reference renderer at 48 × 48. Code: `src/game/perceive.ts`, `src/game/infer.ts`, `src/game/inverseRun.ts`; run it with `gfl games infer`; results in `public/games/inverse.json`, shown on the games page.

**What the agent sees.** Three runs of 480 frames (16 seconds each) at 48 × 48, played by pressing buttons at random in stretches of 6 frames. Only pixels and its own button presses.

**How it works.**

1. *See.* Each pixel is labeled with the palette color it is a shade of; the most common color is the backdrop; touching pixels of one label form an object. Objects are followed across frames, pairing closest first and telling same-colored objects apart by their usual size, so a block that touches the score bar and parts again keeps its identity. Positions are pixel means, finer than a pixel. Objects that nearly always run off an edge (Flap's pipes) are measured by their inner edge and drawn long.
2. *Explain.* Each object's x and y over time are fitted with a small library of motion rules, each written as cart code: stays put; moved by two buttons; bounces between two walls; scrolls and wraps around, optionally faster after each wrap; falls and flaps on a press; jumps to a new place, from the frame number, whenever another coordinate wraps; bounces off a line only while another object is under it (the catch rule, below); and, for a box whose width changes, a counter of crossings that widens it (the score bar, below). A rule's numbers are fitted by running it *as a cart* and matching the track, with coarse grids first because the walls and wrap points are often off screen.
3. *Assemble.* Starting from the backdrop alone, the agent keeps adding the object or rule upgrade that removes the most frame error per added character, measured by playing the candidate cart on its own runs. Every cart on the way is the answer for the budgets it fits.

**Results** (held-out mean frame error; the backdrop alone gives the scale):

| cart | hidden cart | backdrop alone | recovered | what it got |
|---|---|---|---|---|
| Bounce | 411 ch | 6.6% | 3.0% at 417 ch | all four motions as bounces; speeds .023 .017 .019 .027 and walls .9 .9 .86 .85, against the hidden .023 .017 .019 .027 and .9 .9 .85 .85 |
| Flap | 495 ch | 8.3% | 1.2% at 544 ch | the bird's physics exactly: flap speed .05, gravity .004, top fall speed .06, floor and ceiling at ±1; both pipes as scroll-and-wrap; each pipe's height as a jump at each wrap |
| Dodge | 545 ch | 5.1% | 2.8% at 544 ch | the player moved by left and right at .07 per frame; the block falling and getting faster by .002 after each pass; the block's new place at each pass; the score bar growing .03 each time the block passes -.71 within .3 of the player (hidden: .03, -.72, .25) |
| Paddle | 569 ch | 6.7% | 3.2% at 563 ch | the paddle moved by left and right at .06 per frame; the ball bouncing off the walls, the top, and the paddle only when the paddle is under it, and coming back at .6 after a miss; the score bar growing .02 at each catch |

(Flap and Dodge moved from 2.3% and 3.6% when the results were re-run with the box-or-ball choice added for the videos below; that choice drew Dodge's player and Flap's bird closer.)

**The catch rule.** Paddle's ball needed a rule that reads two other objects:

```
c (if (< c -1.2) .599 (+ c d))
d (if (or (> (+ c d) .956) (and (< (+ c d) -.793) (> c -.793) (< (abs (- a e)) .23))) (- d) d)
```

`c` is the ball's height and `d` its speed; `a` is the ball's x (a plain bounce) and `e` the paddle's x (moved by the buttons). The ball turns at the top, and at the floor line only if it is within `.23` of the paddle; otherwise it falls on and comes back at `.599`. The hidden cart says `.95`, `-.8`, `.27` and `.6`. The agent tries the rule for every height that turns round only sometimes, with its own x and every other object that the buttons move as partners.

Fitting it by searching every number at once fails: one wrong number makes one catch a miss, and from there the whole run of 16 seconds is out of step, so the error is flat everywhere except at the answer. So the levels are read off first. Between turns the ball moves by exactly its speed each frame, so a line with that slope fits each straight stretch, and two neighboring lines meet at the peak the ball reached, also across the frames where the top of the swing is cut off by the screen's edge. A cart turns the frame after the next value would pass the level, so the level lies within one step of each peak; the middle of what every peak allows is the estimate. With speed, start and levels in hand, only the catch width and the reset line are left to grids, and the error on the agent's runs is .0066, the same as the hidden rule's own (both come from the pixel grid). The width is the least pinned down: catches near the paddle's end are rare in random play, so any width from about .15 to .3 explains the runs equally, and the agent takes the middle.

**The score bars.** Both bars widen by a fixed step when something happens. The agent writes that as a counter:

```
g c
h (+ h (and (> g -.78) (< c -.78) (< (abs (- a e)) .3)))
... (box :size [(+ .005 (* .02 h)) .04 .04])
```

`g` keeps last frame's ball height, so "was above the line, now below it, with the paddle near" is a catch, and the bar's half width is `.005 + .02` per catch. The hidden cart counts with its own catch test and grows by `.02`; Dodge's comes out as `.03` per hit on a line at `-.71`, against the hidden `.03` and `-.72`.

The bar is the hard part to see. At 48 × 48 it is one or two pixels tall and starts less than a pixel wide, so its measured width moves in whole pixels: the first hit of a run often changes nothing, and the next adds a pixel. Fitting width as a straight line in the count picks the wrong events. So the agent draws boxes of every width with its own renderer at the bar's place and measures them the way it measured the game, and scores each candidate counter (which object crosses, which line, which object must be near, how near) by how well *those* measurements match the bar's, frame by frame. Candidates that count the same frames are scored once. The step and the base come out of that; the bar's exact place and height, which decide which pixels it covers as much as its width does, are then nudged together by playing the cart against the frames. On Dodge that last step is the difference between the counter making the frames worse and making them better.

What the misses say:

- **The shortest explanation that fits is not always the true one.** Flap's gap height in the hidden cart is `(mod (* f .37) 1)`. The agent found `(mod (* f .4422) .958)` plus an offset: it agrees at every wrap the agent saw, and because wraps in Flap happen on fixed frames whatever the buttons, it also agrees on the held-out runs. It would part from the truth on a longer game. More runs would not help; only longer ones would. An agent that chooses its own play should spend it on time, not variety.
- **Small things barely move the score.** The counters take Paddle from 3.21% to 3.15% and Dodge from 2.84% to 2.79%: a bar a few pixels wide is a few pixels of the frame. They are recovered because they are true, not because the error asked for them; a measure that weighs what changes would show it better.
- **The error measure is coarse.** Frame RMS at 48 × 48 is dominated by the backdrop and big shapes: a backdrop alone already scores 5 to 8%, and a ball in the wrong place costs about a point. The table's "what it got" column, from reading the recovered carts, says more than the percentages.

The recovered carts are on the games page, playing next to the hidden ones on a run of buttons the agent never saw, with their source.

## Recovered from video

A video is a game nobody plays. The agent watches the first 240 frames (8 seconds) of each video at 48 × 48, writes carts under the same budgets, and each cart then plays on. It is scored on the 240 frames it watched and on the 240 frames after, which it never saw, so a cart that found the motion is *predicting* the video. The baseline is holding up the last frame it saw. Code: `src/game/videos.ts`, `src/game/videoRun.ts`; run with `gfl games video`; results in `public/games/video.json`.

Two rules join the library for this, both closed forms in the frame number that need no state: a steady drift `(+ a (* v f))` and a sine wave `(+ c (* A (sin (+ (* w f) p))))`, the wave found by a frequency sweep with least squares at each frequency. A wave must beat a straight line by 30% to be kept: over 8 seconds, part of a slow wave can fit a straight drift a hair better and then turn back in frames it never saw (the sunset did exactly that before this rule).

| video | made by | last frame held, after | recovered | watched / after | what it got |
|---|---|---|---|---|---|
| Pendulum | GFL, 286 ch | 7.3% | 285 ch | 2.7% / 2.7% | the swing at 2.2 radians a second (.0733 a frame) and the bob rising and falling at twice that, as two waves |
| Sun, planet, moon | GFL, 354 ch | 6.2% | 259 ch | 4.3% / 4.3% | the sun, and the planet's ellipse (.65 by .4 at 1.1 radians a second); not the moon |
| Two cars on a wheel | painted | 9.5% | 560 ch | 3.7% / 3.7% | both cars going round at .05 radians a frame, radius .6, half a turn apart, and the post |
| Sun going down | painted | 5.0% | 234 ch | 7.5% / 6.5% | the sun sinking .004 a frame, and the sea in front of it |
| Bounce | the cart, 411 ch | 9.5% | 417 ch | 3.5% / 4.4% | all four bounces |

- **A program does not get worse in the part it never saw.** Every recovered cart scores about the same after as during; holding up the last frame starts perfect and drifts away. That is the point of writing the video as a program rather than storing it.
- **Sums are out of reach.** The moon circles a planet that circles the sun: each of its coordinates is a sum of two waves, and every rule here is one wave. No rule adds two motions together yet.
- **GFL has no flat paint.** Its one light shades every ball, so a flat painted disc is matched better by a square facing the camera, which the light colors evenly. The agent tries both shapes for each object; for the painted sun and the painted cars it picked squares. The sunset's floor (7.5% even on the frames it watched) is that shading, which is why holding up the last frame beats it over 8 seconds there, though not over longer ones.
- **Pixels at edges are noise.** Painted edges blend two colors into a third, which the agent sees as small extra objects; on the wheel it spent characters on one of them for no gain.

## Next

Sums of motions (the moon), and an agent that chooses its own buttons instead of pressing at random. Real video needs a backdrop that is not one flat color, which the seeing step does not handle yet.
