/**
 * The hand-written daily problems, easy to hard.
 *
 * Every problem has a starting program and a reference answer written by
 * Claude. `problems.test.ts` checks that the judge fails every start and
 * passes every answer, so a problem cannot ship unsolvable or already solved.
 *
 * Kinds:
 * - picture: match the hidden answer's picture (the judge's `looks-like`).
 *   A problem with `times` moves, and is judged at each of those seconds.
 * - game: a cart (src/game/cart.ts) whose `step` rule is missing. Judged by
 *   playing both carts on the same button presses and comparing every frame.
 * Generated spatial edits (src/judge/generate.ts) fill the days in between;
 * see schedule.ts.
 */
import type { Button } from '../game/cart';

export type Category = 'scene' | 'wave' | 'game' | 'edit';

export const CATEGORY_NAMES: Record<Category, string> = {
  scene: '셰이더 장면',
  wave: '파도',
  game: '게임 규칙',
  edit: '공간 편집',
};

interface Base {
  id: string;
  category: Category;
  title: string;
  /** 1 (easy) to 5 (hard). */
  level: number;
  /** What to do, in Korean. Backticks mark code. */
  text: string;
  start: string;
  answer: string;
}

export interface PictureProblem extends Base {
  kind: 'picture';
  /** Seconds at which a moving scene is judged. Absent: a still picture, judged at time 0. */
  times?: number[];
  /** Overlap each color needs with the answer's picture (default 0.8). */
  iou?: number;
}

export interface GameProblem extends Base {
  kind: 'game';
  /** Buttons the cart reads; the judge presses these at random. */
  buttons: Button[];
}

export type HandProblem = PictureProblem | GameProblem;

/** Seconds a moving picture is judged at. */
export const WAVE_TIMES = [0, 0.6, 1.3, 2.1, 3.4];

const P = (p: Omit<PictureProblem, 'kind'>): PictureProblem => ({ kind: 'picture', ...p });
const G = (p: Omit<GameProblem, 'kind'>): GameProblem => ({ kind: 'game', ...p });

/** A cart backdrop and default camera: the picture spans about -1..1 in x and y. */
const BACK = (color: string) => `(material :color "${color}" (plane :normal [0 0 1] :offset 3))`;

export const PROBLEMS: HandProblem[] = [
  // ---------------- week 1: pictures, one idea each ----------------
  P({
    id: 'sit-ball', category: 'scene', level: 1, title: '공을 바닥에 앉히기',
    text: `공의 반지름을 0.5로 줄이고, 바닥(y = -1)에 딱 붙게 내려 놓으세요.`,
    start: `(scene
  (camera :position [0 1 4])
  (material :color "orange" (sphere :radius 1))
  (material :color "dark-blue" (plane :offset 1)))`,
    answer: `(scene
  (camera :position [0 1 4])
  (material :color "orange" (sphere :radius .5 :center [0 -.5 0]))
  (material :color "dark-blue" (plane :offset 1)))`,
  }),
  P({
    id: 'snowman', category: 'scene', level: 1, title: '눈사람',
    text: `몸통 위에 머리를 올려 눈사람을 만드세요. 머리는 반지름 0.4인 흰 공이고 몸통 위에 닿아 있습니다. 머리 앞쪽 가운데에 반지름 0.08인 주황색 코가 붙어 있어요.

오른쪽 위 그림이 목표입니다.`,
    start: `(scene
  (camera :position [0 .8 5])
  (material :color "white" (sphere :radius .7 :center [0 -.3 0]))
  (material :color "dark-green" (plane :offset 1)))`,
    answer: `(scene
  (camera :position [0 .8 5])
  (material :color "white" (union
    (sphere :radius .7 :center [0 -.3 0])
    (sphere :radius .4 :center [0 .8 0])))
  (material :color "orange" (sphere :radius .08 :center [0 .8 .4]))
  (material :color "dark-green" (plane :offset 1)))`,
  }),
  P({
    id: 'holed-box', category: 'scene', level: 1, title: '구멍 뚫린 상자',
    text: `상자에서 공을 빼서(\`subtract\`) 모서리만 남은 상자를 만드세요. 공은 상자와 중심이 같고 반지름은 상자 반 너비의 1.3배쯤입니다.`,
    start: `(scene
  (camera :position [2 1.6 2.4])
  (material :color "blue" (box :size [.6 .6 .6]))
  (material :color "light-gray" (plane :offset .6)))`,
    answer: `(scene
  (camera :position [2 1.6 2.4])
  (material :color "blue" (subtract (box :size [.6 .6 .6]) (sphere :radius .78)))
  (material :color "light-gray" (plane :offset .6)))`,
  }),
  P({
    id: 'traffic-light', category: 'scene', level: 2, title: '신호등',
    text: `짙은 회색 기둥 앞에 빨강, 노랑, 초록 불을 위에서 아래로 세 개 다세요. 불은 반지름 0.2, 간격 0.5, 가운데 불이 원점에 있고 기둥 앞면(z = 0.2)에 반쯤 묻혀 있습니다.`,
    start: `(scene
  (camera :position [0 0 4])
  (material :color "dark-gray" (box :size [.35 .8 .2]))
  (material :color "dark-blue" (plane :offset 1.2)))`,
    answer: `(scene
  (camera :position [0 0 4])
  (material :color "dark-gray" (box :size [.35 .8 .2]))
  (material :color "red" (sphere :radius .2 :center [0 .5 .2]))
  (material :color "yellow" (sphere :radius .2 :center [0 0 .2]))
  (material :color "green" (sphere :radius .2 :center [0 -.5 .2]))
  (material :color "dark-blue" (plane :offset 1.2)))`,
  }),
  P({
    id: 'fence', category: 'scene', level: 2, title: '울타리',
    text: `기둥 하나를 \`repeat\`로 7개로 늘려 울타리를 만드세요. 기둥 간격은 0.5이고, 가운데 기둥이 x = 0에 오게 합니다.`,
    start: `(scene
  (camera :position [0 1 4.5])
  (material :color "brown" (box :size [.08 .5 .08]))
  (material :color "dark-green" (plane :offset .5)))`,
    answer: `(scene
  (camera :position [0 1 4.5])
  (material :color "brown" (translate :offset [-1.5 0 0]
    (repeat :count 7 :spacing .5 (box :size [.08 .5 .08]))))
  (material :color "dark-green" (plane :offset .5)))`,
  }),
  P({
    id: 'table', category: 'scene', level: 2, title: '탁자',
    text: `상판 아래에 다리 네 개를 다세요. 다리는 굵기(반 너비) 0.06, 상판 모서리에서 안쪽으로 0.1 들어온 곳에 있고 바닥까지 닿습니다. \`mirror\`를 두 번 쓰면 다리 하나만 적어도 됩니다.`,
    start: `(scene
  (camera :position [2 2 3])
  (material :color "brown" (translate :offset [0 .45 0] (box :size [1 .05 .6])))
  (material :color "peach" (plane :offset .5)))`,
    answer: `(scene
  (camera :position [2 2 3])
  (material :color "brown" (union
    (translate :offset [0 .45 0] (box :size [1 .05 .6]))
    (mirror (mirror :axis [0 0 1] (translate :offset [.9 -.05 .5] (box :size [.06 .45 .06]))))))
  (material :color "peach" (plane :offset .5)))`,
  }),
  P({
    id: 'grid', category: 'scene', level: 2, title: '4 × 4 격자',
    text: `파란 상자를 4 × 4 격자로 까세요. 간격은 0.6이고 격자 가운데가 원점 위에 옵니다.`,
    start: `(scene
  (camera :position [2 2.5 3])
  (material :color "blue" (box :size [.2 .2 .2]))
  (material :color "light-gray" (plane :offset .2)))`,
    answer: `(scene
  (camera :position [2 2.5 3])
  (material :color "blue" (translate :offset [-.9 0 -.9]
    (repeat :count 4 :spacing .6 (repeat :count 4 :axis [0 0 1] :spacing .6 (box :size [.2 .2 .2])))))
  (material :color "light-gray" (plane :offset .2)))`,
  }),

  // ---------------- week 2: game rules, functions, a first wave ----------------
  G({
    id: 'walk-right', category: 'game', level: 1, title: '오른쪽으로 걷기',
    text: `빈 \`(step)\`을 채우세요. 공은 매 프레임 x가 0.03씩 늘고, x가 0.9를 넘으면 다음 프레임에 -0.9로 돌아갑니다.

\`(step x 새값)\`처럼 이름과 다음 값을 짝지어 씁니다. \`(if 조건 a b)\`, \`(> a b)\`를 쓸 수 있어요.`,
    buttons: [],
    start: `(state x -.9)
(step)
(union
  ${BACK('dark-blue')}
  (material :color "yellow" (sphere :radius .1 :center [x 0 0])))`,
    answer: `(state x -.9)
(step x (if (> x .9) -.9 (+ x .03)))
(union
  ${BACK('dark-blue')}
  (material :color "yellow" (sphere :radius .1 :center [x 0 0])))`,
  }),
  G({
    id: 'move-box', category: 'game', level: 1, title: '버튼으로 움직이기',
    text: `오른쪽 버튼(R)을 누르는 동안 상자가 프레임마다 0.05씩 오른쪽으로, 왼쪽(L)이면 왼쪽으로 움직입니다. 상자는 -0.8에서 0.8 밖으로 나가지 않아요.

버튼은 누르면 1, 아니면 0입니다. \`min\`, \`max\`로 가두세요.`,
    buttons: ['L', 'R'],
    start: `(state p 0)
(step)
(union
  ${BACK('dark-purple')}
  (material :color "green" (translate :offset [p -.7 0] (box :size [.15 .06 .06]))))`,
    answer: `(state p 0)
(step p (max -.8 (min .8 (+ p (* .05 (- R L))))))
(union
  ${BACK('dark-purple')}
  (material :color "green" (translate :offset [p -.7 0] (box :size [.15 .06 .06]))))`,
  }),
  P({
    id: 'flower', category: 'scene', level: 2, title: '꽃잎 여섯 장',
    text: `노란 꽃심 둘레에 분홍 꽃잎 여섯 장을 \`radial-repeat\`로 돌려 붙이세요. 꽃잎은 반지름 0.3인 공이고 중심에서 0.55 떨어져 있습니다. 꽃은 z축을 보고 서 있어요.`,
    start: `(scene
  (camera :position [0 0 3])
  (material :color "yellow" (sphere :radius .3))
  (material :color "dark-green" (plane :normal [0 0 1] :offset 1)))`,
    answer: `(scene
  (camera :position [0 0 3])
  (material :color "yellow" (sphere :radius .3))
  (material :color "pink" (radial-repeat :count 6 :axis [0 0 1] (sphere :radius .3 :center [0 .55 -.1])))
  (material :color "dark-green" (plane :normal [0 0 1] :offset 1)))`,
  }),
  G({
    id: 'bounce-x', category: 'game', level: 2, title: '벽에 튕기기',
    text: `공이 좌우 벽 사이를 왔다 갔다 합니다. 속도 \`u\`로 움직이다가, 다음 위치의 절댓값이 0.85를 넘으면 속도의 부호를 뒤집습니다. 두 값은 동시에 바뀌니 \`x\`는 지금의 \`u\`로 움직입니다.`,
    buttons: [],
    start: `(state x 0 u .04)
(step)
(union
  ${BACK('dark-green')}
  (material :color "pink" (sphere :radius .12 :center [x 0 0])))`,
    answer: `(state x 0 u .04)
(step x (+ x u) u (if (> (abs (+ x u)) .85) (- u) u))
(union
  ${BACK('dark-green')}
  (material :color "pink" (sphere :radius .12 :center [x 0 0])))`,
  }),
  P({
    id: 'pillars', category: 'scene', level: 3, title: '함수로 기둥 세 개',
    text: `바닥(y = -1)에 선 기둥 세 개를 함수 하나로 만드세요. 높이 0.6 빨강(x = -1.2), 높이 1.2 노랑(x = 0), 높이 1.8 파랑(x = 1.2)이고, 굵기(반 너비)는 0.25입니다.

\`(define (pillar x h color) ...)\`처럼 씁니다.`,
    start: `(scene
  (camera :position [0 1 5])
  (material :color "light-gray" (plane :offset 1)))`,
    answer: `(define (pillar x h c)
  (material :color c (translate :offset [x (- (/ h 2) 1) 0] (box :size [.25 (/ h 2) .25]))))
(scene
  (camera :position [0 1 5])
  (pillar -1.2 .6 "red")
  (pillar 0 1.2 "yellow")
  (pillar 1.2 1.8 "blue")
  (material :color "light-gray" (plane :offset 1)))`,
  }),
  G({
    id: 'gravity', category: 'game', level: 2, title: '중력과 바닥',
    text: `공이 떨어지다가 바닥에서 튕깁니다. 매 프레임 속도 \`v\`에서 0.004를 빼고 \`y\`는 지금의 \`v\`만큼 움직입니다. 다음 위치(\`y + v\`)가 -0.8보다 낮아지면 그 프레임에서 \`v\`를 뒤집습니다(중력은 빼지 않고 \`(- v)\`만).`,
    buttons: [],
    start: `(state y .8 v 0)
(step)
(union
  ${BACK('dark-blue')}
  (material :color "orange" (sphere :radius .1 :center [0 y 0]))
  (material :color "brown" (translate :offset [0 -.95 0] (box :size [1 .05 .05]))))`,
    answer: `(state y .8 v 0)
(step y (+ y v) v (if (< (+ y v) -.8) (- v) (- v .004)))
(union
  ${BACK('dark-blue')}
  (material :color "orange" (sphere :radius .1 :center [0 y 0]))
  (material :color "brown" (translate :offset [0 -.95 0] (box :size [1 .05 .05]))))`,
  }),
  P({
    id: 'bob', category: 'wave', level: 2, title: '물에 뜬 공',
    text: `공이 물 위에서 위아래로 출렁입니다. 높이는 \`0.25 × sin(2t)\`이고 (\`t\`는 \`time\`), 반지름은 0.3입니다. 시간에 따라 움직이는 장면이라 여러 시각에서 채점해요.`,
    times: WAVE_TIMES,
    start: `(scene
  (camera :position [0 .6 3])
  (material :color "red" (sphere :radius .3))
  (material :color "blue" (plane :offset .2)))`,
    answer: `(scene
  (camera :position [0 .6 3])
  (material :color "red" (sphere :radius .3 :center [0 (* .25 (sin (* 2 time))) 0]))
  (material :color "blue" (plane :offset .2)))`,
  }),

  // ---------------- week 3: waves and a few harder rules ----------------
  P({
    id: 'sine-row', category: 'wave', level: 3, title: '공 일곱 개 사인파',
    text: `공 일곱 개(x = -1.5, -1, ..., 1.5)가 줄지어 파도를 탑니다. x에 있는 공의 높이는 \`0.3 × sin(2x - 2t)\`, 반지름은 0.18입니다. 함수 하나를 일곱 번 부르면 됩니다.`,
    times: WAVE_TIMES,
    start: `(define (ball x)
  (sphere :radius .18 :center [x 0 0]))
(scene
  (camera :position [0 .5 4])
  (material :color "white" (union (ball -1.5) (ball 0) (ball 1.5)))
  (material :color "dark-blue" (plane :offset .7)))`,
    answer: `(define (ball x)
  (sphere :radius .18 :center [x (* .3 (sin (- (* 2 x) (* 2 time)))) 0]))
(scene
  (camera :position [0 .5 4])
  (material :color "white" (union (ball -1.5) (ball -1) (ball -.5) (ball 0) (ball .5) (ball 1) (ball 1.5)))
  (material :color "dark-blue" (plane :offset .7)))`,
  }),
  P({
    id: 'board-rock', category: 'wave', level: 3, title: '흔들리는 서프보드',
    text: `서프보드가 파도에 흔들립니다. 보드는 z축을 중심으로 \`0.3 × sin(1.5t)\` 라디안 기울고, 동시에 높이가 \`0.15 × cos(1.5t)\`만큼 오르내립니다. 기울인 다음에 옮기세요(회전이 안쪽).`,
    times: WAVE_TIMES,
    start: `(scene
  (camera :position [0 .8 3.5])
  (material :color "yellow" (box :size [1 .05 .25]))
  (material :color "blue" (plane :offset .3)))`,
    answer: `(scene
  (camera :position [0 .8 3.5])
  (material :color "yellow"
    (translate :offset [0 (* .15 (cos (* 1.5 time))) 0]
      (rotate :axis [0 0 1] :angle (* .3 (sin (* 1.5 time))) (box :size [1 .05 .25]))))
  (material :color "blue" (plane :offset .3)))`,
  }),
  G({
    id: 'jump', category: 'game', level: 3, title: '땅에서만 점프',
    text: `A 버튼을 누르면 점프합니다. 땅(y = -0.7)에 있을 때만 \`v\`가 0.07이 되고, 공중에서는 매 프레임 0.005씩 줄어듭니다. \`y\`는 지금의 \`v\`로 움직이고 땅 아래로 내려가지 않으며, 땅에 닿아 있으면 \`v\`는 0입니다.

정리하면: 땅에 있고 A를 누르면 v = 0.07, 땅에 있고 안 누르면 v = 0, 공중이면 v - 0.005. y는 max(-0.7, y + v).`,
    buttons: ['A'],
    start: `(state y -.7 v 0)
(step)
(union
  ${BACK('blue')}
  (material :color "green" (translate :offset [0 -.85 0] (box :size [1.2 .08 .1])))
  (material :color "red" (translate :offset [0 y 0] (box :size [.08 .08 .08]))))`,
    answer: `(state y -.7 v 0)
(step
  y (max -.7 (+ y v))
  v (if (<= y -.7) (* A .07) (- v .005)))
(union
  ${BACK('blue')}
  (material :color "green" (translate :offset [0 -.85 0] (box :size [1.2 .08 .1])))
  (material :color "red" (translate :offset [0 y 0] (box :size [.08 .08 .08]))))`,
  }),
  P({
    id: 'incoming', category: 'wave', level: 3, title: '밀려오는 파도',
    text: `파도 마루(긴 흰 상자)가 먼 곳(z = -3)에서 카메라 쪽으로 초당 1씩 다가오다가 z = 1에 닿으면 다시 z = -3에서 시작합니다. \`mod\`로 시간을 되감으세요.`,
    times: [0, 0.7, 1.6, 2.5, 3.6],
    start: `(scene
  (camera :position [0 1.2 3])
  (material :color "white" (translate :offset [0 -.4 -3] (box :size [2 .1 .1])))
  (material :color "blue" (plane :offset .5)))`,
    answer: `(scene
  (camera :position [0 1.2 3])
  (material :color "white" (translate :offset [0 -.4 (- (mod time 4) 3)] (box :size [2 .1 .1])))
  (material :color "blue" (plane :offset .5)))`,
  }),
  G({
    id: 'counter', category: 'game', level: 3, title: '튕긴 횟수 막대',
    text: `공은 '벽에 튕기기'처럼 움직입니다(속도 0.05, 벽 0.85). 새 상태 \`s\`는 공이 벽에서 튕길 때마다 1씩 늘고, 위쪽 막대의 길이가 \`s\`를 따라 길어집니다. 막대 그림은 이미 있어요. 세 이름 모두 채우세요.`,
    buttons: [],
    start: `(state x 0 u .05 s 0)
(step)
(union
  ${BACK('dark-blue')}
  (material :color "white" (sphere :radius .1 :center [x 0 0]))
  (material :color "yellow" (translate :offset [-.9 .9 0] (box :size [(+ .01 (* .04 s)) .03 .03]))))`,
    answer: `(state x 0 u .05 s 0)
(step
  x (+ x u)
  u (if (> (abs (+ x u)) .85) (- u) u)
  s (+ s (> (abs (+ x u)) .85)))
(union
  ${BACK('dark-blue')}
  (material :color "white" (sphere :radius .1 :center [x 0 0]))
  (material :color "yellow" (translate :offset [-.9 .9 0] (box :size [(+ .01 (* .04 s)) .03 .03]))))`,
  }),

  // ---------------- weeks 4 to 6: putting ideas together ----------------
  P({
    id: 'windmill-still', category: 'scene', level: 3, title: '풍차 날개',
    text: `주황 날개 네 장을 \`radial-repeat\`로 돌려 붙이세요. 날개는 반 크기 [0.12 0.5 0.03]인 상자이고 날개 가운데가 축에서 0.6 떨어져 있습니다. 축은 카메라를 보는 z축이고, 가운데에 반지름 0.15인 회색 공이 있어요. 첫 날개는 바로 위를 가리킵니다.`,
    start: `(scene
  (camera :position [0 0 3.5])
  (material :color "dark-gray" (sphere :radius .15))
  (material :color "lavender" (plane :normal [0 0 1] :offset 1)))`,
    answer: `(scene
  (camera :position [0 0 3.5])
  (material :color "dark-gray" (sphere :radius .15))
  (material :color "orange" (radial-repeat :count 4 :axis [0 0 1] (translate :offset [0 .6 0] (box :size [.12 .5 .03]))))
  (material :color "lavender" (plane :normal [0 0 1] :offset 1)))`,
  }),
  G({
    id: 'catch', category: 'game', level: 4, title: '패들로 받기',
    text: `공은 위아래로 튕깁니다(\`y\`, \`v\`, 위 벽 0.9). 아래 줄(-0.75)에서는 패들이 밑에 있을 때만, 즉 \`|x - p| < 0.25\`일 때만 튕기고, 못 받으면 계속 떨어지다가 y < -1.2가 되면 0.6에서 다시 시작합니다. 패들 \`p\`는 버튼으로 0.06씩 움직이고 ±0.8 안에 있습니다. 공의 x는 0.3에 고정이에요.

튕기는 조건: 다음 위치가 0.9를 넘거나, 지금은 -0.75 위인데 다음 위치가 -0.75 아래이고 패들이 밑에 있을 때.`,
    buttons: ['L', 'R'],
    start: `(state p 0 y .6 v -.03)
(step)
(union
  ${BACK('dark-blue')}
  (material :color "orange" (translate :offset [p -.83 0] (box :size [.25 .04 .1])))
  (material :color "white" (sphere :radius .07 :center [.3 y 0])))`,
    answer: `(state p 0 y .6 v -.03)
(step
  p (max -.8 (min .8 (+ p (* .06 (- R L)))))
  y (if (< y -1.2) .6 (+ y v))
  v (if (or (> (+ y v) .9) (and (< (+ y v) -.75) (> y -.75) (< (abs (- .3 p)) .25))) (- v) v))
(union
  ${BACK('dark-blue')}
  (material :color "orange" (translate :offset [p -.83 0] (box :size [.25 .04 .1])))
  (material :color "white" (sphere :radius .07 :center [.3 y 0])))`,
  }),
  P({
    id: 'spray', category: 'wave', level: 4, title: '물보라 덩어리',
    text: `공 세 개가 \`smooth-union\`(:k 0.3)으로 녹아 붙은 물보라입니다. 가운데 공(반지름 0.4)은 원점에 있고, 양옆 공(반지름 0.25)은 x = ±(0.6 + 0.25 × sin(2t))에서 들락날락합니다.`,
    times: WAVE_TIMES,
    start: `(scene
  (camera :position [0 .5 3])
  (material :color "white" (union
    (sphere :radius .4)
    (sphere :radius .25 :center [.6 0 0])
    (sphere :radius .25 :center [-.6 0 0])))
  (material :color "dark-blue" (plane :offset .6)))`,
    answer: `(define d (+ .6 (* .25 (sin (* 2 time)))))
(scene
  (camera :position [0 .5 3])
  (material :color "white" (smooth-union :k .3
    (sphere :radius .4)
    (sphere :radius .25 :center [d 0 0])
    (sphere :radius .25 :center [(- d) 0 0])))
  (material :color "dark-blue" (plane :offset .6)))`,
  }),
  G({
    id: 'respawn', category: 'game', level: 4, title: '떨어지는 블록',
    text: `빨간 블록이 위(y = 1.1)에서 떨어집니다. 매 프레임 \`v\`만큼 내려가고, y가 -1.1보다 낮아지면 다음 프레임에 위로 돌아가면서 x는 \`(- (mod (* f .618) 1.6) .8)\`로 새로 정해지고, 속도는 0.003 빨라집니다(최대 0.06). 무작위 대신 프레임 번호 \`f\`를 씁니다.`,
    buttons: [],
    start: `(state x .3 y 1.1 v .03)
(step)
(union
  ${BACK('dark-purple')}
  (material :color "red" (translate :offset [x y 0] (box :size [.1 .1 .1]))))`,
    answer: `(state x .3 y 1.1 v .03)
(step
  y (if (< y -1.1) 1.1 (- y v))
  x (if (< y -1.1) (- (mod (* f .618) 1.6) .8) x)
  v (if (< y -1.1) (min .06 (+ v .003)) v))
(union
  ${BACK('dark-purple')}
  (material :color "red" (translate :offset [x y 0] (box :size [.1 .1 .1]))))`,
  }),
  P({
    id: 'robot-still', category: 'scene', level: 3, title: '작은 로봇',
    text: `몸통 위에 머리를, 아래에 다리 두 개를 붙이세요. 머리는 파랑, 반 크기 [0.3 0.25 0.25], 몸통 바로 위에 닿아 있습니다. 다리는 짙은 회색, 반 크기 [0.12 0.3 0.12], x = ±0.22에서 몸통 바로 아래부터 바닥까지 닿아요. 다리는 \`mirror\`로 하나만 쓰세요.`,
    start: `(scene
  (camera :position [1.2 .8 3.5])
  (material :color "light-gray" (translate :offset [0 .2 0] (box :size [.45 .45 .25])))
  (material :color "dark-green" (plane :offset .85)))`,
    answer: `(scene
  (camera :position [1.2 .8 3.5])
  (material :color "light-gray" (translate :offset [0 .2 0] (box :size [.45 .45 .25])))
  (material :color "blue" (translate :offset [0 .9 0] (box :size [.3 .25 .25])))
  (material :color "dark-gray" (mirror (translate :offset [.22 -.55 0] (box :size [.12 .3 .12]))))
  (material :color "dark-green" (plane :offset .85)))`,
  }),
  P({
    id: 'two-waves', category: 'wave', level: 4, title: '두 파도의 겹침',
    text: `공 아홉 개(x = -2, -1.5, ..., 2)가 두 파도를 더한 높이에 있습니다: \`0.25 × sin(1.5x - 2t) + 0.12 × sin(3x + 1.3t)\`. 반지름은 0.16이에요. 하나는 오른쪽으로, 하나는 왼쪽으로 갑니다.`,
    times: WAVE_TIMES,
    start: `(scene
  (camera :position [0 .6 4.5])
  (material :color "dark-blue" (plane :offset .7)))`,
    answer: `(define (b x)
  (sphere :radius .16 :center [x (+ (* .25 (sin (- (* 1.5 x) (* 2 time)))) (* .12 (sin (+ (* 3 x) (* 1.3 time))))) 0]))
(scene
  (camera :position [0 .6 4.5])
  (material :color "white" (union (b -2) (b -1.5) (b -1) (b -.5) (b 0) (b .5) (b 1) (b 1.5) (b 2)))
  (material :color "dark-blue" (plane :offset .7)))`,
  }),
  G({
    id: 'flap', category: 'game', level: 4, title: '누를 때 한 번만 날갯짓',
    text: `A를 누르는 순간(이전 프레임엔 안 누르고 이번에 누름) 새의 속도 \`v\`가 0.05가 됩니다. 계속 누르고 있어도 다시 날지 않아요. 그 밖에는 매 프레임 0.004씩 줄고 -0.06보다 작아지지 않습니다. 높이 \`y\`는 지금의 \`v\`로 움직이고 ±1 안에 있습니다. \`a\`에 이번 프레임의 A를 기억해 두세요.`,
    buttons: ['A'],
    start: `(state y 0 v 0 a 0)
(step)
(union
  ${BACK('blue')}
  (material :color "yellow" (sphere :radius .08 :center [-.5 y 0])))`,
    answer: `(state y 0 v 0 a 0)
(step
  v (if (and A (not a)) .05 (max -.06 (- v .004)))
  a A
  y (max -1 (min 1 (+ y v))))
(union
  ${BACK('blue')}
  (material :color "yellow" (sphere :radius .08 :center [-.5 y 0])))`,
  }),
  P({
    id: 'stairs', category: 'scene', level: 4, title: '계단',
    text: `상자 하나로 다섯 칸짜리 계단을 만드세요. 칸마다 오른쪽으로 0.4, 위로 0.25씩 올라갑니다. \`repeat\`의 \`:axis\`는 기울어져도 되고, \`:spacing\`은 그 방향의 거리예요(√(0.4² + 0.25²) ≈ 0.4717). 첫 칸은 지금 상자 자리입니다.`,
    start: `(scene
  (camera :position [1 1.5 4])
  (material :color "peach" (translate :offset [-.8 -.875 0] (box :size [.2 .125 .5])))
  (material :color "dark-gray" (plane :offset 1)))`,
    answer: `(scene
  (camera :position [1 1.5 4])
  (material :color "peach" (translate :offset [-.8 -.875 0]
    (repeat :count 5 :axis [.4 .25 0] :spacing .4717 (box :size [.2 .125 .5]))))
  (material :color "dark-gray" (plane :offset 1)))`,
  }),
  G({
    id: 'two-balls', category: 'game', level: 4, title: '반대로 도는 두 공',
    text: `분홍 공은 x로, 주황 공은 y로 튕깁니다. 분홍: 위치 \`a\`, 속도 \`u\`, 벽 ±0.8. 주황: 위치 \`b\`, 속도 \`w\`, 벽 ±0.6. 오른쪽 버튼(R)을 누르는 동안에는 두 공 모두 제자리에 멈춥니다(속도는 그대로).`,
    buttons: ['R'],
    start: `(state a 0 u .035 b 0 w .025)
(step)
(union
  ${BACK('dark-green')}
  (material :color "pink" (sphere :radius .1 :center [a .5 0]))
  (material :color "orange" (sphere :radius .1 :center [-.5 b 0])))`,
    answer: `(state a 0 u .035 b 0 w .025)
(step
  a (if R a (+ a u))
  u (if (and (not R) (> (abs (+ a u)) .8)) (- u) u)
  b (if R b (+ b w))
  w (if (and (not R) (> (abs (+ b w)) .6)) (- w) w))
(union
  ${BACK('dark-green')}
  (material :color "pink" (sphere :radius .1 :center [a .5 0]))
  (material :color "orange" (sphere :radius .1 :center [-.5 b 0])))`,
  }),
  P({
    id: 'surfer', category: 'wave', level: 5, title: '파도 탄 서퍼',
    text: `공 아홉 개(x = -2 ... 2, 0.5 간격, 반지름 0.15)가 높이 \`0.3 × sin(x - t)\`인 파도를 이루고, x = 0에 노란 보드(반 크기 [0.35 0.04 0.15])가 파도 위에 탑니다. 보드의 높이는 그 자리(x = 0)의 파도 높이 + 0.2이고, z축으로 \`0.3 × cos(t)\` 라디안 기웁니다(파도 경사를 흉내 낸 값). 기울인 다음 옮기세요.`,
    times: WAVE_TIMES,
    start: `(define (w x) (* .3 (sin (- x time))))
(scene
  (camera :position [0 .8 4.5])
  (material :color "white" (sphere :radius .15 :center [0 (w 0) 0]))
  (material :color "dark-blue" (plane :offset .7)))`,
    answer: `(define (w x) (* .3 (sin (- x time))))
(define (b x) (sphere :radius .15 :center [x (w x) 0]))
(scene
  (camera :position [0 .8 4.5])
  (material :color "white" (union (b -2) (b -1.5) (b -1) (b -.5) (b 0) (b .5) (b 1) (b 1.5) (b 2)))
  (material :color "yellow" (translate :offset [0 (+ (w 0) .2) 0]
    (rotate :axis [0 0 1] :angle (* .3 (cos time)) (box :size [.35 .04 .15]))))
  (material :color "dark-blue" (plane :offset .7)))`,
  }),
];

export const findProblem = (id: string) => PROBLEMS.find((p) => p.id === id);
