import"./modulepreload-polyfill-P2Xu9kJm.js";import{C as e,I as t,L as n,M as r,P as i,b as a,i as o,m as s,p as c,w as l,x as u,y as d}from"./cpuRender-Dcu-qfI3.js";import{u as f}from"./photoSearch-DtoRkHF9.js";import{n as p,t as m}from"./preview-lBvQWJCd.js";import{t as h}from"./compact-W51LbCBs.js";import{n as g,t as _}from"./charCount-B5T0zrgx.js";import{n as ee,t as v}from"./judge-BuO-PrG8.js";import{a as te,c as ne,i as re,l as ie,n as ae,r as oe,s as se,t as ce}from"./play-C7J_t6Ks.js";var le={scene:`셰이더 장면`,wave:`파도`,game:`게임 규칙`,edit:`공간 편집`},y=[0,.6,1.3,2.1,3.4],b=e=>({kind:`picture`,...e}),x=e=>({kind:`game`,...e}),S=e=>`(material :color "${e}" (plane :normal [0 0 1] :offset 3))`,ue=[b({id:`sit-ball`,category:`scene`,level:1,title:`공을 바닥에 앉히기`,text:`공의 반지름을 0.5로 줄이고, 바닥(y = -1)에 딱 붙게 내려 놓으세요.`,start:`(scene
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
  (material :color "dark-blue" (plane :offset .7)))`})],de=e=>JSON.parse(JSON.stringify(e));function C(e){let t=1/0,n=-1/0;for(let r of e.parts){let e=typeof r.size==`number`?r.size:r.size[1];t=Math.min(t,r.center[1]-e),n=Math.max(n,r.center[1]+e)}return[t,n]}function fe(e,t){for(let n of e.parts)n.center=n.center.map((e,n)=>e+t[n])}({id:`table-room`,camera:{position:[0,1.3,4.25],fov:50},floor:{y:-1,color:`dark-green`},frameHalf:2,objects:[{id:`table`,color:`brown`,parts:[{shape:`box`,center:[0,0,0],size:[1.2,.08,.7]},...[[-1.05,-.6],[1.05,-.6],[-1.05,.6],[1.05,.6]].map(([e,t])=>({shape:`box`,center:[e,-.54,t],size:[.06,.46,.06]}))],restsOn:`floor`},{id:`ball`,color:`red`,parts:[{shape:`sphere`,center:[-1.1,-.7,.9],size:.3}],restsOn:`floor`},{id:`cube`,color:`blue`,parts:[{shape:`box`,center:[1.6,-.75,.6],size:[.25,.25,.25]}],restsOn:`floor`}]}).id,{id:`crate-yard`,camera:{position:[4,3,8],fov:45},floor:{y:-3,color:`light-gray`},frameHalf:4,objects:[{id:`crate`,color:`dark-blue`,parts:[{shape:`box`,center:[-2,-1.5,0],size:[1.5,1.5,1.5]}],restsOn:`floor`},{id:`box`,color:`orange`,parts:[{shape:`box`,center:[2.2,-2.4,-.5],size:[.6,.6,.6]}],restsOn:`floor`},{id:`balloon`,color:`pink`,parts:[{shape:`sphere`,center:[1.5,1.8,-1.5],size:.5}]}]}.id;var pe=(e,t)=>{let n=Math.round(e*10**t)/10**t;return Object.is(n,-0)?0:n},w=e=>String(pe(e,3)),me=e=>`[${e.map(w).join(` `)}]`,he=(e,t)=>{let n=String(pe(e/t,3));return`~${n.includes(`.`)?n:`${n}.0`}`},ge=(e,t)=>`[${e.map(e=>he(e,t)).join(` `)}]`;function _e(e,t){let{center:n}=e;if(e.shape===`sphere`)return`(sphere :radius ${t.len(e.size)} :center ${t.place(n)})`;let r=`(box :size ${t.size(e.size)})`;return e.yaw?`(translate :offset ${t.place(n)} (rotate :axis [0 1 0] :angle ${w(e.yaw)} ${r}))`:`(translate :offset ${t.place(n)} ${r})`}function ve(e,t,n,r=!1){let i=e.parts;if(r){let[t]=C(e);i=e.parts.map(e=>({...e,center:[e.center[0],e.center[1]-t,e.center[2]]}))}let a=i.length===1?_e(i[0],t):`(union\n${i.map(e=>`${n}    ${_e(e,t)}`).join(`
`)})`;return`(material :color "${e.color}" ${a})`}var ye=(e,t)=>`(material :color "${e.floor.color}" (plane :offset ${t.len(-e.floor.y)}))`;function be(e,t){return`${[`(scene`,`  (camera :position ${me(e.camera.position)} :fov ${w(e.camera.fov)})`,`  ${ye(e,t)}`,...e.objects.map(e=>`  ${ve(e,t,`  `)}`)].join(`
`)})`}var xe={len:w,place:me,size:me};function Se(e){let t=xe,n=t=>e.objects.filter(e=>e.restsOn===t),r=(e,i)=>{let a=ve(e,t,i,e.restsOn!==void 0),o=n(e.id);return o.length?`(on ${a}\n${o.map(e=>`${i}    ${r(e,`${i}    `)}`).join(`
`)})`:a},i=e.objects.filter(e=>e.restsOn===void 0).map(e=>`  ${r(e,`  `)}`),a=n(`floor`),o=a.length?`  (on ${ye(e,t)}\n${a.map(e=>`    ${r(e,`    `)}`).join(`
`)})`:`  ${ye(e,t)}`;return[`(scene`,`  (camera :position ${me(e.camera.position)} :fov ${w(e.camera.fov)})`,o,...i].join(`
`)+`)`}function Ce(e,t){switch(t){case`decimal`:return be(e,xe);case`frame-decimal`:{let t=e.frameHalf;return`(frame :size ${w(t)}\n${be(e,{len:e=>he(e,t),place:e=>ge(e,t),size:e=>ge(e,t)})})`}case`tree`:return h(c(be(e,xe)),{size:128}).source;case`relational`:return Se(e)}}function we(e,t=[]){return{objects:Object.fromEntries(e.objects.map(e=>[e.id,e.color])),floor:e.floor.color,scale:e.frameHalf,clauses:t}}var Te=[`on`,`nudge`,`fill`,`match`,`unhide`],Ee=[`turn`,`face`,`stack`,`swap`,`hide`,`restage`],De=[`match`,`restage`];[...Te,...Ee];var Oe=r.filter(e=>e!==`black`),T=(e,t)=>t[Math.floor(e()*t.length)],E=(e,t,n)=>t+e()*(n-t),D=e=>Math.round(e*1e3)/1e3,O=e=>e.map(D),k=e=>`${e.color.replace(`-`,` `)} ${e.parts[0].shape===`sphere`?`ball`:`box`}`,A=e=>{let t=e.parts[0].size;return typeof t==`number`?[t,t]:[t[0],t[2]]},j=e=>e.parts[0].center,M=e=>Math.hypot(...A(e)),N=e=>e.parts[0].yaw??0,P=e=>e.parts[0].shape===`box`;function ke(e,t,n=.8){let[r,i]=A(t);if(e.parts[0].shape===`sphere`||Math.abs(N(e)-N(t))<1e-9){let[t,a]=A(e);return t<n*r&&a<n*i}return M(e)<n*Math.min(r,i)}var Ae=180/Math.PI;function F(e,t,n,r,i=[]){let a=e.frameHalf;return Math.abs(n)>.95*a||Math.abs(r)>.95*a?!1:e.objects.every(e=>e===t||i.includes(e)||e.restsOn!==`floor`||Math.hypot(j(e)[0]-n,j(e)[2]-r)>M(e)+M(t)+.08*a)}function I(e,t,n,r){let[i]=C(t);fe(t,[n-j(t)[0],e.floor.y-i,r-j(t)[2]]),t.parts[0].center=O(t.parts[0].center),t.restsOn=`floor`}var L=(e,t,n=.08)=>{let[r,i]=ee(e.camera,t);return r>n&&r<1-n&&i>n&&i<1-n};function je(e,t,n=!1){for(;;){let r=T(e,[1,2,3,4]),i=E(e,-1,1),a=r*E(e,2.2,2.8),o=r*E(e,.4,1.2),s=T(e,[`dark-green`,`light-gray`,`dark-gray`,`lavender`,`peach`]),c={id:t,camera:{position:O([Math.sin(i)*a,o,Math.cos(i)*a]),fov:Math.round(E(e,40,55))},floor:{y:D(-.6*r),color:s},frameHalf:r,objects:[]},l=Oe.filter(e=>e!==s).sort(()=>e()-.5),u=(n?4:3)+Math.floor(e()*3);for(let t=0;t<u;t++){let n=t===0||e()<.5,i=l[t],a={id:`${i}-${n?`box`:`ball`}`,color:i,parts:[n?{shape:`box`,center:[0,0,0],size:O([E(e,.15,.35),E(e,.1,.3),E(e,.15,.35)].map(e=>e*r))}:{shape:`sphere`,center:[0,0,0],size:D(E(e,.1,.22)*r)}],restsOn:`floor`},o=!1;for(let t=0;t<40&&!o;t++){let t=E(e,-.8,.8)*r,n=E(e,-.8,.8)*r;F(c,a,t,n)&&(I(c,a,t,n),c.objects.push(a),o=!0)}}if(n)for(let t of c.objects)P(t)&&e()<.5&&(t.parts[0].yaw=D((e()<.5?-1:1)*E(e,.3,1.2)));if(e()<.5){let t=l[u];c.objects.push({id:`${t}-ball`,color:t,parts:[{shape:`sphere`,center:O([E(e,-.5,.5)*r,E(e,.3,.7)*r,E(e,-.5,.5)*r]),size:D(E(e,.08,.15)*r)}]})}if(c.objects.length>=3&&c.objects.every(e=>L(c,j(e))))return c}}var Me=(e,t)=>e.objects.find(e=>e.id===t),R=(e,t,n)=>e.objects.filter(e=>!t.has(e.id)&&n(e)),Ne={on:{apply(e,t,n,r){let i=R(n,r,e=>e.parts[0].shape===`box`&&e.restsOn===`floor`);for(let t of i.sort(()=>e()-.5)){let[i,a]=A(t),o=R(n,r,e=>e!==t&&e.restsOn===`floor`&&(N(e)||N(t)?ke(e,t):A(e)[0]<.8*i&&A(e)[1]<.8*a)&&!n.objects.some(t=>t.restsOn===e.id));if(!o.length)continue;let s=T(e,o),[c]=C(s),l=C(t)[1],u=j(t);return fe(s,[u[0]-j(s)[0],l-c,u[2]-j(s)[2]]),s.parts[0].center=O(s.parts[0].center),s.restsOn=t.id,r.add(s.id).add(t.id),{text:`Put the ${k(s)} on top of the ${k(t)}, resting on it (touching, not floating or sunk into it), near the middle of its top.`,clauses:[{kind:`rests-on`,item:s.id,support:t.id},{kind:`over`,item:s.id,support:t.id,within:.75},{kind:`keep`,item:s.id,what:`size`}]}}return null}},nudge:{apply(e,t,n,r){let i=R(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id));for(let t of i.sort(()=>e()-.5)){let i=e()<.5?-1:1,a=n.camera.position,o=[a[2],0,-a[0]],s=Math.hypot(o[0],o[2]),c=j(t),l=ee(n.camera,c)[0],u=0;for(let e=.01;e<2;e+=.01){let t=[c[0]+i*e*n.frameHalf*o[0]/s,c[1],c[2]+i*e*n.frameHalf*o[2]/s];if(Math.abs(ee(n.camera,t)[0]-l)>=.08){u=e;break}}if(!u)continue;let d=c[0]+i*u*n.frameHalf*o[0]/s,f=c[2]+i*u*n.frameHalf*o[2]/s;if(F(n,t,d,f)){if(I(n,t,d,f),!L(n,j(t))){I(n,t,c[0],c[2]);continue}return r.add(t.id),{text:`Move the ${k(t)} a little to the ${i<0?`left`:`right`} in the picture, keeping it on the floor.`,clauses:[{kind:`screen-move`,item:t.id,dx:i<0?[-.15,-.02]:[.02,.15]},{kind:`rests-on`,item:t.id,support:`floor`},{kind:`keep`,item:t.id,what:`size`}]}}}return null}},fill:{apply(e,t,n,r){let i=R(n,r,e=>e.parts[0].shape===`sphere`&&e.restsOn===void 0);if(!i.length)return null;let a=i[0],[o,c]=T(e,[[.2,`a fifth`],[.25,`a quarter`],[1/3,`a third`],[.4,`two fifths`]]),l=Math.hypot(...j(a).map((e,t)=>e-n.camera.position[t]));return a.parts[0].size=D(o*l/(2*s(n.camera.fov))),r.add(a.id),{text:`Change the size of the ${k(a)} so that it fills about ${c} of the picture height, keeping its center where it is.`,clauses:[{kind:`keep`,item:a.id,what:`place`},{kind:`fill`,item:a.id,range:[D(o*.87),D(o*1.14)]}]}}},match:{apply(e,t,n,r){let i=R(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)),a=Math.min(i.length,1+Math.floor(e()*2)),o=[];for(let t of i.sort(()=>e()-.5).slice(0,a))for(let r=0;r<40;r++){let r=E(e,-.8,.8)*n.frameHalf,i=E(e,-.8,.8)*n.frameHalf;if(Math.hypot(r-j(t)[0],i-j(t)[2])>.4*n.frameHalf&&F(n,t,r,i)){let e=de(t);if(I(n,t,r,i),L(n,j(t))){o.push(t);break}Object.assign(t,e)}}if(!o.length)return null;for(let e of o)r.add(e.id);return{text:`target.png is a picture of how the scene should look. Move objects so that the picture matches target.png. Objects that stand on the floor stay standing on it, sizes, colors and the camera are the same.`,clauses:[{kind:`looks-like`,iou:.8},...o.map(e=>({kind:`rests-on`,item:e.id,support:`floor`}))]}}},unhide:{apply(e,t,n,r){let i=R(n,r,e=>e.parts[0].shape===`box`&&e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id));for(let a of i.sort(()=>e()-.5)){let i=R(n,r,e=>e!==a&&e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)&&C(e)[1]-C(e)[0]<=C(a)[1]-C(a)[0]+1e-9&&M(e)<=.9*Math.min(...A(a))*Math.SQRT2);if(!i.length)continue;let o=T(e,i),s=n.camera.position,c=j(o),l=[s[0]-c[0],s[2]-c[2]],u=Math.hypot(l[0],l[1]),d=M(o)+M(a)+.05*n.frameHalf;for(let e of[t,n])I(e,Me(e,a.id),c[0]+l[0]/u*d,c[2]+l[1]/u*d);let f=[s[2],0,-s[0]],p=Math.hypot(f[0],f[2]),m=e()<.5?-1:1,h=2.2*(M(o)+M(a)),g=c[0]+m*h*f[0]/p,_=c[2]+m*h*f[2]/p;if(F(n,o,g,_,[a])&&(I(n,o,g,_),L(n,j(o))))return r.add(o.id).add(a.id),{text:`The ${k(o)} is hidden behind the ${k(a)}. Move the ${k(o)} along the floor so that it can be seen whole in the picture.`,clauses:[{kind:`visible`,item:o.id,min:.9},{kind:`in-view`,item:o.id},{kind:`rests-on`,item:o.id,support:`floor`},{kind:`keep`,item:o.id,what:`size`}]}}return null}},turn:{apply(e,t,n,r){let i=R(n,r,e=>P(e)&&!n.objects.some(t=>t.restsOn===e.id));if(!i.length)return null;let a=T(e,i),[o,s]=A(a),c=T(e,Math.abs(o-s)<=.02*Math.max(o,s)?[30,45,60]:[30,45,60,90,120]),l=e()<.5?-1:1;a.parts[0].yaw=D(N(a)+l*c/Ae),r.add(a.id);let u=a.parts[0].size;return{text:`Turn the ${k(a)} ${c} degrees ${l>0?`counter-clockwise`:`clockwise`} as seen from above, about its own center, leaving it where it stands.`,clauses:[{kind:`turn`,item:a.id,by:l*c},{kind:`keep`,item:a.id,what:`place`},{kind:`size`,item:a.id,size:O(u.map(e=>2*e))}]}}},face:{apply(e,t,n,r){let i=R(n,r,e=>P(e)&&!n.objects.some(t=>t.restsOn===e.id)&&Math.max(...A(e))>1.3*Math.min(...A(e)));if(!i.length)return null;let a=T(e,i),[o,s]=A(a),c=n.camera.position,l=[-c[0],-c[2]],u=[-l[1],l[0]],d=o>s?Math.atan2(-u[1],u[0]):Math.atan2(-l[1],l[0]),f=N(a),p=d;for(;p-f>Math.PI/2;)p-=Math.PI;for(;p-f<-Math.PI/2;)p+=Math.PI;a.parts[0].yaw=D(p),r.add(a.id);let m=a.parts[0].size;return{text:`Turn the ${k(a)} about its own center so that its long sides run straight across the picture, level with the bottom edge of the picture. Leave it where it stands.`,clauses:[{kind:`turn`,item:a.id,to:D(d*Ae)},{kind:`keep`,item:a.id,what:`place`},{kind:`size`,item:a.id,size:O(m.map(e=>2*e))}]}}},stack:{apply(e,t,n,r){let i=e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id),a=R(n,r,e=>P(e)&&i(e)).sort(()=>e()-.5);for(let t of a)for(let o of a){if(o===t||!ke(o,t,1.05))continue;let a=R(n,r,e=>e!==t&&e!==o&&i(e)&&ke(e,o,1.05));if(!a.length)continue;let s=T(e,a),c=(e,t)=>{let[n]=C(e),r=j(t);fe(e,[r[0]-j(e)[0],C(t)[1]-n,r[2]-j(e)[2]]),e.parts[0].center=O(e.parts[0].center),e.restsOn=t.id};return c(o,t),c(s,o),r.add(s.id).add(o.id).add(t.id),{text:`Stack three objects: put the ${k(o)} on top of the ${k(t)}, and the ${k(s)} on top of the ${k(o)}, each resting on the one below (touching, not floating or sunk into it) near the middle of its top.`,clauses:[{kind:`rests-on`,item:o.id,support:t.id},{kind:`over`,item:o.id,support:t.id,within:.75},{kind:`rests-on`,item:s.id,support:o.id},{kind:`over`,item:s.id,support:o.id,within:.75},{kind:`keep`,item:o.id,what:`size`},{kind:`keep`,item:s.id,what:`size`}]}}return null}},swap:{apply(e,t,n,r){let i=R(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)).sort(()=>e()-.5);for(let e=0;e<i.length;e++)for(let t=e+1;t<i.length;t++){let[a,o]=[i[e],i[t]],s=[...j(a)],c=[...j(o)];if(!(Math.hypot(s[0]-c[0],s[2]-c[2])<.4*n.frameHalf)&&F(n,a,c[0],c[2],[o])&&F(n,o,s[0],s[2],[a]))return I(n,a,c[0],c[2]),I(n,o,s[0],s[2]),r.add(a.id).add(o.id),{text:`Swap the places of the ${k(a)} and the ${k(o)}: each goes where the other one stands now, both standing on the floor.`,clauses:[{kind:`place`,item:a.id,at:O(j(a))},{kind:`place`,item:o.id,at:O(j(o))},{kind:`rests-on`,item:a.id,support:`floor`},{kind:`rests-on`,item:o.id,support:`floor`},{kind:`keep`,item:a.id,what:`size`},{kind:`keep`,item:o.id,what:`size`}]}}return null}},restage:{apply(e,t,n,r){let i=R(n,r,e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id)),a=Math.min(i.length,2+Math.floor(e()*2)),o=[];for(let t of i.sort(()=>e()-.5).slice(0,a))for(let r=0;r<40;r++){let r=E(e,-.8,.8)*n.frameHalf,i=E(e,-.8,.8)*n.frameHalf;if(Math.hypot(r-j(t)[0],i-j(t)[2])>.3*n.frameHalf&&F(n,t,r,i)){let a=de(t);if(I(n,t,r,i),P(t)&&(t.parts[0].yaw=D(N(t)+(e()<.5?-1:1)*E(e,.5,1.2))),L(n,j(t))){o.push(t);break}Object.assign(t,a)}}if(o.length<2)return null;for(let e of o)r.add(e.id);return{text:`target.png is a picture of how the scene should look. Move and turn objects so that the picture matches target.png. Objects that stand on the floor stay standing on it upright; sizes, colors and the camera are the same.`,clauses:[{kind:`looks-like`,iou:.8},...o.map(e=>({kind:`rests-on`,item:e.id,support:`floor`}))]}}},hide:{apply(e,t,n,r){let i=e=>e.restsOn===`floor`&&!n.objects.some(t=>t.restsOn===e.id),a=R(n,r,e=>P(e)&&i(e)).sort(()=>e()-.5);for(let t of a){let a=e=>C(e)[1]-C(e)[0],o=R(n,r,e=>e!==t&&i(e)&&a(e)<=a(t)&&M(e)<=Math.min(...A(t)));if(!o.length)continue;let s=T(e,o),c=n.camera.position,l=j(t),u=[l[0]-c[0],l[2]-c[2]],d=Math.hypot(u[0],u[1]),f=M(s)+M(t)+.02*n.frameHalf,p=l[0]+u[0]/d*f,m=l[2]+u[1]/d*f;if(F(n,s,p,m,[t]))return I(n,s,p,m),r.add(s.id).add(t.id),{text:`Move the ${k(s)} along the floor so that it is hidden behind the ${k(t)} in the picture: at most a small sliver of it may show, and it must not go into the ${k(t)}.`,clauses:[{kind:`hidden`,item:s.id,max:.15},{kind:`apart`,item:s.id,other:t.id},{kind:`rests-on`,item:s.id,support:`floor`},{kind:`keep`,item:s.id,what:`size`}]}}return null}}},Pe={edits:3,ops:[`turn`,`face`,`stack`,`swap`,`hide`,`restage`,`on`,`nudge`,`fill`],turned:!0,lead:Ee};function Fe(e,t,n={}){let r=Ie(e,t,n);return typeof r==`string`?null:r}function Ie(e,t,n={}){let r=f(e,t),i=`gen-${e}-${t}`,a=je(r,i,n.turned),o=de(a),s=new Set,c=[],l=[],u=[],d=n.ops??Te,p=n.edits??1,m=n.lead?.filter(e=>d.includes(e)),h=T(r,m?.length?m:d),g=[h];for(;!De.includes(h)&&g.length<p;){let e=d.filter(e=>!De.includes(e)&&!g.includes(e));if(!e.length)break;g.push(T(r,e))}for(let e of g){let t=Ne[e].apply(r,a,o,s);if(!t)return`no-fit`;c.push(e),l.push(t.text),u.push(...t.clauses)}u.push({kind:`keep-rest`});let _=we(a,u),ee=n.turned||c.some(e=>Ee.includes(e))?`Keep the sizes of objects and the way they face unless asked, and leave everything else as it is.`:`Keep the sizes of objects unless asked, and leave everything else as it is.`,v=c.some(e=>De.includes(e)),te=`${l.join(` `)} ${v?``:ee}`.trim(),ne={id:i,ops:c,kind:v?`match`:`edit`,scene:a,solved:o,instruction:te,spec:_};return Le(ne)?ne:`self-check`}function Le(e){let t=c(Ce(e.scene,`decimal`)),n=c(Ce(e.solved,`decimal`)),r={initial:t,target:n};return!v(e.spec,t,r).pass&&v(e.spec,n,r).pass}var z=(e,t,n=1,r=!1)=>({edit:{ops:t,edits:n,turned:r},level:e}),Re=[`sit-ball`,`snowman`,`holed-box`,z(1,[`nudge`]),`traffic-light`,`fence`,`table`,`walk-right`,`grid`,`move-box`,z(2,[`on`]),`flower`,`bounce-x`,`bob`,`pillars`,`gravity`,z(2,[`fill`]),`sine-row`,`board-rock`,`jump`,z(3,[`on`,`nudge`,`fill`],2),`incoming`,`counter`,`windmill-still`,z(3,[`match`]),`catch`,`spray`,z(3,[`unhide`]),`respawn`,`robot-still`,z(4,[`turn`,`face`],1,!0),`two-waves`,`flap`,z(4,[`stack`,`swap`,`on`],2),`stairs`,`two-balls`,z(4,[`hide`,`nudge`],2,!0),`surfer`,z(5,Pe.ops,2,!0),z(5,Pe.ops,3,!0),z(5,[`restage`],1,!0),z(5,Pe.ops,3,!0)],ze=`2026-12-27`;function Be(e){let[t,n,r]=e.split(`-`).map(Number),[i,a,o]=ze.split(`-`).map(Number);return Math.round((Date.UTC(t,n-1,r)-Date.UTC(i,a-1,o))/864e5)+1}function Ve(e){let[t,n,r]=ze.split(`-`).map(Number);return new Date(Date.UTC(t,n-1,r+e-1)).toISOString().slice(0,10)}function He(e=new Date){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}var Ue={on:`위에 올려 놓기`,nudge:`옆으로 옮기기`,fill:`크기 맞추기`,match:`그림대로 옮기기`,unhide:`가린 것 꺼내기`,turn:`돌리기`,face:`방향 맞추기`,stack:`쌓기`,swap:`자리 바꾸기`,hide:`숨기기`,restage:`그림대로 다시 놓기`};function We(e,t){for(let n=0;n<200;n++){let r=Fe(1e4+e,n,t.edit);if(r)return{kind:`edit`,id:`edit-${e}`,category:`edit`,level:t.level,title:r.ops.map(e=>Ue[e]??e).join(` + `),text:r.instruction,start:Ce(r.scene,`decimal`),answer:Ce(r.solved,`decimal`),spec:r.spec}}throw Error(`No edit task for day ${e}`)}function Ge(e){e<1&&(e=1);let t=Re[e-1]??z(5,Pe.ops,2+e%2,!0);if(typeof t!=`string`)return We(e,t);let n=ue.find(e=>e.id===t);if(!n)throw Error(`Unknown problem '${t}'`);return n}var Ke=.02;function qe(e){return Array.from({length:2},(t,n)=>e.length?re(150,7001+n,e):Array.from({length:150},()=>({})))}function Je(e){let t=new Set;for(let n of e)n>=0&&t.add(n);return t}var Ye=(e,t)=>o(e,{width:96,time:t}).material;function Xe(e,t,n,r){let a=c(e),o=c(t),s=[],l=!0,u=new Map;for(let e of r){let t=[...new Set([...Je(Ye(a,e)),...Je(Ye(o,e))])].map(e=>i[e].name),c={objects:Object.fromEntries(t.slice(1).map(e=>[e,e])),floor:t[0]??`black`,scale:1,clauses:[{kind:`looks-like`,iou:n}]},d=v(c,a,{initial:o,target:o,time:e,cache:u}),f=r.length>1?`t = ${e}초: `:``;s.push(`${f}${d.pass?`그림이 맞아요`:d.clauses[0].detail}`),l&&=d.pass}return{pass:l,lines:s}}function Ze(e,t,n){let r;try{r=se(e)}catch(e){return{pass:!1,lines:[e.message]}}let i=se(t),a=0,o=``,s=0,c=0;qe(n).forEach((e,t)=>{let n;try{n=ce(r,e,40,`fast`)}catch(e){a=1/0,o=e.message;return}let l=ce(i,e,40,`fast`);n.forEach((e,n)=>{let r=oe(e,l[n]);c++,r===0&&s++,r>a&&(a=r,o=`${t+1}번째 판 ${n}번째 프레임`)})});let l=a<=Ke;return Number.isFinite(a)?{pass:l,lines:[`프레임 ${c}장 중 ${s}장이 똑같아요`,l?`모든 프레임이 정답과 맞아요`:`가장 많이 다른 곳: ${o} (차이 ${(a*100).toFixed(1)}%)`]}:{pass:!1,lines:[o]}}function Qe(e,t){let n=v(t.spec,c(e),{initial:c(t.start),target:c(t.answer),cascade:!0});return{pass:n.pass,lines:n.clauses.filter(e=>!e.skipped).map(e=>`${e.pass?`✓`:`✗`} ${e.clause}: ${e.detail}`)}}function $e(e,t){try{switch(e.kind){case`picture`:return Xe(t,e.answer,e.iou??.8,e.times??[0]);case`game`:return Ze(t,e.answer,e.buttons);case`edit`:return Qe(t,e)}}catch(e){return{pass:!1,lines:[e.message]}}}function et(e){try{return _(e)}catch{return[...e].length}}var tt=`modulepreload`,nt=function(e,t){return new URL(e,t).href},rt={},it=function(e){return e.pathname.endsWith(`.css`)},at=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=nt(t,n);let r=s(t);if(r.href in rt)return;rt[r.href]=!0;let i=it(r);if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}if((i?e.styles:e.all).has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:tt,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),document.head.appendChild(o),i)return new Promise((e,t)=>{o.addEventListener(`load`,e),o.addEventListener(`error`,()=>t(Error(`Unable to preload CSS for ${r}`)))})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})};function ot(e){let t=``;for(let n of e)t+=String.fromCharCode(n);return t}function st(e){return atob(e)}var ct=class{ranks=new Map;pattern;encoder=new TextEncoder;constructor(e){let t=e.bpe_ranks.split(` `),n=Number(t[1]);for(let e=2;e<t.length;e++)this.ranks.set(st(t[e]),n++);this.pattern=new RegExp(e.pat_str,`gu`)}count(e){let t=0;for(let n of e.normalize(`NFKC`).matchAll(this.pattern))t+=this.pieceCount(ot(this.encoder.encode(n[0])));return t}pieceCount(e){if(this.ranks.has(e))return 1;let t=[...e];for(;;){let e=1/0,n=-1;for(let r=0;r+1<t.length;r++){let i=this.ranks.get(t[r]+t[r+1]);i!==void 0&&i<e&&(e=i,n=r)}if(n<0)return t.length;t.splice(n,2,t[n]+t[n+1])}}},lt=null;function ut(){return lt??=at(()=>import(`./claude-mm5x45EE.js`).then(e=>new ct(e.default??e)),[],import.meta.url),lt}var dt={sphere:`(sphere :radius .5 :center [0 1 0])`,box:`(translate :offset [0 1 0] (box :size [.5 .2 .5]))`,plane:`(plane :offset 1)`,translate:`(translate :offset [1 0 0] (sphere))`,rotate:`(rotate :axis [0 1 0] :angle .8 (box :size [1 .2 .2]))`,scale:`(scale :factor 1.5 (box :size [.5 .5 .5]))`,repeat:`(repeat :count 5 :spacing 1.2 (sphere :radius .4))`,mirror:`(mirror :axis [1 0 0] (sphere :radius .3 :center [.6 0 0]))`,"radial-repeat":`(radial-repeat :count 6 (sphere :radius .3 :center [1 0 0]))`,union:`(union (sphere) (box :size [.5 2 .5]))`,intersect:`(intersect (box :size [.5 .5 .5]) (sphere :radius .65))`,subtract:`(subtract (box :size [.5 .5 .5]) (sphere :radius .65))`,"smooth-union":`(smooth-union :k .3 (sphere :radius .5) (sphere :radius .3 :center [.6 0 0]))`,material:`(material :color "orange" (sphere))`,refine:`(refine :cost 50 :fallback (box :size [.5 .5 .5]) (sphere))`,scene:`(scene (camera :position [0 1 4]) (sphere) (plane :offset 1))`,camera:`(scene (camera :position [3 2 3] :fov 50) (sphere))`},ft={primitive:`도형`,transform:`변환 (자식 하나)`,csg:`합치기`,modifier:`꾸미기`,scene:`장면`,"scene-item":`장면 안에만`},B=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function pt(e,t){return`:${e} ${t.type===`vec3`?`[x y z]`:t.integer?`정수`:t.type===`number`?`수`:t.type===`color`?`색`:t.type}${t.default===void 0?``:Array.isArray(t.default)?` = [${t.default.join(` `)}]`:` = ${t.default}`}`}function mt(e){let t=a[e];if(!t)return``;let n=Object.entries(t.params).filter(([,e])=>!e.inert),[r,i]=t.children,o=i===0?``:i===1?` 자식`:r===0?` 항목…`:` 자식…`;return`(${e}${n.map(([e])=>` :${e}`).join(``)}${o})`}function ht(r){let o={};for(let[e,t]of Object.entries(a)){if(t.inert)continue;let n=Object.entries(t.params).filter(([,e])=>!e.inert);(o[t.category]??=[]).push(`
      <div class="ref-node">
        <div><code class="head">${B(e)}</code> <span class="dim">${B(t.doc)}</span></div>
        <div class="params">${n.length?n.map(([e,t])=>`<code title="${B(t.doc)}">${B(pt(e,t))}</code>`).join(` `):`<span class="dim">매개변수 없음</span>`}</div>
        ${dt[e]?`<div class="ex"><code>${B(dt[e])}</code></div>`:``}
      </div>`)}let s=Object.entries(n).map(([e,t])=>`<code title="${B(t.doc)}">${B(e)}</code>`).join(` `),c=i.map(({name:e,rgb:t})=>`<span class="swatch"><i style="background: rgb(${t.join(`,`)})"></i>${e}</span>`).join(``);return`
    <p class="tip">물체를 옮기는 건 <code>translate</code>예요. <code>:center</code>는 <code>sphere</code>에만 있고, <code>box</code>는 늘 원점에 있어서 <code>(translate :offset [x y z] (box …))</code>로 옮깁니다. <code>:size</code>는 반 크기예요.</p>
    ${Object.entries(o).map(([e,t])=>`<h3>${ft[e]??e}</h3>${t.join(``)}`).join(``)}
    <h3>모든 도형에 붙는 것</h3>
    <div class="params">${Object.entries(d).map(([e,t])=>`<code title="${B(t.doc)}">${B(pt(e,t))}</code>`).join(` `)}</div>
    <h3>코드</h3>
    <div class="ref-node">
      <div><code>(define r .4)</code> <code>(define (f x) …)</code> <code>(let ((a 1)) …)</code> <code>time</code> <code>; 주석</code></div>
      <div class="params">${s}</div>
      <div class="params"><span class="dim">상수</span> ${Object.keys(t).map(e=>`<code>${e}</code>`).join(` `)}</div>
    </div>
    ${r?`
    <h3>게임 카트</h3>
    <div class="ref-node"><div><code>(state 이름 값 …)</code> <span class="dim">이름과 처음 값</span></div>
    <div><code>(step 이름 다음값 …)</code> <span class="dim">모든 이름을 지금 값으로 한꺼번에 계산; 빠진 이름은 그대로</span></div>
    <div class="params"><code>L R U D A</code> <span class="dim">버튼(누르면 1)</span> <code>f</code> <span class="dim">프레임 번호</span></div>
    <div class="params"><code>(if c a b)</code> <code>&lt; &gt; &lt;= &gt;= =</code> <code>and or not</code> <span class="dim">step 안에서만, 참은 1</span></div></div>`:``}
    <h3>색</h3>
    <div class="palette">${c}</div>
    <details><summary>에이전트가 받는 문법 전문 (영어)</summary><pre class="ref">${B(e())}</pre></details>`}var gt=/[A-Za-z0-9_\-:<>=+*/.]/;function _t(e,t){let n=[],r=0;for(let i=t-1;i>=0;i--){let a=e[i];if(a===`)`)r++;else if(a===`(`){if(r===0){let r=/^\(\s*([^\s()[\]]+)/.exec(e.slice(i,t+40));n.push(r?r[1]:``)}else r--}}return n}function vt(e){let t=[],n=[];for(let r of e.matchAll(/\(define\s+(\(?)\s*([^\s()[\]]+)/g))(r[1]?n:t).push(r[2]);for(let n of e.matchAll(/\(let\s*\(\s*((?:\(\s*[^\s()]+[^()]*\)\s*)+)\)/g))for(let e of n[1].matchAll(/\(\s*([^\s()]+)/g))t.push(e[1]);return{values:t,functions:n}}function yt(e){let t=/\(state\s+([^()]*)\)/.exec(e);return t?t[1].trim().split(/\s+/).filter((e,t)=>t%2==0):[]}var bt=[{label:`define`,insert:`define`,doc:`(define 이름 값) 또는 (define (함수 인자 …) 몸통)`},{label:`let`,insert:`let`,doc:`(let ((이름 값) …) 몸통)`}],xt=[[`if`,`(if c a b): c가 0이 아니면 a`],[`and`,`모두 참이면 1`],[`or`,`하나라도 참이면 1`],[`not`,`0이면 1`],[`<`,`작으면 1`],[`>`,`크면 1`],[`<=`,`작거나 같으면 1`],[`>=`,`크거나 같으면 1`],[`=`,`같으면 1`]].map(([e,t])=>({label:e,insert:e,doc:t}));function St(e,r,i){let o=r;for(;o>0&&gt.test(e[o-1]);)o--;let s=e.slice(o,r),c=_t(e,o),f=c[0]??null,p=f?u(f):void 0,m=p?`${mt(p)}  ${a[p].doc}`:f===`step`?`(step 이름 다음값 …)`:f===`state`?`(state 이름 값 …)`:``,h=i&&c.includes(`step`),g=[];if(s.startsWith(`:`)){if(p){let e=a[p],t={...e.params,...l(e)?d:{}};g=Object.entries(t).filter(([,e])=>!e.inert).map(([e,t])=>({label:`:${e}`,insert:`:${e}`,doc:`${pt(e,t)} · ${t.doc}`}))}}else if(e[o-1]===`(`){let{functions:t}=vt(e);g=[...Object.entries(a).filter(([,e])=>!e.inert).map(([e,t])=>({label:e,insert:e,doc:`${mt(e)} · ${t.doc}`})),...t.map(e=>({label:e,insert:e,doc:`이 프로그램의 함수`})),...Object.entries(n).map(([e,t])=>({label:e,insert:e,doc:t.doc})),...bt,...i?[...xt,{label:`state`,insert:`state`,doc:`(state 이름 값 …)`},{label:`step`,insert:`step`,doc:`(step 이름 다음값 …)`}]:[]]}else if(s.length){let{values:n}=vt(e);g=[...n.map(e=>({label:e,insert:e,doc:`이 프로그램의 이름`})),...Object.keys(t).map(e=>({label:e,insert:e,doc:`상수`})),{label:`time`,insert:`time`,doc:`초 단위 시간`},...i?yt(e).map(e=>({label:e,insert:e,doc:`상태`})):[],...i?[{label:`f`,insert:`f`,doc:`프레임 번호`}]:[],...h?[`L`,`R`,`U`,`D`,`A`].map(e=>({label:e,insert:e,doc:`버튼: 누르면 1`})):[]]}let _=new Set;return g=g.filter(e=>e.label.startsWith(s)&&e.label!==s&&!_.has(e.label)&&_.add(e.label)),{from:o,items:g.slice(0,12),context:m}}function Ct(e,t){let n=Array.from({length:t.length+1},(e,t)=>t);for(let r=1;r<=e.length;r++){let i=[r];for(let a=1;a<=t.length;a++)i[a]=Math.min(n[a]+1,i[a-1]+1,n[a-1]+(e[r-1]===t[a-1]?0:1));n=i}return n[t.length]}function wt(e,t,n=3){let r=e.toLowerCase();return t.map(e=>({o:e,d:e.startsWith(r)||r.startsWith(e)?.5:Ct(r,e.toLowerCase())})).filter(e=>e.d<=2).sort((e,t)=>e.d-t.d).slice(0,n).map(e=>e.o)}var Tt=e=>{let t=a[e];return[...Object.keys(t.params),...l(t)?Object.keys(d):[]]},Et=e=>Object.keys(a).filter(t=>Object.hasOwn(a[t].params,e)),Dt={center:"옮기려면 `(translate :offset [x y z] (…))`로 감싸세요.",position:"도형을 옮기려면 `(translate :offset [x y z] (…))`로 감싸세요. `:position`은 camera에만 있어요.",color:'색은 `(material :color "orange" (…))`로 감싸서 칠해요.',rotation:"돌리려면 `(rotate :axis [0 1 0] :angle 라디안 (…))`로 감싸세요.",angle:"돌리려면 `(rotate :axis [0 1 0] :angle 라디안 (…))`로 감싸세요.",scale:"크기를 바꾸려면 `(scale :factor 배수 (…))`로 감싸세요.",radius:"상자는 `:size [반너비 반높이 반깊이]`를 써요.",width:"`:size`는 반 크기 [x y z]예요.",height:"`:size`는 반 크기 [x y z]예요."};function Ot(e){let r=/Unknown parameter ':([^']+)' for '([^']+)'/.exec(e);if(r){let[,e,t]=r,n=Tt(t),i=[`\`${t}\`에는 \`:${e}\`이 없어요. 쓸 수 있는 것: ${n.map(e=>`\`:${e}\``).join(` `)||`없음`}.`],a=wt(e,n);a.length&&i.push(`혹시 ${a.map(e=>`\`:${e}\``).join(`, `)}?`);let o=Et(e);return o.length&&i.push(`\`:${e}\`은 ${o.map(e=>`\`${e}\``).join(`, `)}에 있어요.`),Dt[e]&&i.push(Dt[e]),i}if(r=/Unknown (?:node|name) '([^']+)'/.exec(e),r){let e=r[1],i=wt(e,[...Object.keys(a),...Object.keys(n),...Object.keys(t),`time`,`define`,`let`]),o=[`\`${e}\`이라는 이름은 없어요.`];return i.length&&o.push(`혹시 ${i.map(e=>`\`${e}\``).join(`, `)}?`),u(e)===void 0&&/^(cube|cuboid|rect)/.test(e)&&o.push("상자는 `box`예요."),/^(ball|circle|orb)/.test(e)&&o.push("공은 `sphere`예요."),/^(move|offset|pos)/.test(e)&&o.push("옮기기는 `translate`예요."),/^(color|colou?r|paint)/.test(e)&&o.push("색은 `material :color`예요."),o}if(r=/Unknown operator '([^']+)' in \(step/.exec(e),r){let e=wt(r[1],[...Object.keys(n),`if`,`and`,`or`,`not`,`<`,`>`,`<=`,`>=`,`=`]);return[`step 안에 \`${r[1]}\`이라는 연산은 없어요.${e.length?` 혹시 ${e.map(e=>`\`${e}\``).join(`, `)}?`:``}`]}return r=/Unknown name '([^']+)' in \(step/.exec(e),r?[`step 안에서 \`${r[1]}\`을 몰라요. step에서는 상태 이름, 버튼 L R U D A, 프레임 번호 f, 수와 상수만 쓸 수 있어요.`]:/takes at most 1 child/.test(e)?["변환(translate, rotate, scale, material …)은 자식을 하나만 받아요. 여럿이면 `(union …)`으로 묶으세요."]:/unknown color/.test(e)?[`색 이름은 아래 문법표의 16색 중 하나예요.`]:/is never used/.test(e)?[`정의만 하고 안 쓴 이름은 오류예요. 쓰거나 지우세요.`]:[]}var kt=`gfl-daily:v1:`;function At(e,t,n){try{let r=e.getItem(kt+t);return r?JSON.parse(r):n}catch{return n}}var jt=(e,t,n)=>e.setItem(kt+t,JSON.stringify(n)),Mt=(e,t)=>At(e,`day:${t}`,null),Nt=(e,t,n)=>jt(e,`day:${t}`,n),V=e=>At(e,`notes`,[]);function Pt(e,t){let n=[...V(e),t];return jt(e,`notes`,n),n}function Ft(e,t){let n=V(e).filter(e=>e.at!==t);return jt(e,`notes`,n),n}function It(e,t){let n=Mt(e,t)?.solved?t:t-1,r=0;for(;n>=1&&Mt(e,n)?.solved;)r++,n--;return r}function Lt(e){return[`# GFL 막힌 곳`,``,...e.map(e=>`- ${e.at.slice(0,10)} · ${e.day}일차 ${e.title} (\`${e.problem}\`): ${e.text.replace(/\s*\n\s*/g,` `)}`),``].join(`
`)}var H=localStorage,U=e=>document.getElementById(e),W=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]),Rt=e=>e.split(/\n\s*\n/).map(e=>`<p>${W(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``),G=Be(He()),zt=new URLSearchParams(location.hash.slice(1)),Bt=zt.get(`peek`)===`1`,Vt=Bt?1/0:G,Ht=Number(zt.get(`day`)),K=Number.isInteger(Ht)&&Ht>=1&&Ht<=Vt?Ht:Math.max(1,G);document.querySelector(`#app`).innerHTML=`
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
      <div class="assist">
        <div class="context" id="context"></div>
        <div class="chips" id="chips"></div>
      </div>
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
      <details class="cheat" open>
        <summary>문법 요약: 쓸 수 있는 이름 전부</summary>
        <div id="cheat"></div>
      </details>
    </section>
  </main>`;var q,J,Ut=null,Wt=null,Gt=!1,Kt=!1,Y=null,qt=null,X=null,Jt=performance.now(),Yt=()=>(performance.now()-Jt)/1e3;function Z(e,t=``){let n=U(`status`);if(n.textContent=e,n.className=`status ${t}`,t===`err`){let t=Ot(e);t.length&&n.insertAdjacentHTML(`beforeend`,`<div class="hint">${t.map(e=>`<div>${W(e).replace(/`([^`]+)`/g,`<code>$1</code>`)}</div>`).join(``)}</div>`)}}var Xt=e=>{try{return g(e)}catch{return e}};async function Zt(e){let t=await ut();return{chars:et(e),tokens:t.count(Xt(e))}}function Qt(e){let t=U(e),n=document.createElement(`canvas`);return n.id=e,t.replaceWith(n),n}function $t(e,t){let n=c(t);return e.show({ast:n,glsl:p(n),budget:100}),e.draw(Yt()),e.animated}function en(){Ut=Wt=null,qt=Y=null,X=null;let e=Qt(`target`),t=Qt(`mine`);if(U(`game-controls`).hidden=q.kind!==`game`,q.kind===`game`){qt=se(q.answer);let n=qe(q.buttons)[0];X={inputs:n,target:ne(qt,n),mine:null};for(let n of[e,t])n.width=96,n.height=96;U(`target-label`).textContent=`목표 (정답 카트)`,U(`view-note`).textContent=q.buttons.length?`두 화면은 같은 버튼 누름으로 움직여요. 채점은 이 누름을 포함한 두 판, 300프레임을 비교합니다.`:`버튼이 없는 카트예요. 채점은 300프레임을 비교합니다.`;return}let n=q.kind!==`edit`||q.spec.clauses.some(e=>e.kind===`looks-like`);U(`target-label`).textContent=n?`목표`:`시작 그림`,U(`view-note`).textContent=q.kind===`picture`&&q.times?`움직이는 장면이에요. 채점은 t = ${q.times.join(`, `)}초에서 그림을 비교합니다.`:q.kind===`edit`?`판정기가 말로 된 조건(clause)으로 채점해요. 그림은 참고용입니다.`:`판정기가 색마다 목표 그림과 겹치는 정도로 채점해요.`,Ut=m(e),Wt=m(t),Kt=$t(Ut,n?q.answer:q.start)}function tn(e){try{q.kind===`game`?(Y=se(e),X.mine=ne(Y,X.inputs)):Gt=$t(Wt,e),Z(``)}catch(e){Z(e.message,`err`),q.kind===`game`&&(Y=null,X.mine=null)}}function nn(e,t,n,r){let i=ae(t,n,r,96,`fast`),a=new Uint8ClampedArray(36864);for(let e=0;e<9216;e++)a[e*4]=i[e*3],a[e*4+1]=i[e*3+1],a[e*4+2]=i[e*3+2],a[e*4+3]=255;e.getContext(`2d`).putImageData(new ImageData(a,96,96),0,0)}var rn={},an={ArrowLeft:`L`,ArrowRight:`R`,ArrowUp:`U`,ArrowDown:`D`,KeyZ:`A`,Space:`A`},Q=null;addEventListener(`keydown`,e=>{an[e.code]&&document.activeElement?.tagName!==`TEXTAREA`&&(rn[an[e.code]]=!0,e.preventDefault())}),addEventListener(`keyup`,e=>{an[e.code]&&(rn[an[e.code]]=!1)});var on=-1,sn=0;function cn(){if(requestAnimationFrame(cn),q.kind===`game`&&X){let e=Math.floor(Yt()*30);if(e===on)return;on=e;let t=e%X.target.length;nn(U(`target`),qt,X.target[t],t);let n=Q?rn:X.inputs[t]??{};if(U(`pressed`).innerHTML=te.filter(e=>q.kind===`game`&&q.buttons.includes(e)).map(e=>`<span class="key ${n[e]?`on`:``}">${{L:`←`,R:`→`,U:`↑`,D:`↓`,A:`A`}[e]}</span>`).join(``),!Y)return;try{Q?(nn(U(`mine`),Y,Q.state,Q.frame),Q.state=ie(Y,Q.state,{...rn},Q.frame),Q.frame++):X.mine&&nn(U(`mine`),Y,X.mine[t],t)}catch(e){Z(e.message,`err`),Y=null}return}let e=Yt(),t=performance.now()-sn<120;for(let[n,r]of[[Ut,Kt],[Wt,Gt]])n&&r&&(n.kind===`webgl2`?n.draw(e):t||(n.draw(e),sn=performance.now()))}U(`live-play`).addEventListener(`change`,e=>{Q=e.target.checked&&Y?{state:Y.start.slice(),frame:0}:null,Q||(e.target.checked=!1)});function ln(e){return`★`.repeat(e)+`☆`.repeat(5-e)}async function un(){let e=U(`result`);if(!J.solved&&!J.gaveUp){e.innerHTML=``;return}let t=await Zt(q.answer),n=q.kind===`edit`?`참고 답 (판정기의 문제 생성기)`:`참고 답 (Claude)`,r=J.solved&&J.chars!==void 0?`<div class="cmp-cell"><div class="cmp-head">내 답</div><div class="big">${J.chars}<small>자</small> · ${J.tokens}<small>토큰</small></div></div>`:`<div class="cmp-cell"><div class="cmp-head">내 답</div><div class="big dim">못 풂</div></div>`,i=J.solved&&J.chars!==void 0?J.chars<t.chars?`참고 답보다 짧아요!`:J.chars===t.chars?`참고 답과 길이가 같아요.`:`참고 답보다 ${J.chars-t.chars}자 길어요.`:``;e.innerHTML=`
    <div class="compare">
      ${r}
      <div class="cmp-cell"><div class="cmp-head">${n}</div><div class="big">${t.chars}<small>자</small> · ${t.tokens}<small>토큰</small></div></div>
    </div>
    <p class="dim small">글자 수는 주석과 남는 공백을 뺀 길이, 토큰 수는 그 줄인 코드를 Anthropic이 공개한 예전 토크나이저로 센 값이에요(지금 모델과 정확히 같지는 않음). ${i}</p>
    <details ${J.gaveUp&&!J.solved?`open`:``}><summary>${n} 코드 보기</summary><pre class="ref">${W(q.answer)}</pre></details>`}function dn(){location.hash=`day=${K}${Bt?`&peek=1`:``}`,q=Ge(K),J=Mt(H,K)??{code:q.start,solved:!1,gaveUp:!1},U(`day-label`).textContent=`${K}일차 · ${Ve(K)}`,U(`prev-day`).disabled=K<=1,U(`next-day`).disabled=K>=Vt,U(`go-today`).disabled=K===G;let e=It(H,G);U(`streak`).textContent=e?`연속 ${e}일`:``;let t=Math.max(0,Re.length-G);U(`meta`).innerHTML=`<span class="cat cat-${q.category}">${le[q.category]}</span> <span class="stars" title="난이도">${ln(q.level)}</span>${J.solved?` <span class="solved">풀었음</span>`:``}${K===G&&t?` <span class="dim small">준비된 문제가 ${t}일치 더 있어요</span>`:``}`,U(`title`).textContent=q.title,U(`text`).innerHTML=q.kind===`edit`?`<p>판정기의 생성기가 낸 문제예요. 지시문은 영어 그대로입니다.</p><blockquote>${W(q.text)}</blockquote><p class="dim small">말한 것 말고는 그대로 두어야 통과해요(크기, 방향, 다른 물체, 카메라).</p>`:Rt(q.text),U(`code`).value=J.code,U(`cheat`).innerHTML=ht(q.kind===`game`),U(`live-count`).textContent=``,mn(),U(`live-play`).checked=!1,Q=null,en(),tn(J.code),fn(),un(),gn()}async function fn(){let e=U(`code`).value,t=await Zt(e);U(`live-count`).textContent=`${t.chars}자 · ${t.tokens}토큰`}var pn=0;U(`code`).addEventListener(`input`,()=>{J.code=U(`code`).value,Nt(H,K,J),clearTimeout(pn),pn=window.setTimeout(()=>{tn(J.code),fn()},150)}),U(`code`).addEventListener(`keydown`,e=>{if(e.key===`Tab`){if(e.preventDefault(),$?.items.length&&!e.shiftKey){hn(0);return}let t=e.target;t.setRangeText(`  `,t.selectionStart,t.selectionEnd,`end`),t.dispatchEvent(new Event(`input`))}else e.key===`Escape`?($=null,U(`chips`).innerHTML=``):e.key===`Enter`&&(e.metaKey||e.ctrlKey)&&(e.preventDefault(),U(`submit`).click())});var $=null;function mn(){let e=U(`code`);e.selectionStart===e.selectionEnd&&($=St(e.value,e.selectionStart,q.kind===`game`),U(`context`).textContent=$.context,U(`chips`).innerHTML=$.items.map((e,t)=>`<button class="chip" data-i="${t}" title="${W(e.doc)}">${W(e.label)}</button>`).join(``)+($.items.length?`<span class="dim small">Tab으로 첫 번째 넣기</span>`:``))}function hn(e){if(!$)return;let t=$.items[e],n=U(`code`);n.setRangeText(t.insert+(t.insert.startsWith(`:`)?` `:``),$.from,n.selectionStart,`end`),n.focus(),n.dispatchEvent(new Event(`input`))}U(`chips`).addEventListener(`mousedown`,e=>e.preventDefault()),U(`chips`).addEventListener(`click`,e=>{let t=e.target.dataset.i;t!==void 0&&hn(Number(t))});for(let e of[`keyup`,`click`])U(`code`).addEventListener(e,t=>{e===`keyup`&&[`Tab`,`Escape`].includes(t.key)||mn()});U(`submit`).addEventListener(`click`,()=>{Z(`채점 중…`);let e=U(`code`).value;setTimeout(async()=>{let t=$e(q,e),n=t.lines.map(e=>`<li>${W(e)}</li>`).join(``);if(t.pass){let t=await Zt(e);(!J.solved||J.chars===void 0||t.chars<J.chars)&&Object.assign(J,t,{solvedAt:new Date().toISOString()}),J.solved=!0,Nt(H,K,J),Z(`통과! 🎉`,`ok`)}else Z(`아직이에요`,`err`);U(`status`).insertAdjacentHTML(`beforeend`,`<ul class="grade">${n}</ul>`);let r=t.pass?[]:t.lines.flatMap(Ot);r.length&&U(`status`).insertAdjacentHTML(`beforeend`,`<div class="hint">${r.map(e=>`<div>${W(e).replace(/`([^`]+)`/g,`<code>$1</code>`)}</div>`).join(``)}</div>`),un();let i=It(H,G);U(`streak`).textContent=i?`연속 ${i}일`:``},20)}),U(`reset`).addEventListener(`click`,()=>{U(`code`).value=q.start,U(`code`).dispatchEvent(new Event(`input`))}),U(`give-up`).addEventListener(`click`,()=>{J.gaveUp=!0,Nt(H,K,J),un()}),U(`prev-day`).addEventListener(`click`,()=>{K>1&&(K--,dn())}),U(`next-day`).addEventListener(`click`,()=>{K<Vt&&(K++,dn())}),U(`go-today`).addEventListener(`click`,()=>{K=Math.max(1,G),dn()});function gn(){let e=V(H);U(`note-list`).innerHTML=e.slice().reverse().map(e=>`
    <li><span class="dim small">${e.day}일차 ${W(e.title)}</span> ${W(e.text)} <button class="link" data-at="${W(e.at)}" title="지우기">×</button></li>`).join(``)||`<li class="dim small">아직 없어요.</li>`;let t=Lt(e),n=new URL(`https://github.com/suitzero/gfl/issues/new`);n.searchParams.set(`title`,`GFL 막힌 곳 모음`),n.searchParams.set(`body`,t.length>6e3?t.slice(0,6e3)+`
…`:t),U(`note-issue`).href=n.toString()}U(`note-add`).addEventListener(`click`,()=>{let e=U(`note-text`).value.trim();e&&(Pt(H,{at:new Date().toISOString(),day:K,problem:q.id,title:q.title,text:e}),U(`note-text`).value=``,gn())}),U(`note-list`).addEventListener(`click`,e=>{let t=e.target.dataset.at;t&&confirm(`이 메모를 지울까요?`)&&(Ft(H,t),gn())}),U(`note-copy`).addEventListener(`click`,async()=>{await navigator.clipboard.writeText(Lt(V(H))),U(`note-copy`).textContent=`복사했어요`,setTimeout(()=>U(`note-copy`).textContent=`마크다운 복사`,1500)}),U(`note-download`).addEventListener(`click`,()=>{let e=document.createElement(`a`);e.href=URL.createObjectURL(new Blob([Lt(V(H))],{type:`text/markdown`})),e.download=`gfl-friction-${He()}.md`,e.click(),URL.revokeObjectURL(e.href)}),dn(),requestAnimationFrame(cn);