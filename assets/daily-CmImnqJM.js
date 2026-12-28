import"./modulepreload-polyfill-P2Xu9kJm.js";import{i as e,j as t,k as n,m as r,p as i}from"./cpuRender-BbAyM9-l.js";import{u as a}from"./photoSearch-BntR0T7t.js";import{n as o,t as s}from"./preview-DkTa6MKH.js";import{t as c}from"./compact-Cv7IeCJ2.js";import{n as l,t as u}from"./charCount-D2xLtaAF.js";import{n as d,t as f}from"./judge-BNPBOPlg.js";import{a as p,c as m,i as h,l as g,n as _,r as ee,s as v,t as te}from"./play-BbKh3cDO.js";var ne={scene:`셰이더 장면`,wave:`파도`,game:`게임 규칙`,edit:`공간 편집`},y=[0,.6,1.3,2.1,3.4],b=e=>({kind:`picture`,...e}),x=e=>({kind:`game`,...e}),S=e=>`(material :color "${e}" (plane :normal [0 0 1] :offset 3))`,re=[b({id:`sit-ball`,category:`scene`,level:1,title:`공을 바닥에 앉히기`,text:`공의 반지름을 0.5로 줄이고, 바닥(y = -1)에 딱 붙게 내려 놓으세요.`,start:`(scene
  (camera :position [0 1 4])
  (material :color "orange" (sphere :radius 1))
  (material :color "dark-blue" (plane :offset 1)))`,answer:`(scene
  (camera :position [0 1 4])
  (material :color "orange" (sphere :radius .5 :center [0 -.5 0]))
  (material :color "dark-blue" (plane :offset 1)))`}),b({id:`snowman`,category:`scene`,level:1,title:`눈사람`,text:`몸통 위에 머리를 올려 눈사람을 만드세요. 머리는 반지름 0.4인 흰 공이고 몸통 위에 닿아 있습니다. 머리 앞쪽 가운데에 반지름 0.08인 주황색 코가 붙어 있어요.

오른쪽 위 그림이 목표입니다.`,start:`(scene
  (camera :position [0 .8 5])
  (material :color "white" (sphere :radius .7 :center [0 -.3 0]))
  (material :color "dark-green" (plane :offset 1)))`,answer:`(scene
  (camera :position [0 .8 5])
  (material :color "white" (union
    (sphere :radius .7 :center [0 -.3 0])
    (sphere :radius .4 :center [0 .8 0])))
  (material :color "orange" (sphere :radius .08 :center [0 .8 .4]))
  (material :color "dark-green" (plane :offset 1)))`}),b({id:`holed-box`,category:`scene`,level:1,title:`구멍 뚫린 상자`,text:"상자에서 공을 빼서(`subtract`) 모서리만 남은 상자를 만드세요. 공은 상자와 중심이 같고 반지름은 상자 반 너비의 1.3배쯤입니다.",start:`(scene
  (camera :position [2 1.6 2.4])
  (material :color "blue" (box :size [.6 .6 .6]))
  (material :color "light-gray" (plane :offset .6)))`,answer:`(scene
  (camera :position [2 1.6 2.4])
  (material :color "blue" (subtract (box :size [.6 .6 .6]) (sphere :radius .78)))
  (material :color "light-gray" (plane :offset .6)))`}),b({id:`traffic-light`,category:`scene`,level:2,title:`신호등`,text:`짙은 회색 기둥 앞에 빨강, 노랑, 초록 불을 위에서 아래로 세 개 다세요. 불은 반지름 0.2, 간격 0.5, 가운데 불이 원점에 있고 기둥 앞면(z = 0.2)에 반쯤 묻혀 있습니다.`,start:`(scene
  (camera :position [0 0 4])
  (material :color "dark-gray" (box :size [.35 .8 .2]))
  (material :color "dark-blue" (plane :offset 1.2)))`,answer:`(scene
  (camera :position [0 0 4])
  (material :color "dark-gray" (box :size [.35 .8 .2]))
  (material :color "red" (sphere :radius .2 :center [0 .5 .2]))
  (material :color "yellow" (sphere :radius .2 :center [0 0 .2]))
  (material :color "green" (sphere :radius .2 :center [0 -.5 .2]))
  (material :color "dark-blue" (plane :offset 1.2)))`}),b({id:`fence`,category:`scene`,level:2,title:`울타리`,text:"기둥 하나를 `repeat`로 7개로 늘려 울타리를 만드세요. 기둥 간격은 0.5이고, 가운데 기둥이 x = 0에 오게 합니다.",start:`(scene
  (camera :position [0 1 4.5])
  (material :color "brown" (box :size [.08 .5 .08]))
  (material :color "dark-green" (plane :offset .5)))`,answer:`(scene
  (camera :position [0 1 4.5])
  (material :color "brown" (translate :offset [-1.5 0 0]
    (repeat :count 7 :spacing .5 (box :size [.08 .5 .08]))))
  (material :color "dark-green" (plane :offset .5)))`}),b({id:`table`,category:`scene`,level:2,title:`탁자`,text:"상판 아래에 다리 네 개를 다세요. 다리는 굵기(반 너비) 0.06, 상판 모서리에서 안쪽으로 0.1 들어온 곳에 있고 바닥까지 닿습니다. `mirror`를 두 번 쓰면 다리 하나만 적어도 됩니다.",start:`(scene
  (camera :position [2 2 3])
  (material :color "brown" (translate :offset [0 .45 0] (box :size [1 .05 .6])))
  (material :color "peach" (plane :offset .5)))`,answer:`(scene
  (camera :position [2 2 3])
  (material :color "brown" (union
    (translate :offset [0 .45 0] (box :size [1 .05 .6]))
    (mirror (mirror :axis [0 0 1] (translate :offset [.9 -.05 .5] (box :size [.06 .45 .06]))))))
  (material :color "peach" (plane :offset .5)))`}),b({id:`grid`,category:`scene`,level:2,title:`4 × 4 격자`,text:`파란 상자를 4 × 4 격자로 까세요. 간격은 0.6이고 격자 가운데가 원점 위에 옵니다.`,start:`(scene
  (camera :position [2 2.5 3])
  (material :color "blue" (box :size [.2 .2 .2]))
  (material :color "light-gray" (plane :offset .2)))`,answer:`(scene
  (camera :position [2 2.5 3])
  (material :color "blue" (translate :offset [-.9 0 -.9]
    (repeat :count 4 :spacing .6 (repeat :count 4 :axis [0 0 1] :spacing .6 (box :size [.2 .2 .2])))))
  (material :color "light-gray" (plane :offset .2)))`}),x({id:`walk-right`,category:`game`,level:1,title:`오른쪽으로 걷기`,text:"빈 `(step)`을 채우세요. 공은 매 프레임 x가 0.03씩 늘고, x가 0.9를 넘으면 다음 프레임에 -0.9로 돌아갑니다.\n\n`(step x 새값)`처럼 이름과 다음 값을 짝지어 씁니다. `(if 조건 a b)`, `(> a b)`를 쓸 수 있어요.",buttons:[],start:`(state x -.9)
(step)
(union
  ${S(`dark-blue`)}
  (material :color "yellow" (sphere :radius .1 :center [x 0 0])))`,answer:`(state x -.9)
(step x (if (> x .9) -.9 (+ x .03)))
(union
  ${S(`dark-blue`)}
  (material :color "yellow" (sphere :radius .1 :center [x 0 0])))`}),x({id:`move-box`,category:`game`,level:1,title:`버튼으로 움직이기`,text:"오른쪽 버튼(R)을 누르는 동안 상자가 프레임마다 0.05씩 오른쪽으로, 왼쪽(L)이면 왼쪽으로 움직입니다. 상자는 -0.8에서 0.8 밖으로 나가지 않아요.\n\n버튼은 누르면 1, 아니면 0입니다. `min`, `max`로 가두세요.",buttons:[`L`,`R`],start:`(state p 0)
(step)
(union
  ${S(`dark-purple`)}
  (material :color "green" (translate :offset [p -.7 0] (box :size [.15 .06 .06]))))`,answer:`(state p 0)
(step p (max -.8 (min .8 (+ p (* .05 (- R L))))))
(union
  ${S(`dark-purple`)}
  (material :color "green" (translate :offset [p -.7 0] (box :size [.15 .06 .06]))))`}),b({id:`flower`,category:`scene`,level:2,title:`꽃잎 여섯 장`,text:"노란 꽃심 둘레에 분홍 꽃잎 여섯 장을 `radial-repeat`로 돌려 붙이세요. 꽃잎은 반지름 0.3인 공이고 중심에서 0.55 떨어져 있습니다. 꽃은 z축을 보고 서 있어요.",start:`(scene
  (camera :position [0 0 3])
  (material :color "yellow" (sphere :radius .3))
  (material :color "dark-green" (plane :normal [0 0 1] :offset 1)))`,answer:`(scene
  (camera :position [0 0 3])
  (material :color "yellow" (sphere :radius .3))
  (material :color "pink" (radial-repeat :count 6 :axis [0 0 1] (sphere :radius .3 :center [0 .55 -.1])))
  (material :color "dark-green" (plane :normal [0 0 1] :offset 1)))`}),x({id:`bounce-x`,category:`game`,level:2,title:`벽에 튕기기`,text:"공이 좌우 벽 사이를 왔다 갔다 합니다. 속도 `u`로 움직이다가, 다음 위치의 절댓값이 0.85를 넘으면 속도의 부호를 뒤집습니다. 두 값은 동시에 바뀌니 `x`는 지금의 `u`로 움직입니다.",buttons:[],start:`(state x 0 u .04)
(step)
(union
  ${S(`dark-green`)}
  (material :color "pink" (sphere :radius .12 :center [x 0 0])))`,answer:`(state x 0 u .04)
(step x (+ x u) u (if (> (abs (+ x u)) .85) (- u) u))
(union
  ${S(`dark-green`)}
  (material :color "pink" (sphere :radius .12 :center [x 0 0])))`}),b({id:`pillars`,category:`scene`,level:3,title:`함수로 기둥 세 개`,text:`바닥(y = -1)에 선 기둥 세 개를 함수 하나로 만드세요. 높이 0.6 빨강(x = -1.2), 높이 1.2 노랑(x = 0), 높이 1.8 파랑(x = 1.2)이고, 굵기(반 너비)는 0.25입니다.

\`(define (pillar x h color) ...)\`처럼 씁니다.`,start:`(scene
  (camera :position [0 1 5])
  (material :color "light-gray" (plane :offset 1)))`,answer:`(define (pillar x h c)
  (material :color c (translate :offset [x (- (/ h 2) 1) 0] (box :size [.25 (/ h 2) .25]))))
(scene
  (camera :position [0 1 5])
  (pillar -1.2 .6 "red")
  (pillar 0 1.2 "yellow")
  (pillar 1.2 1.8 "blue")
  (material :color "light-gray" (plane :offset 1)))`}),x({id:`gravity`,category:`game`,level:2,title:`중력과 바닥`,text:"공이 떨어지다가 바닥에서 튕깁니다. 매 프레임 속도 `v`에서 0.004를 빼고 `y`는 지금의 `v`만큼 움직입니다. 다음 위치(`y + v`)가 -0.8보다 낮아지면 그 프레임에서 `v`를 뒤집습니다(중력은 빼지 않고 `(- v)`만).",buttons:[],start:`(state y .8 v 0)
(step)
(union
  ${S(`dark-blue`)}
  (material :color "orange" (sphere :radius .1 :center [0 y 0]))
  (material :color "brown" (translate :offset [0 -.95 0] (box :size [1 .05 .05]))))`,answer:`(state y .8 v 0)
(step y (+ y v) v (if (< (+ y v) -.8) (- v) (- v .004)))
(union
  ${S(`dark-blue`)}
  (material :color "orange" (sphere :radius .1 :center [0 y 0]))
  (material :color "brown" (translate :offset [0 -.95 0] (box :size [1 .05 .05]))))`}),b({id:`bob`,category:`wave`,level:2,title:`물에 뜬 공`,text:"공이 물 위에서 위아래로 출렁입니다. 높이는 `0.25 × sin(2t)`이고 (`t`는 `time`), 반지름은 0.3입니다. 시간에 따라 움직이는 장면이라 여러 시각에서 채점해요.",times:y,start:`(scene
  (camera :position [0 .6 3])
  (material :color "red" (sphere :radius .3))
  (material :color "blue" (plane :offset .2)))`,answer:`(scene
  (camera :position [0 .6 3])
  (material :color "red" (sphere :radius .3 :center [0 (* .25 (sin (* 2 time))) 0]))
  (material :color "blue" (plane :offset .2)))`}),b({id:`sine-row`,category:`wave`,level:3,title:`공 일곱 개 사인파`,text:"공 일곱 개(x = -1.5, -1, ..., 1.5)가 줄지어 파도를 탑니다. x에 있는 공의 높이는 `0.3 × sin(2x - 2t)`, 반지름은 0.18입니다. 함수 하나를 일곱 번 부르면 됩니다.",times:y,start:`(define (ball x)
  (sphere :radius .18 :center [x 0 0]))
(scene
  (camera :position [0 .5 4])
  (material :color "white" (union (ball -1.5) (ball 0) (ball 1.5)))
  (material :color "dark-blue" (plane :offset .7)))`,answer:`(define (ball x)
  (sphere :radius .18 :center [x (* .3 (sin (- (* 2 x) (* 2 time)))) 0]))
(scene
  (camera :position [0 .5 4])
  (material :color "white" (union (ball -1.5) (ball -1) (ball -.5) (ball 0) (ball .5) (ball 1) (ball 1.5)))
  (material :color "dark-blue" (plane :offset .7)))`}),b({id:`board-rock`,category:`wave`,level:3,title:`흔들리는 서프보드`,text:"서프보드가 파도에 흔들립니다. 보드는 z축을 중심으로 `0.3 × sin(1.5t)` 라디안 기울고, 동시에 높이가 `0.15 × cos(1.5t)`만큼 오르내립니다. 기울인 다음에 옮기세요(회전이 안쪽).",times:y,start:`(scene
  (camera :position [0 .8 3.5])
  (material :color "yellow" (box :size [1 .05 .25]))
  (material :color "blue" (plane :offset .3)))`,answer:`(scene
  (camera :position [0 .8 3.5])
  (material :color "yellow"
    (translate :offset [0 (* .15 (cos (* 1.5 time))) 0]
      (rotate :axis [0 0 1] :angle (* .3 (sin (* 1.5 time))) (box :size [1 .05 .25]))))
  (material :color "blue" (plane :offset .3)))`}),x({id:`jump`,category:`game`,level:3,title:`땅에서만 점프`,text:"A 버튼을 누르면 점프합니다. 땅(y = -0.7)에 있을 때만 `v`가 0.07이 되고, 공중에서는 매 프레임 0.005씩 줄어듭니다. `y`는 지금의 `v`로 움직이고 땅 아래로 내려가지 않으며, 땅에 닿아 있으면 `v`는 0입니다.\n\n정리하면: 땅에 있고 A를 누르면 v = 0.07, 땅에 있고 안 누르면 v = 0, 공중이면 v - 0.005. y는 max(-0.7, y + v).",buttons:[`A`],start:`(state y -.7 v 0)
(step)
(union
  ${S(`blue`)}
  (material :color "green" (translate :offset [0 -.85 0] (box :size [1.2 .08 .1])))
  (material :color "red" (translate :offset [0 y 0] (box :size [.08 .08 .08]))))`,answer:`(state y -.7 v 0)
(step
  y (max -.7 (+ y v))
  v (if (<= y -.7) (* A .07) (- v .005)))
(union
  ${S(`blue`)}
  (material :color "green" (translate :offset [0 -.85 0] (box :size [1.2 .08 .1])))
  (material :color "red" (translate :offset [0 y 0] (box :size [.08 .08 .08]))))`}),b({id:`incoming`,category:`wave`,level:3,title:`밀려오는 파도`,text:"파도 마루(긴 흰 상자)가 먼 곳(z = -3)에서 카메라 쪽으로 초당 1씩 다가오다가 z = 1에 닿으면 다시 z = -3에서 시작합니다. `mod`로 시간을 되감으세요.",times:[0,.7,1.6,2.5,3.6],start:`(scene
  (camera :position [0 1.2 3])
  (material :color "white" (translate :offset [0 -.4 -3] (box :size [2 .1 .1])))
  (material :color "blue" (plane :offset .5)))`,answer:`(scene
  (camera :position [0 1.2 3])
  (material :color "white" (translate :offset [0 -.4 (- (mod time 4) 3)] (box :size [2 .1 .1])))
  (material :color "blue" (plane :offset .5)))`}),x({id:`counter`,category:`game`,level:3,title:`튕긴 횟수 막대`,text:"공은 '벽에 튕기기'처럼 움직입니다(속도 0.05, 벽 0.85). 새 상태 `s`는 공이 벽에서 튕길 때마다 1씩 늘고, 위쪽 막대의 길이가 `s`를 따라 길어집니다. 막대 그림은 이미 있어요. 세 이름 모두 채우세요.",buttons:[],start:`(state x 0 u .05 s 0)
(step)
(union
  ${S(`dark-blue`)}
  (material :color "white" (sphere :radius .1 :center [x 0 0]))
  (material :color "yellow" (translate :offset [-.9 .9 0] (box :size [(+ .01 (* .04 s)) .03 .03]))))`,answer:`(state x 0 u .05 s 0)
(step
  x (+ x u)
  u (if (> (abs (+ x u)) .85) (- u) u)
  s (+ s (> (abs (+ x u)) .85)))
(union
  ${S(`dark-blue`)}
  (material :color "white" (sphere :radius .1 :center [x 0 0]))
  (material :color "yellow" (translate :offset [-.9 .9 0] (box :size [(+ .01 (* .04 s)) .03 .03]))))`}),b({id:`windmill-still`,category:`scene`,level:3,title:`풍차 날개`,text:"주황 날개 네 장을 `radial-repeat`로 돌려 붙이세요. 날개는 반 크기 [0.12 0.5 0.03]인 상자이고 날개 가운데가 축에서 0.6 떨어져 있습니다. 축은 카메라를 보는 z축이고, 가운데에 반지름 0.15인 회색 공이 있어요. 첫 날개는 바로 위를 가리킵니다.",start:`(scene
  (camera :position [0 0 3.5])
  (material :color "dark-gray" (sphere :radius .15))
  (material :color "lavender" (plane :normal [0 0 1] :offset 1)))`,answer:`(scene
  (camera :position [0 0 3.5])
  (material :color "dark-gray" (sphere :radius .15))
  (material :color "orange" (radial-repeat :count 4 :axis [0 0 1] (translate :offset [0 .6 0] (box :size [.12 .5 .03]))))
  (material :color "lavender" (plane :normal [0 0 1] :offset 1)))`}),x({id:`catch`,category:`game`,level:4,title:`패들로 받기`,text:"공은 위아래로 튕깁니다(`y`, `v`, 위 벽 0.9). 아래 줄(-0.75)에서는 패들이 밑에 있을 때만, 즉 `|x - p| < 0.25`일 때만 튕기고, 못 받으면 계속 떨어지다가 y < -1.2가 되면 0.6에서 다시 시작합니다. 패들 `p`는 버튼으로 0.06씩 움직이고 ±0.8 안에 있습니다. 공의 x는 0.3에 고정이에요.\n\n튕기는 조건: 다음 위치가 0.9를 넘거나, 지금은 -0.75 위인데 다음 위치가 -0.75 아래이고 패들이 밑에 있을 때.",buttons:[`L`,`R`],start:`(state p 0 y .6 v -.03)
(step)
(union
  ${S(`dark-blue`)}
  (material :color "orange" (translate :offset [p -.83 0] (box :size [.25 .04 .1])))
  (material :color "white" (sphere :radius .07 :center [.3 y 0])))`,answer:`(state p 0 y .6 v -.03)
(step
  p (max -.8 (min .8 (+ p (* .06 (- R L)))))
  y (if (< y -1.2) .6 (+ y v))
  v (if (or (> (+ y v) .9) (and (< (+ y v) -.75) (> y -.75) (< (abs (- .3 p)) .25))) (- v) v))
(union
  ${S(`dark-blue`)}
  (material :color "orange" (translate :offset [p -.83 0] (box :size [.25 .04 .1])))
  (material :color "white" (sphere :radius .07 :center [.3 y 0])))`}),b({id:`spray`,category:`wave`,level:4,title:`물보라 덩어리`,text:"공 세 개가 `smooth-union`(:k 0.3)으로 녹아 붙은 물보라입니다. 가운데 공(반지름 0.4)은 원점에 있고, 양옆 공(반지름 0.25)은 x = ±(0.6 + 0.25 × sin(2t))에서 들락날락합니다.",times:y,start:`(scene
  (camera :position [0 .5 3])
  (material :color "white" (union
    (sphere :radius .4)
    (sphere :radius .25 :center [.6 0 0])
    (sphere :radius .25 :center [-.6 0 0])))
  (material :color "dark-blue" (plane :offset .6)))`,answer:`(define d (+ .6 (* .25 (sin (* 2 time)))))
(scene
  (camera :position [0 .5 3])
  (material :color "white" (smooth-union :k .3
    (sphere :radius .4)
    (sphere :radius .25 :center [d 0 0])
    (sphere :radius .25 :center [(- d) 0 0])))
  (material :color "dark-blue" (plane :offset .6)))`}),x({id:`respawn`,category:`game`,level:4,title:`떨어지는 블록`,text:"빨간 블록이 위(y = 1.1)에서 떨어집니다. 매 프레임 `v`만큼 내려가고, y가 -1.1보다 낮아지면 다음 프레임에 위로 돌아가면서 x는 `(- (mod (* f .618) 1.6) .8)`로 새로 정해지고, 속도는 0.003 빨라집니다(최대 0.06). 무작위 대신 프레임 번호 `f`를 씁니다.",buttons:[],start:`(state x .3 y 1.1 v .03)
(step)
(union
  ${S(`dark-purple`)}
  (material :color "red" (translate :offset [x y 0] (box :size [.1 .1 .1]))))`,answer:`(state x .3 y 1.1 v .03)
(step
  y (if (< y -1.1) 1.1 (- y v))
  x (if (< y -1.1) (- (mod (* f .618) 1.6) .8) x)
  v (if (< y -1.1) (min .06 (+ v .003)) v))
(union
  ${S(`dark-purple`)}
  (material :color "red" (translate :offset [x y 0] (box :size [.1 .1 .1]))))`}),b({id:`robot-still`,category:`scene`,level:3,title:`작은 로봇`,text:"몸통 위에 머리를, 아래에 다리 두 개를 붙이세요. 머리는 파랑, 반 크기 [0.3 0.25 0.25], 몸통 바로 위에 닿아 있습니다. 다리는 짙은 회색, 반 크기 [0.12 0.3 0.12], x = ±0.22에서 몸통 바로 아래부터 바닥까지 닿아요. 다리는 `mirror`로 하나만 쓰세요.",start:`(scene
  (camera :position [1.2 .8 3.5])
  (material :color "light-gray" (translate :offset [0 .2 0] (box :size [.45 .45 .25])))
  (material :color "dark-green" (plane :offset .85)))`,answer:`(scene
  (camera :position [1.2 .8 3.5])
  (material :color "light-gray" (translate :offset [0 .2 0] (box :size [.45 .45 .25])))
  (material :color "blue" (translate :offset [0 .9 0] (box :size [.3 .25 .25])))
  (material :color "dark-gray" (mirror (translate :offset [.22 -.55 0] (box :size [.12 .3 .12]))))
  (material :color "dark-green" (plane :offset .85)))`}),b({id:`two-waves`,category:`wave`,level:4,title:`두 파도의 겹침`,text:"공 아홉 개(x = -2, -1.5, ..., 2)가 두 파도를 더한 높이에 있습니다: `0.25 × sin(1.5x - 2t) + 0.12 × sin(3x + 1.3t)`. 반지름은 0.16이에요. 하나는 오른쪽으로, 하나는 왼쪽으로 갑니다.",times:y,start:`(scene
  (camera :position [0 .6 4.5])
  (material :color "dark-blue" (plane :offset .7)))`,answer:`(define (b x)
  (sphere :radius .16 :center [x (+ (* .25 (sin (- (* 1.5 x) (* 2 time)))) (* .12 (sin (+ (* 3 x) (* 1.3 time))))) 0]))
(scene
  (camera :position [0 .6 4.5])
  (material :color "white" (union (b -2) (b -1.5) (b -1) (b -.5) (b 0) (b .5) (b 1) (b 1.5) (b 2)))
  (material :color "dark-blue" (plane :offset .7)))`}),x({id:`flap`,category:`game`,level:4,title:`누를 때 한 번만 날갯짓`,text:"A를 누르는 순간(이전 프레임엔 안 누르고 이번에 누름) 새의 속도 `v`가 0.05가 됩니다. 계속 누르고 있어도 다시 날지 않아요. 그 밖에는 매 프레임 0.004씩 줄고 -0.06보다 작아지지 않습니다. 높이 `y`는 지금의 `v`로 움직이고 ±1 안에 있습니다. `a`에 이번 프레임의 A를 기억해 두세요.",buttons:[`A`],start:`(state y 0 v 0 a 0)
(step)
(union
  ${S(`blue`)}
  (material :color "yellow" (sphere :radius .08 :center [-.5 y 0])))`,answer:`(state y 0 v 0 a 0)
(step
  v (if (and A (not a)) .05 (max -.06 (- v .004)))
  a A
  y (max -1 (min 1 (+ y v))))
(union
  ${S(`blue`)}
  (material :color "yellow" (sphere :radius .08 :center [-.5 y 0])))`}),b({id:`stairs`,category:`scene`,level:4,title:`계단`,text:"상자 하나로 다섯 칸짜리 계단을 만드세요. 칸마다 오른쪽으로 0.4, 위로 0.25씩 올라갑니다. `repeat`의 `:axis`는 기울어져도 되고, `:spacing`은 그 방향의 거리예요(√(0.4² + 0.25²) ≈ 0.4717). 첫 칸은 지금 상자 자리입니다.",start:`(scene
  (camera :position [1 1.5 4])
  (material :color "peach" (translate :offset [-.8 -.875 0] (box :size [.2 .125 .5])))
  (material :color "dark-gray" (plane :offset 1)))`,answer:`(scene
  (camera :position [1 1.5 4])
  (material :color "peach" (translate :offset [-.8 -.875 0]
    (repeat :count 5 :axis [.4 .25 0] :spacing .4717 (box :size [.2 .125 .5]))))
  (material :color "dark-gray" (plane :offset 1)))`}),x({id:`two-balls`,category:`game`,level:4,title:`반대로 도는 두 공`,text:"분홍 공은 x로, 주황 공은 y로 튕깁니다. 분홍: 위치 `a`, 속도 `u`, 벽 ±0.8. 주황: 위치 `b`, 속도 `w`, 벽 ±0.6. 오른쪽 버튼(R)을 누르는 동안에는 두 공 모두 제자리에 멈춥니다(속도는 그대로).",buttons:[`R`],start:`(state a 0 u .035 b 0 w .025)
(step)
(union
  ${S(`dark-green`)}
  (material :color "pink" (sphere :radius .1 :center [a .5 0]))
  (material :color "orange" (sphere :radius .1 :center [-.5 b 0])))`,answer:`(state a 0 u .035 b 0 w .025)
(step
  a (if R a (+ a u))
  u (if (and (not R) (> (abs (+ a u)) .8)) (- u) u)
  b (if R b (+ b w))
  w (if (and (not R) (> (abs (+ b w)) .6)) (- w) w))
(union
  ${S(`dark-green`)}
  (material :color "pink" (sphere :radius .1 :center [a .5 0]))
  (material :color "orange" (sphere :radius .1 :center [-.5 b 0])))`}),b({id:`surfer`,category:`wave`,level:5,title:`파도 탄 서퍼`,text:"공 아홉 개(x = -2 ... 2, 0.5 간격, 반지름 0.15)가 높이 `0.3 × sin(x - t)`인 파도를 이루고, x = 0에 노란 보드(반 크기 [0.35 0.04 0.15])가 파도 위에 탑니다. 보드의 높이는 그 자리(x = 0)의 파도 높이 + 0.2이고, z축으로 `0.3 × cos(t)` 라디안 기웁니다(파도 경사를 흉내 낸 값). 기울인 다음 옮기세요.",times:y,start:`(define (w x) (* .3 (sin (- x time))))
(scene
  (camera :position [0 .8 4.5])
  (material :color "white" (sphere :radius .15 :center [0 (w 0) 0]))
  (material :color "dark-blue" (plane :offset .7)))`,answer:`(define (w x) (* .3 (sin (- x time))))
(define (b x) (sphere :radius .15 :center [x (w x) 0]))
(scene
  (camera :position [0 .8 4.5])
  (material :color "white" (union (b -2) (b -1.5) (b -1) (b -.5) (b 0) (b .5) (b 1) (b 1.5) (b 2)))
  (material :color "yellow" (translate :offset [0 (+ (w 0) .2) 0]
    (rotate :axis [0 0 1] :angle (* .3 (cos time)) (box :size [.35 .04 .15]))))
  (material :color "dark-blue" (plane :offset .7)))`})],ie=e=>JSON.parse(JSON.stringify(e));function C(e){let t=1/0,n=-1/0;for(let r of e.parts){let e=typeof r.size==`number`?r.size:r.size[1];t=Math.min(t,r.center[1]-e),n=Math.max(n,r.center[1]+e)}return[t,n]}function ae(e,t){for(let n of e.parts)n.center=n.center.map((e,n)=>e+t[n])}({id:`table-room`,camera:{position:[0,1.3,4.25],fov:50},floor:{y:-1,color:`dark-green`},frameHalf:2,objects:[{id:`table`,color:`brown`,parts:[{shape:`box`,center:[0,0,0],size:[1.2,.08,.7]},...[[-1.05,-.6],[1.05,-.6],[-1.05,.6],[1.05,.6]].map(([e,t])=>({shape:`box`,center:[e,-.54,t],size:[.06,.46,.06]}))],restsOn:`floor`},{id:`ball`,color:`red`,parts:[{shape:`sphere`,center:[-1.1,-.7,.9],size:.3}],restsOn:`floor`},{id:`cube`,color:`blue`,parts:[{shape:`box`,center:[1.6,-.75,.6],size:[.25,.25,.25]}],restsOn:`floor`}]}).id,{id:`crate-yard`,camera:{position:[4,3,8],fov:45},floor:{y:-3,color:`light-gray`},frameHalf:4,objects:[{id:`crate`,color:`dark-blue`,parts:[{shape:`box`,center:[-2,-1.5,0],size:[1.5,1.5,1.5]}],restsOn:`floor`},{id:`box`,color:`orange`,parts:[{shape:`box`,center:[2.2,-2.4,-.5],size:[.6,.6,.6]}],restsOn:`floor`},{id:`balloon`,color:`pink`,parts:[{shape:`sphere`,center:[1.5,1.8,-1.5],size:.5}]}]}.id;var oe=(e,t)=>{let n=Math.round(e*10**t)/10**t;return Object.is(n,-0)?0:n},w=e=>String(oe(e,3)),se=e=>`[${e.map(w).join(` `)}]`,ce=(e,t)=>{let n=String(oe(e/t,3));return`~${n.includes(`.`)?n:`${n}.0`}`},le=(e,t)=>`[${e.map(e=>ce(e,t)).join(` `)}]`;function ue(e,t){let{center:n}=e;if(e.shape===`sphere`)return`(sphere :radius ${t.len(e.size)} :center ${t.place(n)})`;let r=`(box :size ${t.size(e.size)})`;return e.yaw?`(translate :offset ${t.place(n)} (rotate :axis [0 1 0] :angle ${w(e.yaw)} ${r}))`:`(translate :offset ${t.place(n)} ${r})`}function de(e,t,n,r=!1){let i=e.parts;if(r){let[t]=C(e);i=e.parts.map(e=>({...e,center:[e.center[0],e.center[1]-t,e.center[2]]}))}let a=i.length===1?ue(i[0],t):`(union\n${i.map(e=>`${n}    ${ue(e,t)}`).join(`
`)})`;return`(material :color "${e.color}" ${a})`}var fe=(e,t)=>`(material :color "${e.floor.color}" (plane :offset ${t.len(-e.floor.y)}))`;function pe(e,t){return`${[`(scene`,`  (camera :position ${se(e.camera.position)} :fov ${w(e.camera.fov)})`,`  ${fe(e,t)}`,...e.objects.map(e=>`  ${de(e,t,`  `)}`)].join(`
`)})`}var me={len:w,place:se,size:se};function he(e){let t=me,n=t=>e.objects.filter(e=>e.restsOn===t),r=(e,i)=>{let a=de(e,t,i,e.restsOn!==void 0),o=n(e.id);return o.length?`(on ${a}\n${o.map(e=>`${i}    ${r(e,`${i}    `)}`).join(`
`)})`:a},i=e.objects.filter(e=>e.restsOn===void 0).map(e=>`  ${r(e,`  `)}`),a=n(`floor`),o=a.length?`  (on ${fe(e,t)}\n${a.map(e=>`    ${r(e,`    `)}`).join(`
`)})`:`  ${fe(e,t)}`;return[`(scene`,`  (camera :position ${se(e.camera.position)} :fov ${w(e.camera.fov)})`,o,...i].join(`
`)+`)`}function T(e,t){switch(t){case`decimal`:return pe(e,me);case`frame-decimal`:{let t=e.frameHalf;return`(frame :size ${w(t)}\n${pe(e,{len:e=>ce(e,t),place:e=>le(e,t),size:e=>le(e,t)})})`}case`tree`:return c(i(pe(e,me)),{size:128}).source;case`relational`:return he(e)}}function ge(e,t=[]){return{objects:Object.fromEntries(e.objects.map(e=>[e.id,e.color])),floor:e.floor.color,scale:e.frameHalf,clauses:t}}var _e=[`on`,`nudge`,`fill`,`match`,`unhide`],ve=[`turn`,`face`,`stack`,`swap`,`hide`,`restage`],ye=[`match`,`restage`];[..._e,...ve];var be=n.filter(e=>e!==`black`),E=(e,t)=>t[Math.floor(e()*t.length)],D=(e,t,n)=>t+e()*(n-t),O=e=>Math.round(e*1e3)/1e3,k=e=>e.map(O),A=e=>`${e.color.replace(`-`,` `)} ${e.parts[0].shape===`sphere`?`ball`:`box`}`,j=e=>{let t=e.parts[0].size;return typeof t==`number`?[t,t]:[t[0],t[2]]},M=e=>e.parts[0].center,N=e=>Math.hypot(...j(e)),P=e=>e.parts[0].yaw??0,F=e=>e.parts[0].shape===`box`;function xe(e,t,n=.8){let[r,i]=j(t);if(e.parts[0].shape===`sphere`||Math.abs(P(e)-P(t))<1e-9){let[t,a]=j(e);return t<n*r&&a<n*i}return N(e)<n*Math.min(r,i)}var Se=180/Math.PI;function I(e,t,n,r,i=[]){let a=e.frameHalf;return Math.abs(n)>.95*a||Math.abs(r)>.95*a?!1:e.objects.every(e=>e===t||i.includes(e)||e.restsOn!==`floor`||Math.hypot(M(e)[0]-n,M(e)[2]-r)>N(e)+N(t)+.08*a)}function L(e,t,n,r){let[i]=C(t);ae(t,[n-M(t)[0],e.floor.y-i,r-M(t)[2]]),t.parts[0].center=k(t.parts[0].center),t.restsOn=`floor`}var R=(e,t,n=.08)=>{let[r,i]=d(e.camera,t);return r>n&&r<1-n&&i>n&&i<1-n};function Ce(e,t,n=!1){for(;;){let r=E(e,[1,2,3,4]),i=D(e,-1,1),a=r*D(e,2.2,2.8),o=r*D(e,.4,1.2),s=E(e,[`dark-green`,`light-gray`,`dark-gray`,`lavender`,`peach`]),c={id:t,camera:{position:k([Math.sin(i)*a,o,Math.cos(i)*a]),fov:Math.round(D(e,40,55))},floor:{y:O(-.6*r),color:s},frameHalf:r,objects:[]},l=be.filter(e=>e!==s).sort(()=>e()-.5),u=(n?4:3)+Math.floor(e()*3);for(let t=0;t<u;t++){let n=t===0||e()<.5,i=l[t],a={id:`${i}-${n?`box`:`ball`}`,color:i,parts:[n?{shape:`box`,center:[0,0,0],size:k([D(e,.15,.35),D(e,.1,.3),D(e,.15,.35)].map(e=>e*r))}:{shape:`sphere`,center:[0,0,0],size:O(D(e,.1,.22)*r)}],restsOn:`floor`},o=!1;for(let t=0;t<40&&!o;t++){let t=D(e,-.8,.8)*r,n=D(e,-.8,.8)*r;I(c,a,t,n)&&(L(c,a,t,n),c.objects.push(a),o=!0)}}if(n)for(let t of c.objects)F(t)&&e()<.5&&(t.parts[0].yaw=O((e()<.5?-1:1)*D(e,.3,1.2)));if(e()<.5){let t=l[u];c.objects.push({id:`${t}-ball`,color:t,parts:[{shape:`sphere`,center:k([D(e,-.5,.5)*r,D(e,.3,.7)*r,D(e,-.5,.5)*r]),size:O(D(e,.08,.15)*r)}]})}if(c.objects.length>=3&&c.objects.every(e=>R(c,M(e))))return c}}var we=(e,t)=>e.objects.find(e=>e.id===t),z=(e,t,n)=>e.objects.filter(e=>!t.has(e.id)&&n(e)),Te={on:{apply(e,t,n,r){let i=z(n,r,e=>e.parts[0].shape===`box`&&e.restsOn===`floor`);for(let t of i.sort(()=>e()-.5)){let[i,a]=j(t),o=z(n,r,e=>e!==t&&e.restsOn===`floor`&&(P(e)||P(t)?xe(e,t):j(e)[0]<.8*i&&j(e)[1]<.8*a)&&!n.objects.some(t=>t.restsOn===e.id));if(!o.length)continue;let s=E(e,o),[c]=C(s),l=C(t)[1],u=M(t);return ae(s,[u[0]-M(s)[0],l-c,u[2]-M(s)[2]]),s.parts[0].center=k(s.parts[0].center),s.restsOn=t.id,r.add(s.id).add(t.id),{text:`Put the ${A(s)} on top of the ${A(t)}, resting on it (touching, not floating or sunk into it), near the middle of its top.`,clauses:[{kind:`rests-on`,item:s.id,support:t.id},{kind:`over`,item:s.id,support:t.id,within:.75},{kind:`keep`,item:s.id,what:`size`}]}}return null}},nudge:{apply(e,t,n,r){let i=z(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id));for(let t of i.sort(()=>e()-.5)){let i=e()<.5?-1:1,a=n.camera.position,o=[a[2],0,-a[0]],s=Math.hypot(o[0],o[2]),c=M(t),l=d(n.camera,c)[0],u=0;for(let e=.01;e<2;e+=.01){let t=[c[0]+i*e*n.frameHalf*o[0]/s,c[1],c[2]+i*e*n.frameHalf*o[2]/s];if(Math.abs(d(n.camera,t)[0]-l)>=.08){u=e;break}}if(!u)continue;let f=c[0]+i*u*n.frameHalf*o[0]/s,p=c[2]+i*u*n.frameHalf*o[2]/s;if(I(n,t,f,p)){if(L(n,t,f,p),!R(n,M(t))){L(n,t,c[0],c[2]);continue}return r.add(t.id),{text:`Move the ${A(t)} a little to the ${i<0?`left`:`right`} in the picture, keeping it on the floor.`,clauses:[{kind:`screen-move`,item:t.id,dx:i<0?[-.15,-.02]:[.02,.15]},{kind:`rests-on`,item:t.id,support:`floor`},{kind:`keep`,item:t.id,what:`size`}]}}}return null}},fill:{apply(e,t,n,i){let a=z(n,i,e=>e.parts[0].shape===`sphere`&&e.restsOn===void 0);if(!a.length)return null;let o=a[0],[s,c]=E(e,[[.2,`a fifth`],[.25,`a quarter`],[1/3,`a third`],[.4,`two fifths`]]),l=Math.hypot(...M(o).map((e,t)=>e-n.camera.position[t]));return o.parts[0].size=O(s*l/(2*r(n.camera.fov))),i.add(o.id),{text:`Change the size of the ${A(o)} so that it fills about ${c} of the picture height, keeping its center where it is.`,clauses:[{kind:`keep`,item:o.id,what:`place`},{kind:`fill`,item:o.id,range:[O(s*.87),O(s*1.14)]}]}}},match:{apply(e,t,n,r){let i=z(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)),a=Math.min(i.length,1+Math.floor(e()*2)),o=[];for(let t of i.sort(()=>e()-.5).slice(0,a))for(let r=0;r<40;r++){let r=D(e,-.8,.8)*n.frameHalf,i=D(e,-.8,.8)*n.frameHalf;if(Math.hypot(r-M(t)[0],i-M(t)[2])>.4*n.frameHalf&&I(n,t,r,i)){let e=ie(t);if(L(n,t,r,i),R(n,M(t))){o.push(t);break}Object.assign(t,e)}}if(!o.length)return null;for(let e of o)r.add(e.id);return{text:`target.png is a picture of how the scene should look. Move objects so that the picture matches target.png. Objects that stand on the floor stay standing on it, sizes, colors and the camera are the same.`,clauses:[{kind:`looks-like`,iou:.8},...o.map(e=>({kind:`rests-on`,item:e.id,support:`floor`}))]}}},unhide:{apply(e,t,n,r){let i=z(n,r,e=>e.parts[0].shape===`box`&&e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id));for(let a of i.sort(()=>e()-.5)){let i=z(n,r,e=>e!==a&&e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)&&C(e)[1]-C(e)[0]<=C(a)[1]-C(a)[0]+1e-9&&N(e)<=.9*Math.min(...j(a))*Math.SQRT2);if(!i.length)continue;let o=E(e,i),s=n.camera.position,c=M(o),l=[s[0]-c[0],s[2]-c[2]],u=Math.hypot(l[0],l[1]),d=N(o)+N(a)+.05*n.frameHalf;for(let e of[t,n])L(e,we(e,a.id),c[0]+l[0]/u*d,c[2]+l[1]/u*d);let f=[s[2],0,-s[0]],p=Math.hypot(f[0],f[2]),m=e()<.5?-1:1,h=2.2*(N(o)+N(a)),g=c[0]+m*h*f[0]/p,_=c[2]+m*h*f[2]/p;if(I(n,o,g,_,[a])&&(L(n,o,g,_),R(n,M(o))))return r.add(o.id).add(a.id),{text:`The ${A(o)} is hidden behind the ${A(a)}. Move the ${A(o)} along the floor so that it can be seen whole in the picture.`,clauses:[{kind:`visible`,item:o.id,min:.9},{kind:`in-view`,item:o.id},{kind:`rests-on`,item:o.id,support:`floor`},{kind:`keep`,item:o.id,what:`size`}]}}return null}},turn:{apply(e,t,n,r){let i=z(n,r,e=>F(e)&&!n.objects.some(t=>t.restsOn===e.id));if(!i.length)return null;let a=E(e,i),[o,s]=j(a),c=E(e,Math.abs(o-s)<=.02*Math.max(o,s)?[30,45,60]:[30,45,60,90,120]),l=e()<.5?-1:1;a.parts[0].yaw=O(P(a)+l*c/Se),r.add(a.id);let u=a.parts[0].size;return{text:`Turn the ${A(a)} ${c} degrees ${l>0?`counter-clockwise`:`clockwise`} as seen from above, about its own center, leaving it where it stands.`,clauses:[{kind:`turn`,item:a.id,by:l*c},{kind:`keep`,item:a.id,what:`place`},{kind:`size`,item:a.id,size:k(u.map(e=>2*e))}]}}},face:{apply(e,t,n,r){let i=z(n,r,e=>F(e)&&!n.objects.some(t=>t.restsOn===e.id)&&Math.max(...j(e))>1.3*Math.min(...j(e)));if(!i.length)return null;let a=E(e,i),[o,s]=j(a),c=n.camera.position,l=[-c[0],-c[2]],u=[-l[1],l[0]],d=o>s?Math.atan2(-u[1],u[0]):Math.atan2(-l[1],l[0]),f=P(a),p=d;for(;p-f>Math.PI/2;)p-=Math.PI;for(;p-f<-Math.PI/2;)p+=Math.PI;a.parts[0].yaw=O(p),r.add(a.id);let m=a.parts[0].size;return{text:`Turn the ${A(a)} about its own center so that its long sides run straight across the picture, level with the bottom edge of the picture. Leave it where it stands.`,clauses:[{kind:`turn`,item:a.id,to:O(d*Se)},{kind:`keep`,item:a.id,what:`place`},{kind:`size`,item:a.id,size:k(m.map(e=>2*e))}]}}},stack:{apply(e,t,n,r){let i=e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id),a=z(n,r,e=>F(e)&&i(e)).sort(()=>e()-.5);for(let t of a)for(let o of a){if(o===t||!xe(o,t,1.05))continue;let a=z(n,r,e=>e!==t&&e!==o&&i(e)&&xe(e,o,1.05));if(!a.length)continue;let s=E(e,a),c=(e,t)=>{let[n]=C(e),r=M(t);ae(e,[r[0]-M(e)[0],C(t)[1]-n,r[2]-M(e)[2]]),e.parts[0].center=k(e.parts[0].center),e.restsOn=t.id};return c(o,t),c(s,o),r.add(s.id).add(o.id).add(t.id),{text:`Stack three objects: put the ${A(o)} on top of the ${A(t)}, and the ${A(s)} on top of the ${A(o)}, each resting on the one below (touching, not floating or sunk into it) near the middle of its top.`,clauses:[{kind:`rests-on`,item:o.id,support:t.id},{kind:`over`,item:o.id,support:t.id,within:.75},{kind:`rests-on`,item:s.id,support:o.id},{kind:`over`,item:s.id,support:o.id,within:.75},{kind:`keep`,item:o.id,what:`size`},{kind:`keep`,item:s.id,what:`size`}]}}return null}},swap:{apply(e,t,n,r){let i=z(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)).sort(()=>e()-.5);for(let e=0;e<i.length;e++)for(let t=e+1;t<i.length;t++){let[a,o]=[i[e],i[t]],s=[...M(a)],c=[...M(o)];if(!(Math.hypot(s[0]-c[0],s[2]-c[2])<.4*n.frameHalf)&&I(n,a,c[0],c[2],[o])&&I(n,o,s[0],s[2],[a]))return L(n,a,c[0],c[2]),L(n,o,s[0],s[2]),r.add(a.id).add(o.id),{text:`Swap the places of the ${A(a)} and the ${A(o)}: each goes where the other one stands now, both standing on the floor.`,clauses:[{kind:`place`,item:a.id,at:k(M(a))},{kind:`place`,item:o.id,at:k(M(o))},{kind:`rests-on`,item:a.id,support:`floor`},{kind:`rests-on`,item:o.id,support:`floor`},{kind:`keep`,item:a.id,what:`size`},{kind:`keep`,item:o.id,what:`size`}]}}return null}},restage:{apply(e,t,n,r){let i=z(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)),a=Math.min(i.length,2+Math.floor(e()*2)),o=[];for(let t of i.sort(()=>e()-.5).slice(0,a))for(let r=0;r<40;r++){let r=D(e,-.8,.8)*n.frameHalf,i=D(e,-.8,.8)*n.frameHalf;if(Math.hypot(r-M(t)[0],i-M(t)[2])>.3*n.frameHalf&&I(n,t,r,i)){let a=ie(t);if(L(n,t,r,i),F(t)&&(t.parts[0].yaw=O(P(t)+(e()<.5?-1:1)*D(e,.5,1.2))),R(n,M(t))){o.push(t);break}Object.assign(t,a)}}if(o.length<2)return null;for(let e of o)r.add(e.id);return{text:`target.png is a picture of how the scene should look. Move and turn objects so that the picture matches target.png. Objects that stand on the floor stay standing on it upright; sizes, colors and the camera are the same.`,clauses:[{kind:`looks-like`,iou:.8},...o.map(e=>({kind:`rests-on`,item:e.id,support:`floor`}))]}}},hide:{apply(e,t,n,r){let i=e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id),a=z(n,r,e=>F(e)&&i(e)).sort(()=>e()-.5);for(let t of a){let a=e=>C(e)[1]-C(e)[0],o=z(n,r,e=>e!==t&&i(e)&&a(e)<=a(t)&&N(e)<=Math.min(...j(t)));if(!o.length)continue;let s=E(e,o),c=n.camera.position,l=M(t),u=[l[0]-c[0],l[2]-c[2]],d=Math.hypot(u[0],u[1]),f=N(s)+N(t)+.02*n.frameHalf,p=l[0]+u[0]/d*f,m=l[2]+u[1]/d*f;if(I(n,s,p,m,[t]))return L(n,s,p,m),r.add(s.id).add(t.id),{text:`Move the ${A(s)} along the floor so that it is hidden behind the ${A(t)} in the picture: at most a small sliver of it may show, and it must not go into the ${A(t)}.`,clauses:[{kind:`hidden`,item:s.id,max:.15},{kind:`apart`,item:s.id,other:t.id},{kind:`rests-on`,item:s.id,support:`floor`},{kind:`keep`,item:s.id,what:`size`}]}}return null}}},Ee={edits:3,ops:[`turn`,`face`,`stack`,`swap`,`hide`,`restage`,`on`,`nudge`,`fill`],turned:!0,lead:ve};function De(e,t,n={}){let r=Oe(e,t,n);return typeof r==`string`?null:r}function Oe(e,t,n={}){let r=a(e,t),i=`gen-${e}-${t}`,o=Ce(r,i,n.turned),s=ie(o),c=new Set,l=[],u=[],d=[],f=n.ops??_e,p=n.edits??1,m=n.lead?.filter(e=>f.includes(e)),h=E(r,m?.length?m:f),g=[h];for(;!ye.includes(h)&&g.length<p;){let e=f.filter(e=>!ye.includes(e)&&!g.includes(e));if(!e.length)break;g.push(E(r,e))}for(let e of g){let t=Te[e].apply(r,o,s,c);if(!t)return`no-fit`;l.push(e),u.push(t.text),d.push(...t.clauses)}d.push({kind:`keep-rest`});let _=ge(o,d),ee=n.turned||l.some(e=>ve.includes(e))?`Keep the sizes of objects and the way they face unless asked, and leave everything else as it is.`:`Keep the sizes of objects unless asked, and leave everything else as it is.`,v=l.some(e=>ye.includes(e)),te=`${u.join(` `)} ${v?``:ee}`.trim(),ne={id:i,ops:l,kind:v?`match`:`edit`,scene:o,solved:s,instruction:te,spec:_};return ke(ne)?ne:`self-check`}function ke(e){let t=i(T(e.scene,`decimal`)),n=i(T(e.solved,`decimal`)),r={initial:t,target:n};return!f(e.spec,t,r).pass&&f(e.spec,n,r).pass}var B=(e,t,n=1,r=!1)=>({edit:{ops:t,edits:n,turned:r},level:e}),Ae=[`sit-ball`,`snowman`,`holed-box`,B(1,[`nudge`]),`traffic-light`,`fence`,`table`,`walk-right`,`grid`,`move-box`,B(2,[`on`]),`flower`,`bounce-x`,`bob`,`pillars`,`gravity`,B(2,[`fill`]),`sine-row`,`board-rock`,`jump`,B(3,[`on`,`nudge`,`fill`],2),`incoming`,`counter`,`windmill-still`,B(3,[`match`]),`catch`,`spray`,B(3,[`unhide`]),`respawn`,`robot-still`,B(4,[`turn`,`face`],1,!0),`two-waves`,`flap`,B(4,[`stack`,`swap`,`on`],2),`stairs`,`two-balls`,B(4,[`hide`,`nudge`],2,!0),`surfer`,B(5,Ee.ops,2,!0),B(5,Ee.ops,3,!0),B(5,[`restage`],1,!0),B(5,Ee.ops,3,!0)],je=`2026-12-27`;function Me(e){let[t,n,r]=e.split(`-`).map(Number),[i,a,o]=je.split(`-`).map(Number);return Math.round((Date.UTC(t,n-1,r)-Date.UTC(i,a-1,o))/864e5)+1}function Ne(e){let[t,n,r]=je.split(`-`).map(Number);return new Date(Date.UTC(t,n-1,r+e-1)).toISOString().slice(0,10)}function Pe(e=new Date){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}var Fe={on:`위에 올려 놓기`,nudge:`옆으로 옮기기`,fill:`크기 맞추기`,match:`그림대로 옮기기`,unhide:`가린 것 꺼내기`,turn:`돌리기`,face:`방향 맞추기`,stack:`쌓기`,swap:`자리 바꾸기`,hide:`숨기기`,restage:`그림대로 다시 놓기`};function Ie(e,t){for(let n=0;n<200;n++){let r=De(1e4+e,n,t.edit);if(r)return{kind:`edit`,id:`edit-${e}`,category:`edit`,level:t.level,title:r.ops.map(e=>Fe[e]??e).join(` + `),text:r.instruction,start:T(r.scene,`decimal`),answer:T(r.solved,`decimal`),spec:r.spec}}throw Error(`No edit task for day ${e}`)}function Le(e){e<1&&(e=1);let t=Ae[e-1]??B(5,Ee.ops,2+e%2,!0);if(typeof t!=`string`)return Ie(e,t);let n=re.find(e=>e.id===t);if(!n)throw Error(`Unknown problem '${t}'`);return n}var Re=.02;function ze(e){return Array.from({length:2},(t,n)=>e.length?h(150,7001+n,e):Array.from({length:150},()=>({})))}function Be(e){let t=new Set;for(let n of e)n>=0&&t.add(n);return t}var Ve=(t,n)=>e(t,{width:96,time:n}).material;function He(e,n,r,a){let o=i(e),s=i(n),c=[],l=!0,u=new Map;for(let e of a){let n=[...new Set([...Be(Ve(o,e)),...Be(Ve(s,e))])].map(e=>t[e].name),i={objects:Object.fromEntries(n.slice(1).map(e=>[e,e])),floor:n[0]??`black`,scale:1,clauses:[{kind:`looks-like`,iou:r}]},d=f(i,o,{initial:s,target:s,time:e,cache:u}),p=a.length>1?`t = ${e}초: `:``;c.push(`${p}${d.pass?`그림이 맞아요`:d.clauses[0].detail}`),l&&=d.pass}return{pass:l,lines:c}}function Ue(e,t,n){let r;try{r=v(e)}catch(e){return{pass:!1,lines:[e.message]}}let i=v(t),a=0,o=``,s=0,c=0;ze(n).forEach((e,t)=>{let n;try{n=te(r,e,40,`fast`)}catch(e){a=1/0,o=e.message;return}let l=te(i,e,40,`fast`);n.forEach((e,n)=>{let r=ee(e,l[n]);c++,r===0&&s++,r>a&&(a=r,o=`${t+1}번째 판 ${n}번째 프레임`)})});let l=a<=Re;return Number.isFinite(a)?{pass:l,lines:[`프레임 ${c}장 중 ${s}장이 똑같아요`,l?`모든 프레임이 정답과 맞아요`:`가장 많이 다른 곳: ${o} (차이 ${(a*100).toFixed(1)}%)`]}:{pass:!1,lines:[o]}}function We(e,t){let n=f(t.spec,i(e),{initial:i(t.start),target:i(t.answer),cascade:!0});return{pass:n.pass,lines:n.clauses.filter(e=>!e.skipped).map(e=>`${e.pass?`✓`:`✗`} ${e.clause}: ${e.detail}`)}}function Ge(e,t){try{switch(e.kind){case`picture`:return He(t,e.answer,e.iou??.8,e.times??[0]);case`game`:return Ue(t,e.answer,e.buttons);case`edit`:return We(t,e)}}catch(e){return{pass:!1,lines:[e.message]}}}function Ke(e){try{return u(e)}catch{return[...e].length}}var qe=`modulepreload`,Je=function(e,t){return new URL(e,t).href},Ye={},Xe=function(e){return e.pathname.endsWith(`.css`)},Ze=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=Je(t,n);let r=s(t);if(r.href in Ye)return;Ye[r.href]=!0;let i=Xe(r);if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}if((i?e.styles:e.all).has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:qe,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),document.head.appendChild(o),i)return new Promise((e,t)=>{o.addEventListener(`load`,e),o.addEventListener(`error`,()=>t(Error(`Unable to preload CSS for ${r}`)))})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})};function Qe(e){let t=``;for(let n of e)t+=String.fromCharCode(n);return t}function $e(e){return atob(e)}var et=class{ranks=new Map;pattern;encoder=new TextEncoder;constructor(e){let t=e.bpe_ranks.split(` `),n=Number(t[1]);for(let e=2;e<t.length;e++)this.ranks.set($e(t[e]),n++);this.pattern=new RegExp(e.pat_str,`gu`)}count(e){let t=0;for(let n of e.normalize(`NFKC`).matchAll(this.pattern))t+=this.pieceCount(Qe(this.encoder.encode(n[0])));return t}pieceCount(e){if(this.ranks.has(e))return 1;let t=[...e];for(;;){let e=1/0,n=-1;for(let r=0;r+1<t.length;r++){let i=this.ranks.get(t[r]+t[r+1]);i!==void 0&&i<e&&(e=i,n=r)}if(n<0)return t.length;t.splice(n,2,t[n]+t[n+1])}}},tt=null;function nt(){return tt??=Ze(()=>import(`./claude-mm5x45EE.js`).then(e=>new et(e.default??e)),[],import.meta.url),tt}var rt=`gfl-daily:v1:`;function it(e,t,n){try{let r=e.getItem(rt+t);return r?JSON.parse(r):n}catch{return n}}var at=(e,t,n)=>e.setItem(rt+t,JSON.stringify(n)),ot=(e,t)=>it(e,`day:${t}`,null),st=(e,t,n)=>at(e,`day:${t}`,n),V=e=>it(e,`notes`,[]);function ct(e,t){let n=[...V(e),t];return at(e,`notes`,n),n}function lt(e,t){let n=V(e).filter(e=>e.at!==t);return at(e,`notes`,n),n}function ut(e,t){let n=ot(e,t)?.solved?t:t-1,r=0;for(;n>=1&&ot(e,n)?.solved;)r++,n--;return r}function dt(e){return[`# GFL 막힌 곳`,``,...e.map(e=>`- ${e.at.slice(0,10)} · ${e.day}일차 ${e.title} (\`${e.problem}\`): ${e.text.replace(/\s*\n\s*/g,` `)}`),``].join(`
`)}var H=localStorage,U=e=>document.getElementById(e),W=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]),ft=e=>e.split(/\n\s*\n/).map(e=>`<p>${W(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``),G=Me(Pe()),pt=new URLSearchParams(location.hash.slice(1)),mt=pt.get(`peek`)===`1`,ht=mt?1/0:G,gt=Number(pt.get(`day`)),K=Number.isInteger(gt)&&gt>=1&&gt<=ht?gt:Math.max(1,G);document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> 오늘의 문제</div>
    <div class="daynav">
      <button id="prev-day" title="전날 문제">◀</button>
      <span id="day-label"></span>
      <button id="next-day" title="다음 날 문제">▶</button>
      <button id="go-today">오늘</button>
    </div>
    <span id="streak" class="dim"></span>
    <nav>
      <a href="./playground.html">플레이그라운드</a>
      <a href="./games.html">게임</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <section class="left">
      <div class="problem">
        <div class="meta" id="meta"></div>
        <h1 id="title"></h1>
        <div id="text"></div>
      </div>
      <div class="editor-bar">
        <span class="dim" id="live-count"></span>
        <span class="spacer"></span>
        <button id="reset">처음 코드로</button>
        <button id="give-up">포기하고 답 보기</button>
        <button id="submit" class="primary">채점하기</button>
      </div>
      <textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="GFL 코드"></textarea>
      <div class="status" id="status"></div>
      <div id="result"></div>
      <div class="notes">
        <h2>막힌 곳</h2>
        <p class="dim">"여기서 왜 이렇게 길게 써야 하지?" 싶은 곳을 한 줄씩 적어 두면 GFL 개선 목록이 돼요. 이 브라우저(localStorage)에만 저장되고 다른 기기와는 이어지지 않으니, 아래 버튼으로 옮겨 두세요.</p>
        <div class="note-input">
          <textarea id="note-text" rows="2" placeholder="예: 공 일곱 개를 부르는데 (ball -1.5) … 를 일곱 번 써야 했다"></textarea>
          <button id="note-add">적어 두기</button>
        </div>
        <ul id="note-list"></ul>
        <div class="note-export">
          <button id="note-copy">마크다운 복사</button>
          <button id="note-download">파일로 내려받기</button>
          <a id="note-issue" target="_blank" rel="noopener">GitHub 이슈로 옮기기</a>
        </div>
      </div>
    </section>
    <section class="right">
      <div class="views">
        <figure><figcaption id="target-label">목표</figcaption><div class="canvas-box"><canvas id="target"></canvas></div></figure>
        <figure><figcaption>내 코드</figcaption><div class="canvas-box"><canvas id="mine"></canvas></div></figure>
      </div>
      <div class="controls" id="game-controls" hidden>
        <span class="buttons" id="pressed"></span>
        <span class="spacer"></span>
        <label class="check" title="화살표와 Z(또는 스페이스)로 내 카트를 직접 움직입니다"><input type="checkbox" id="live-play" /> 직접 해보기</label>
      </div>
      <p class="dim small" id="view-note"></p>
    </section>
  </main>`;var q,J,_t=null,vt=null,yt=!1,bt=!1,Y=null,xt=null,X=null,St=performance.now(),Ct=()=>(performance.now()-St)/1e3;function Z(e,t=``){let n=U(`status`);n.textContent=e,n.className=`status ${t}`}var wt=e=>{try{return l(e)}catch{return e}};async function Tt(e){let t=await nt();return{chars:Ke(e),tokens:t.count(wt(e))}}function Et(e){let t=U(e),n=document.createElement(`canvas`);return n.id=e,t.replaceWith(n),n}function Dt(e,t){let n=i(t);return e.show({ast:n,glsl:o(n),budget:100}),e.draw(Ct()),e.animated}function Ot(){_t=vt=null,xt=Y=null,X=null;let e=Et(`target`),t=Et(`mine`);if(U(`game-controls`).hidden=q.kind!==`game`,q.kind===`game`){xt=v(q.answer);let n=ze(q.buttons)[0];X={inputs:n,target:m(xt,n),mine:null};for(let n of[e,t])n.width=96,n.height=96;U(`target-label`).textContent=`목표 (정답 카트)`,U(`view-note`).textContent=q.buttons.length?`두 화면은 같은 버튼 누름으로 움직여요. 채점은 이 누름을 포함한 두 판, 300프레임을 비교합니다.`:`버튼이 없는 카트예요. 채점은 300프레임을 비교합니다.`;return}let n=q.kind!==`edit`||q.spec.clauses.some(e=>e.kind===`looks-like`);U(`target-label`).textContent=n?`목표`:`시작 그림`,U(`view-note`).textContent=q.kind===`picture`&&q.times?`움직이는 장면이에요. 채점은 t = ${q.times.join(`, `)}초에서 그림을 비교합니다.`:q.kind===`edit`?`판정기가 말로 된 조건(clause)으로 채점해요. 그림은 참고용입니다.`:`판정기가 색마다 목표 그림과 겹치는 정도로 채점해요.`,_t=s(e),vt=s(t),bt=Dt(_t,n?q.answer:q.start)}function kt(e){try{q.kind===`game`?(Y=v(e),X.mine=m(Y,X.inputs)):yt=Dt(vt,e),Z(``)}catch(e){Z(e.message,`err`),q.kind===`game`&&(Y=null,X.mine=null)}}function At(e,t,n,r){let i=_(t,n,r,96,`fast`),a=new Uint8ClampedArray(36864);for(let e=0;e<9216;e++)a[e*4]=i[e*3],a[e*4+1]=i[e*3+1],a[e*4+2]=i[e*3+2],a[e*4+3]=255;e.getContext(`2d`).putImageData(new ImageData(a,96,96),0,0)}var jt={},Mt={ArrowLeft:`L`,ArrowRight:`R`,ArrowUp:`U`,ArrowDown:`D`,KeyZ:`A`,Space:`A`},Q=null;addEventListener(`keydown`,e=>{Mt[e.code]&&document.activeElement?.tagName!==`TEXTAREA`&&(jt[Mt[e.code]]=!0,e.preventDefault())}),addEventListener(`keyup`,e=>{Mt[e.code]&&(jt[Mt[e.code]]=!1)});var Nt=-1,Pt=0;function Ft(){if(requestAnimationFrame(Ft),q.kind===`game`&&X){let e=Math.floor(Ct()*30);if(e===Nt)return;Nt=e;let t=e%X.target.length;At(U(`target`),xt,X.target[t],t);let n=Q?jt:X.inputs[t]??{};if(U(`pressed`).innerHTML=p.filter(e=>q.kind===`game`&&q.buttons.includes(e)).map(e=>`<span class="key ${n[e]?`on`:``}">${{L:`←`,R:`→`,U:`↑`,D:`↓`,A:`A`}[e]}</span>`).join(``),!Y)return;try{Q?(At(U(`mine`),Y,Q.state,Q.frame),Q.state=g(Y,Q.state,{...jt},Q.frame),Q.frame++):X.mine&&At(U(`mine`),Y,X.mine[t],t)}catch(e){Z(e.message,`err`),Y=null}return}let e=Ct(),t=performance.now()-Pt<120;for(let[n,r]of[[_t,bt],[vt,yt]])n&&r&&(n.kind===`webgl2`?n.draw(e):t||(n.draw(e),Pt=performance.now()))}U(`live-play`).addEventListener(`change`,e=>{Q=e.target.checked&&Y?{state:Y.start.slice(),frame:0}:null,Q||(e.target.checked=!1)});function It(e){return`★`.repeat(e)+`☆`.repeat(5-e)}async function Lt(){let e=U(`result`);if(!J.solved&&!J.gaveUp){e.innerHTML=``;return}let t=await Tt(q.answer),n=q.kind===`edit`?`참고 답 (판정기의 문제 생성기)`:`참고 답 (Claude)`,r=J.solved&&J.chars!==void 0?`<div class="cmp-cell"><div class="cmp-head">내 답</div><div class="big">${J.chars}<small>자</small> · ${J.tokens}<small>토큰</small></div></div>`:`<div class="cmp-cell"><div class="cmp-head">내 답</div><div class="big dim">못 풂</div></div>`,i=J.solved&&J.chars!==void 0?J.chars<t.chars?`참고 답보다 짧아요!`:J.chars===t.chars?`참고 답과 길이가 같아요.`:`참고 답보다 ${J.chars-t.chars}자 길어요.`:``;e.innerHTML=`
    <div class="compare">
      ${r}
      <div class="cmp-cell"><div class="cmp-head">${n}</div><div class="big">${t.chars}<small>자</small> · ${t.tokens}<small>토큰</small></div></div>
    </div>
    <p class="dim small">글자 수는 주석과 남는 공백을 뺀 길이, 토큰 수는 그 줄인 코드를 Anthropic이 공개한 예전 토크나이저로 센 값이에요(지금 모델과 정확히 같지는 않음). ${i}</p>
    <details ${J.gaveUp&&!J.solved?`open`:``}><summary>${n} 코드 보기</summary><pre class="ref">${W(q.answer)}</pre></details>`}function $(){location.hash=`day=${K}${mt?`&peek=1`:``}`,q=Le(K),J=ot(H,K)??{code:q.start,solved:!1,gaveUp:!1},U(`day-label`).textContent=`${K}일차 · ${Ne(K)}`,U(`prev-day`).disabled=K<=1,U(`next-day`).disabled=K>=ht,U(`go-today`).disabled=K===G;let e=ut(H,G);U(`streak`).textContent=e?`연속 ${e}일`:``;let t=Math.max(0,Ae.length-G);U(`meta`).innerHTML=`<span class="cat cat-${q.category}">${ne[q.category]}</span> <span class="stars" title="난이도">${It(q.level)}</span>${J.solved?` <span class="solved">풀었음</span>`:``}${K===G&&t?` <span class="dim small">준비된 문제가 ${t}일치 더 있어요</span>`:``}`,U(`title`).textContent=q.title,U(`text`).innerHTML=q.kind===`edit`?`<p>판정기의 생성기가 낸 문제예요. 지시문은 영어 그대로입니다.</p><blockquote>${W(q.text)}</blockquote><p class="dim small">말한 것 말고는 그대로 두어야 통과해요(크기, 방향, 다른 물체, 카메라).</p>`:ft(q.text),U(`code`).value=J.code,U(`live-count`).textContent=``,U(`live-play`).checked=!1,Q=null,Ot(),kt(J.code),Rt(),Lt(),Bt()}async function Rt(){let e=U(`code`).value,t=await Tt(e);U(`live-count`).textContent=`${t.chars}자 · ${t.tokens}토큰`}var zt=0;U(`code`).addEventListener(`input`,()=>{J.code=U(`code`).value,st(H,K,J),clearTimeout(zt),zt=window.setTimeout(()=>{kt(J.code),Rt()},150)}),U(`code`).addEventListener(`keydown`,e=>{if(e.key===`Tab`){e.preventDefault();let t=e.target;t.setRangeText(`  `,t.selectionStart,t.selectionEnd,`end`),t.dispatchEvent(new Event(`input`))}else e.key===`Enter`&&(e.metaKey||e.ctrlKey)&&(e.preventDefault(),U(`submit`).click())}),U(`submit`).addEventListener(`click`,()=>{Z(`채점 중…`);let e=U(`code`).value;setTimeout(async()=>{let t=Ge(q,e),n=t.lines.map(e=>`<li>${W(e)}</li>`).join(``);if(t.pass){let t=await Tt(e);(!J.solved||J.chars===void 0||t.chars<J.chars)&&Object.assign(J,t,{solvedAt:new Date().toISOString()}),J.solved=!0,st(H,K,J),Z(`통과! 🎉`,`ok`)}else Z(`아직이에요`,`err`);U(`status`).insertAdjacentHTML(`beforeend`,`<ul class="grade">${n}</ul>`),Lt();let r=ut(H,G);U(`streak`).textContent=r?`연속 ${r}일`:``},20)}),U(`reset`).addEventListener(`click`,()=>{U(`code`).value=q.start,U(`code`).dispatchEvent(new Event(`input`))}),U(`give-up`).addEventListener(`click`,()=>{J.gaveUp=!0,st(H,K,J),Lt()}),U(`prev-day`).addEventListener(`click`,()=>{K>1&&(K--,$())}),U(`next-day`).addEventListener(`click`,()=>{K<ht&&(K++,$())}),U(`go-today`).addEventListener(`click`,()=>{K=Math.max(1,G),$()});function Bt(){let e=V(H);U(`note-list`).innerHTML=e.slice().reverse().map(e=>`
    <li><span class="dim small">${e.day}일차 ${W(e.title)}</span> ${W(e.text)} <button class="link" data-at="${W(e.at)}" title="지우기">×</button></li>`).join(``)||`<li class="dim small">아직 없어요.</li>`;let t=dt(e),n=new URL(`https://github.com/suitzero/gfl/issues/new`);n.searchParams.set(`title`,`GFL 막힌 곳 모음`),n.searchParams.set(`body`,t.length>6e3?t.slice(0,6e3)+`
…`:t),U(`note-issue`).href=n.toString()}U(`note-add`).addEventListener(`click`,()=>{let e=U(`note-text`).value.trim();e&&(ct(H,{at:new Date().toISOString(),day:K,problem:q.id,title:q.title,text:e}),U(`note-text`).value=``,Bt())}),U(`note-list`).addEventListener(`click`,e=>{let t=e.target.dataset.at;t&&confirm(`이 메모를 지울까요?`)&&(lt(H,t),Bt())}),U(`note-copy`).addEventListener(`click`,async()=>{await navigator.clipboard.writeText(dt(V(H))),U(`note-copy`).textContent=`복사했어요`,setTimeout(()=>U(`note-copy`).textContent=`마크다운 복사`,1500)}),U(`note-download`).addEventListener(`click`,()=>{let e=document.createElement(`a`);e.href=URL.createObjectURL(new Blob([dt(V(H))],{type:`text/markdown`})),e.download=`gfl-friction-${Pe()}.md`,e.click(),URL.revokeObjectURL(e.href)}),$(),requestAnimationFrame(Ft);