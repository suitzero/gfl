/**
 * The first GFL carts: three tiny games and one that plays itself.
 * Their sources are the ground truth for the inverse tasks: a run of buttons
 * gives exactly the same frames every time.
 */
import { gflChars } from '../inverse/charCount';

export interface CartInfo {
  id: string;
  name: string;
  /** Buttons the game reads, in words, for the page. */
  controls: string;
  source: string;
}

const PADDLE = `; Paddle: keep the ball up. Left and right move the paddle.
(state p 0 x 0 y .5 u .031 v -.023 s 0)
(step
  p (max -.8 (min .8 (+ p (* .06 (- R L)))))
  x (+ x u)
  y (if (< y -1.2) .6 (+ y v))
  u (if (> (abs (+ x u)) .95) (- u) u)
  v (if (or (> (+ y v) .95) (and (< (+ y v) -.8) (> y -.8) (< (abs (- x p)) .27))) (- v) v)
  s (+ s (and (< (+ y v) -.8) (> y -.8) (< (abs (- x p)) .27))))
(union
  (material :color "dark-blue" (plane :normal [0 0 1] :offset 3))
  (material :color "orange" (translate :offset [p -.88 0] (box :size [.25 .04 .1])))
  (material :color "white" (sphere :radius .07 :center [x y 0]))
  (material :color "yellow" (translate :offset [-.9 .93 0] (box :size [(+ .01 (* .02 (min s 40))) .02 .02]))))`;

const DODGE = `; Dodge: a block falls faster and faster. Left and right move you.
(state p 0 x .3 y 1.1 v .02 h 0)
(step
  p (max -.85 (min .85 (+ p (* .07 (- R L)))))
  y (if (< y -1.1) 1.1 (- y v))
  x (if (< y -1.1) (- (mod (* f .618) 1.7) .85) x)
  v (if (< y -1.1) (min .06 (+ v .002)) v)
  h (+ h (and (< y -.72) (> (+ y v) -.72) (< (abs (- x p)) .25))))
(union
  (material :color "dark-purple" (plane :normal [0 1 2] :offset 2.7))
  (material :color "green" (translate :offset [p -.85 0] (box :size [.12 .08 .08])))
  (material :color "red" (translate :offset [x y 0] (box :size [.12 .12 .12])))
  (material :color "red" (translate :offset [.9 .93 0] (box :size [(+ .01 (* .03 (min h 20))) .02 .02]))))`;

const FLAP = `; Flap: press the action button to flap through the gaps.
(state y 0 v 0 a 0 x 1.3 g 0 c 0)
(step
  v (if (and A (not a)) .05 (max -.06 (- v .004)))
  a A
  y (max -1 (min 1 (+ y v)))
  x (if (< x -1.3) 1.3 (- x .02))
  g (if (< x -1.3) (- (mod (* f .37) 1) .5) g)
  c (+ c (and (< (abs (- x -.5)) .02) (> (abs (- y g)) .3))))
(union
  (material :color "blue" (plane :normal [0 0 1] :offset 3))
  (material :color "yellow" (sphere :radius .08 :center [-.5 y 0]))
  (material :color "green" (translate :offset [x (+ g 1.3) 0] (box :size [.1 1 .1])))
  (material :color "green" (translate :offset [x (- g 1.3) 0] (box :size [.1 1 .1]))))`;

const BOUNCE = `; Bounce: two balls and a block that move by themselves. No buttons.
(state x -.4 y .3 u .023 v .017 a .5 b -.2 c -.019 d .027)
(step
  x (+ x u) y (+ y v) a (+ a c) b (+ b d)
  u (if (> (abs (+ x u)) .9) (- u) u)
  v (if (> (abs (+ y v)) .9) (- v) v)
  c (if (> (abs (+ a c)) .85) (- c) c)
  d (if (> (abs (+ b d)) .85) (- d) d))
(union
  (material :color "dark-green" (plane :normal [0 0 1] :offset 3))
  (material :color "pink" (sphere :radius .12 :center [x y 0]))
  (material :color "orange" (translate :offset [a b 0] (box :size [.12 .12 .12]))))`;

export const CARTS: readonly CartInfo[] = [
  { id: 'paddle', name: 'Paddle', controls: 'Left and right arrows move the paddle', source: PADDLE },
  { id: 'dodge', name: 'Dodge', controls: 'Left and right arrows move the green block', source: DODGE },
  { id: 'flap', name: 'Flap', controls: 'Space or Z flaps', source: FLAP },
  { id: 'bounce', name: 'Bounce', controls: 'No buttons: it plays itself', source: BOUNCE },
];

export const cartChars = (c: CartInfo) => gflChars(c.source);
