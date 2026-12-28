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

## Next

The inverse direction: watch frames from a run of buttons, possibly choosing the buttons, and write the shortest cart under a character budget whose frames match on new runs. Bounce, with no buttons, is the video case.
