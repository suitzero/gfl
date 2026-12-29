import"./modulepreload-polyfill-P2Xu9kJm.js";import{I as e,i as t,p as n}from"./cpuRender-CMtbdLMZ.js";/* empty css              */import{t as r}from"./charCount-DUT-bCEh.js";import{a as i,i as a,l as o,n as s,o as c,s as l,t as u}from"./play-1rEyfKT9.js";var d=[{id:`paddle`,name:`Paddle`,controls:`Left and right arrows move the paddle`,source:`; Paddle: keep the ball up. Left and right move the paddle.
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
  (material :color "yellow" (translate :offset [-.9 .93 0] (box :size [(+ .01 (* .02 (min s 40))) .02 .02]))))`},{id:`dodge`,name:`Dodge`,controls:`Left and right arrows move the green block`,source:`; Dodge: a block falls faster and faster. Left and right move you.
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
  (material :color "red" (translate :offset [.9 .93 0] (box :size [(+ .01 (* .03 (min h 20))) .02 .02]))))`},{id:`flap`,name:`Flap`,controls:`Space or Z flaps`,source:`; Flap: press the action button to flap through the gaps.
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
  (material :color "green" (translate :offset [x (- g 1.3) 0] (box :size [.1 1 .1]))))`},{id:`bounce`,name:`Bounce`,controls:`No buttons: it plays itself`,source:`; Bounce: two balls and a block that move by themselves. No buttons.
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
  (material :color "orange" (translate :offset [a b 0] (box :size [.12 .12 .12]))))`}],f=30;function p(e,i,a){let o=n(a);return{id:e,name:i,kind:`gfl`,source:a,sourceChars:r(a),frameAt(e,n){let r=t(o,{width:e,time:n/f}).color,i=new Uint8ClampedArray(e*e*3);for(let t=0;t<e*e;t++)for(let e=0;e<3;e++)i[t*3+e]=r[t*4+e];return i},frames(e,t){return Array.from({length:t},(t,n)=>this.frameAt(e,n))}}}var m=(e,t,n,r)=>({covers:(r,i)=>(r-e)**2+(i-t)**2<=n*n,color:r}),h=(e,t,n,r,i)=>({covers:(i,a)=>i>=e&&i<=n&&a>=t&&a<=r,color:i});function g(e,t,n,r){return{id:e,name:t,kind:`painted`,frames(e,t){return Array.from({length:t},(t,n)=>this.frameAt(e,n))},frameAt(e,t){let i=1.035;{let a=r(t),o=new Uint8ClampedArray(e*e*3);for(let t=0;t<e;t++)for(let r=0;r<e;r++){let s=[0,0,0];for(let o=0;o<2;o++)for(let c=0;c<2;c++){let l=((r+(c+.5)/2)/e*2-1)*i,u=(1-(t+(o+.5)/2)/e*2)*i,d=n;for(let e of a)e.covers(l,u)&&(d=e.color);s[0]+=d[0],s[1]+=d[1],s[2]+=d[2]}let c=(t*e+r)*3;o[c]=s[0]/4,o[c+1]=s[1]/4,o[c+2]=s[2]/4}return o}}}}var _=`; A pendulum: the bob swings on an arc.
(define (swing) (* .9 (sin (* 2.2 time))))
(union
  (material :color "dark-blue" (plane :normal [0 0 1] :offset 3))
  (material :color "light-gray" (translate :offset [0 .85 0] (box :size [.06 .06 .06])))
  (material :color "yellow" (sphere :radius .14 :center [(* 1.1 (sin (swing))) (- .85 (* 1.1 (cos (swing)))) 0])))`,v=`; A planet circles its sun, and a moon circles the planet.
(define (px) (* .65 (cos (* 1.1 time))))
(define (py) (* .4 (sin (* 1.1 time))))
(union
  (material :color "black" (plane :normal [0 0 1] :offset 3))
  (material :color "orange" (sphere :radius .2))
  (material :color "blue" (sphere :radius .1 :center [(px) (py) 0]))
  (material :color "light-gray" (sphere :radius .05 :center [(+ (px) (* .2 (cos (* 4 time)))) (+ (py) (* .2 (sin (* 4 time)))) 0])))`,y=d.find(e=>e.id===`bounce`),b=(t,n)=>e[t].rgb.map(e=>Math.min(255,Math.round(e*n))),x=.61,S=[p(`pendulum`,`Pendulum (GFL)`,_),p(`orbit`,`Sun, planet, moon (GFL)`,v),g(`sunset`,`Sun going down (painted)`,b(14,x),e=>[m(.1,.75-.004*e,.18,b(10,.9)),h(-2,-2,2,-.35,b(1,x))]),g(`ferris`,`Two cars on a wheel (painted)`,b(12,x),e=>{let t=.05*e;return[h(-.04,-1.1,.04,0,b(5,x)),m(.6*Math.cos(t),.6*Math.sin(t),.13,b(8,.9)),m(-.6*Math.cos(t),-.6*Math.sin(t),.13,b(11,.9))]}),{id:`bounce`,name:`Bounce (cart)`,kind:`cart`,source:y.source,sourceChars:r(y.source),frames(e,t){return u(l(y.source),Array.from({length:t-1},()=>({})),e,`fast`)}}],C=160,w=document.querySelector(`#app`),T=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);w.innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> carts</div>
    <span class="dim">tiny games written in GFL</span>
    <nav><a href="./playground.html">Playground</a><a href="./budget.html">Character budgets</a><a href="https://github.com/suitzero/gfl/blob/main/docs/games.md">Write-up</a></nav>
  </header>
  <main>
    <h1>Tiny games in GFL</h1>
    <p class="lead">A cart is a GFL scene plus two forms: <code>(state ...)</code> names some numbers and <code>(step ...)</code> says how each one changes per frame, reading the buttons. The same buttons always give the same frames, so a cart is exact ground truth for recovering a game from play.</p>
    <div class="picker">${d.map(e=>`<button data-cart="${e.id}">${T(e.name)}</button>`).join(``)}</div>
    <div class="play">
      <div>
        <canvas id="screen" width="${C}" height="${C}" tabindex="0"></canvas>
        <div class="pad">
          <button data-btn="L" aria-label="left">◀</button><button data-btn="R" aria-label="right">▶</button>
          <button data-btn="U" aria-label="up">▲</button><button data-btn="D" aria-label="down">▼</button>
          <button data-btn="A" aria-label="action">A</button>
          <button id="reset">Reset</button><button id="pause">Pause</button>
        </div>
        <div id="info" class="dim"></div>
      </div>
      <div class="src">
        <div class="row"><b id="title"></b> <span id="count" class="dim"></span></div>
        <textarea id="source" spellcheck="false"></textarea>
        <div class="row"><button id="load">Run this cart</button> <span id="error" class="err"></span></div>
      </div>
    </div>
    <h2>Recovered from play</h2>
    <p class="dim">An agent watched each cart played on 3 runs of random buttons (16 seconds each), never reading its source, and wrote the shortest cart it could under each character budget. Below, the hidden cart and the recovered one play side by side on a run of buttons the agent never saw. The error is the mean root mean square pixel error over every frame of 2 such runs, drawn by the reference renderer.</p>
    <div id="inverse" class="dim">Loading…</div>
    <h2>How to spend the frames</h2>
    <p class="dim">The same 1,440 frames (48 seconds) spent three ways: three short random runs, one long random run, or one long run where the agent picks its own buttons, steering what it controls toward the nearest other moving thing. Each way gets the best cart under 800 characters, scored on 2 held-out random runs of 1,440 frames. "Hits" is how much happened while it watched, by the hidden cart's own score.</p>
    <div id="play" class="dim">Loading…</div>
    <h2>Recovered from video</h2>
    <p class="dim">The same agent watched the first 8 seconds of each video, with no buttons, and wrote the shortest cart it could under each budget. Then both play on: after 8 seconds the agent never saw the video, so the recovered cart is predicting it. The errors are for the 8 seconds it watched and the 8 seconds after, against just holding up the last frame it saw.</p>
    <div id="videos" class="dim">Loading…</div>
    <h2>How a cart works</h2>
    <ul class="plain">
      <li><code>(state x 0 v .03)</code>: names and starting values.</li>
      <li><code>(step x (+ x v) v (if (> x .9) (- v) v))</code>: every name's next value, all computed from the current values at once. Names without a rule keep their value.</li>
      <li>In <code>step</code>: buttons <code>L R U D A</code> are 1 while held, <code>f</code> is the frame number, and besides GFL's number operators there are <code>if &lt; &gt; &lt;= &gt;= = and or not</code>.</li>
      <li>After those two forms comes ordinary GFL. Each frame, every state name is defined to its current value before the scene is read. Frames run at 30 per second.</li>
    </ul>
    <p class="dim">Keys: arrows, and Space or Z for the action button. Click the picture first so it gets the keys.</p>
  </main>`;var E=document.querySelector(`#screen`),D=E.getContext(`2d`),O=document.querySelector(`#source`),k=document.querySelector(`#error`),A=document.querySelector(`#info`),j={},M=null,N=[],P=0,F=!1;function I(e,t){try{M=l(e),N=M.start.slice(),P=0,k.textContent=``,document.querySelector(`#title`).textContent=t,document.querySelector(`#count`).textContent=`${r(e)} characters`}catch(e){k.textContent=e.message}}function L(e){let t=d.find(t=>t.id===e);O.value=t.source,document.querySelectorAll(`[data-cart]`).forEach(t=>t.classList.toggle(`on`,t.dataset.cart===e)),I(t.source,`${t.name}: ${t.controls}`),E.focus()}function R(){if(!M)return;let e=s(M,N,P,C,`fast`),t=D.createImageData(C,C);for(let n=0;n<25600;n++)t.data[n*4]=e[n*3],t.data[n*4+1]=e[n*3+1],t.data[n*4+2]=e[n*3+2],t.data[n*4+3]=255;D.putImageData(t,0,0);let n=M.names.map((e,t)=>`${e} ${Math.round(N[t]*100)/100}`).join(` · `);A.textContent=`frame ${P} · ${n}`}var z=0;function B(e){if(requestAnimationFrame(B),!(!M||F||e-z<1e3/30-2)){z=e;try{R(),N=o(M,N,j,P),P++}catch(e){k.textContent=e instanceof c?e.message:String(e),F=!0}}}var V={ArrowLeft:`L`,ArrowRight:`R`,ArrowUp:`U`,ArrowDown:`D`," ":`A`,z:`A`,Z:`A`};E.addEventListener(`keydown`,e=>{let t=V[e.key];t&&(j[t]=!0,e.preventDefault())}),E.addEventListener(`keyup`,e=>{let t=V[e.key];t&&(j[t]=!1,e.preventDefault())}),E.addEventListener(`blur`,()=>i.forEach(e=>j[e]=!1)),document.querySelectorAll(`[data-btn]`).forEach(e=>{let t=e.dataset.btn,n=e=>{j[t]=!0,e.preventDefault()},r=e=>{j[t]=!1,e.preventDefault()};e.addEventListener(`pointerdown`,n),e.addEventListener(`pointerup`,r),e.addEventListener(`pointerleave`,r),e.addEventListener(`pointercancel`,r)}),document.querySelectorAll(`[data-cart]`).forEach(e=>e.addEventListener(`click`,()=>L(e.dataset.cart))),document.querySelector(`#reset`).addEventListener(`click`,()=>{M&&(N=M.start.slice(),P=0,F=!1),E.focus()}),document.querySelector(`#pause`).addEventListener(`click`,e=>{F=!F,e.target.textContent=F?`Play`:`Pause`}),document.querySelector(`#load`).addEventListener(`click`,()=>{I(O.value,`Your cart`),F=!1,E.focus()}),L(d[0].id),requestAnimationFrame(B);var H=96,U=e=>`${(e*100).toFixed(1)}%`;function W(e,t){let n=Math.max(800,e.knownChars+50),r=Math.max(e.backdropOnly,...e.entries.map(e=>e.heldError))*1.15,i=e=>34+e/n*258,a=e=>8+(1-e/r)*118,o=e.entries.filter(e=>!e.carried),s=o.map((e,t)=>`${t?`L`:`M`}${i(e.chars).toFixed(1)},${a(e.heldError).toFixed(1)}`).join(``),c=[0,r/2].map(e=>`<line class="grid" x1="34" x2="292" y1="${a(e)}" y2="${a(e)}"/><text class="tick" x="30" y="${a(e)+4}" text-anchor="end">${(e*100).toFixed(0)}%</text>`).join(``),l=[0,200,400,600,800].map(e=>`<text class="tick" x="${i(e)}" y="142" text-anchor="middle">${e}</text>`).join(``),u=o.map(e=>`<circle class="dot${e.budget===t?` sel`:``}" cx="${i(e.chars)}" cy="${a(e.heldError)}" r="${e.budget===t?5:3.5}"><title>${e.chars} characters, error ${U(e.heldError)}</title></circle>`).join(``);return`<svg viewBox="0 0 300 150" class="mini" role="img" aria-label="Held-out error against characters">${c}${l}
    <line class="known" x1="${i(e.knownChars)}" x2="${i(e.knownChars)}" y1="8" y2="126"><title>hidden cart: ${e.knownChars} characters, error 0</title></line>
    <text class="tick" x="${i(e.knownChars)+3}" y="18">hidden ${e.knownChars}</text>
    <path class="line" d="${s}"/>${u}</svg>`}function G(e){let t=document.querySelector(`#inverse`);t.classList.remove(`dim`),t.innerHTML=e.carts.map(e=>`<div class="inv" data-id="${e.id}">
      <div class="inv-head"><b>${T(e.name)}</b> <span class="dim">hidden cart ${e.knownChars} characters · ${e.objects} objects seen · backdrop alone ${U(e.backdropOnly)}</span></div>
      <div class="inv-body">
        <div class="pair"><figure><canvas class="hid" width="${H}" height="${H}"></canvas><figcaption>hidden</figcaption></figure>
          <figure><canvas class="rec" width="${H}" height="${H}"></canvas><figcaption class="cap">recovered</figcaption></figure></div>
        <div class="chart"></div>
      </div>
      <div class="picker budgets">${e.entries.map(e=>`<button data-b="${e.budget}">≤ ${e.budget}</button>`).join(``)}</div>
      <pre class="wrap code"></pre>
    </div>`).join(``);let n=a(e.settings.frames,e.settings.heldSeeds[0]),r=[];e.carts.forEach(e=>{let n=t.querySelector(`.inv[data-id="${e.id}"]`),i=d.find(t=>t.id===e.id),a={hidden:l(i.source),rec:null,hs:[],rs:[],frame:0,el:n},o=t=>{let r=e.entries.find(e=>e.budget===t);a.rec=l(r.source),a.hs=a.hidden.start.slice(),a.rs=a.rec.start.slice(),a.frame=0,n.querySelector(`.chart`).innerHTML=W(e,t),n.querySelector(`.cap`).textContent=`recovered: ${r.chars} ch, error ${U(r.heldError)}`,n.querySelector(`.code`).textContent=r.source,n.querySelectorAll(`[data-b]`).forEach(e=>e.classList.toggle(`on`,Number(e.dataset.b)===t))};n.querySelectorAll(`[data-b]`).forEach(e=>e.addEventListener(`click`,()=>o(Number(e.dataset.b)))),o(e.entries[e.entries.length-1].budget),r.push(a)});let i=(e,t)=>{let n=e.getContext(`2d`),r=n.createImageData(H,H);for(let e=0;e<9216;e++)r.data[e*4]=t[e*3],r.data[e*4+1]=t[e*3+1],r.data[e*4+2]=t[e*3+2],r.data[e*4+3]=255;n.putImageData(r,0,0)},c=0,u=e=>{if(requestAnimationFrame(u),!(e-c<1e3/30-2)){c=e;for(let e of r)e.rec&&(e.frame>=n.length&&(e.frame=0,e.hs=e.hidden.start.slice(),e.rs=e.rec.start.slice()),i(e.el.querySelector(`.hid`),s(e.hidden,e.hs,e.frame,H,`fast`)),i(e.el.querySelector(`.rec`),s(e.rec,e.rs,e.frame,H,`fast`)),e.hs=o(e.hidden,e.hs,n[e.frame],e.frame),e.rs=o(e.rec,e.rs,n[e.frame],e.frame),e.frame++)}};requestAnimationFrame(u)}fetch(`./games/inverse.json`).then(e=>e.ok?e.json():Promise.reject(Error(String(e.status)))).then(G).catch(()=>document.querySelector(`#inverse`).textContent=`No recovered carts published yet.`);var K=64;function q(e,t){let n=Math.max(e.freezeError,...e.entries.map(e=>Math.max(e.seenError,e.futureError)))*1.15,r=e=>34+e/800*258,i=e=>8+(1-e/n)*118,a=e.entries.filter(e=>!e.carried),o=(e,t)=>`<path class="${t}" d="${a.map((t,n)=>`${n?`L`:`M`}${r(t.chars).toFixed(1)},${i(t[e]).toFixed(1)}`).join(``)}"/>`,s=a.map(e=>`<circle class="dot${e.budget===t?` sel`:``}" cx="${r(e.chars)}" cy="${i(e.futureError)}" r="${e.budget===t?5:3.5}"><title>${e.chars} characters: watched ${U(e.seenError)}, after ${U(e.futureError)}</title></circle>`).join(``),c=[0,200,400,600,800].map(e=>`<text class="tick" x="${r(e)}" y="142" text-anchor="middle">${e}</text>`).join(``),l=[0,n/2].map(e=>`<line class="grid" x1="34" x2="292" y1="${i(e)}" y2="${i(e)}"/><text class="tick" x="30" y="${i(e)+4}" text-anchor="end">${(e*100).toFixed(0)}%</text>`).join(``),u=e.sourceChars?`<line class="known" x1="${r(e.sourceChars)}" x2="${r(e.sourceChars)}" y1="8" y2="126"/><text class="tick" x="${r(e.sourceChars)+3}" y="18">source ${e.sourceChars}</text>`:``;return`<svg viewBox="0 0 300 150" class="mini" role="img" aria-label="Error against characters, watched and after">${l}${c}
    <line class="freeze" x1="34" x2="292" y1="${i(e.freezeError)}" y2="${i(e.freezeError)}"><title>holding up the last frame: ${U(e.freezeError)} after</title></line>
    ${u}${o(`seenError`,`line seen`)}${o(`futureError`,`line`)}${s}</svg>
    <div class="legend"><span class="sw seen"></span>watched <span class="sw after"></span>after <span class="sw freeze"></span>last frame held</div>`}function J(e){let t=document.querySelector(`#videos`);t.classList.remove(`dim`);let n=e.settings.watched+e.settings.future;t.innerHTML=e.videos.map(e=>`<div class="inv" data-vid="${e.id}">
      <div class="inv-head"><b>${T(e.name)}</b> <span class="dim">${e.sourceChars?`made by ${e.sourceChars} characters · `:`painted, not made by GFL · `}${e.objects} objects seen · last frame held: ${U(e.freezeError)} after</span></div>
      <div class="inv-body">
        <div class="pair"><figure><canvas class="hid" width="${K}" height="${K}"></canvas><figcaption class="when">video</figcaption></figure>
          <figure><canvas class="rec" width="${K}" height="${K}"></canvas><figcaption class="cap">recovered</figcaption></figure></div>
        <div class="chart"></div>
      </div>
      <div class="picker budgets">${e.entries.map(e=>`<button data-b="${e.budget}">≤ ${e.budget}</button>`).join(``)}</div>
      <pre class="wrap code"></pre>
    </div>`).join(``);let r=[];e.videos.forEach(e=>{let n=t.querySelector(`.inv[data-vid="${e.id}"]`),i=S.find(t=>t.id===e.id),a=i.kind===`cart`&&i.source?l(i.source):null,o={video:i,hiddenCart:a,hs:a?a.start.slice():[],rec:null,rs:[],frame:0,el:n},s=t=>{let r=e.entries.find(e=>e.budget===t);o.rec=l(r.source),o.rs=o.rec.start.slice(),o.hs=a?a.start.slice():[],o.frame=0,n.querySelector(`.chart`).innerHTML=q(e,t),n.querySelector(`.cap`).textContent=`recovered: ${r.chars} ch, ${U(r.seenError)} / ${U(r.futureError)}`,n.querySelector(`.code`).textContent=r.source,n.querySelectorAll(`[data-b]`).forEach(e=>e.classList.toggle(`on`,Number(e.dataset.b)===t))};n.querySelectorAll(`[data-b]`).forEach(e=>e.addEventListener(`click`,()=>s(Number(e.dataset.b)))),s(e.entries[e.entries.length-1].budget),r.push(o)});let i=(e,t)=>{let n=e.getContext(`2d`),r=n.createImageData(K,K);for(let e=0;e<4096;e++)r.data[e*4]=t[e*3],r.data[e*4+1]=t[e*3+1],r.data[e*4+2]=t[e*3+2],r.data[e*4+3]=255;n.putImageData(r,0,0)},a=0,c=t=>{if(requestAnimationFrame(c),!(t-a<1e3/30-2)){a=t;for(let t of r){if(!t.rec)continue;t.frame>=n&&(t.frame=0,t.rs=t.rec.start.slice(),t.hiddenCart&&(t.hs=t.hiddenCart.start.slice()));let r=t.hiddenCart?s(t.hiddenCart,t.hs,t.frame,K,`fast`):t.video.frameAt(K,t.frame);i(t.el.querySelector(`.hid`),r),i(t.el.querySelector(`.rec`),s(t.rec,t.rs,t.frame,K,`fast`)),t.el.querySelector(`.when`).textContent=t.frame<e.settings.watched?`video · watched`:`video · never seen`,t.hiddenCart&&(t.hs=o(t.hiddenCart,t.hs,{},t.frame)),t.rs=o(t.rec,t.rs,{},t.frame),t.frame++}}};requestAnimationFrame(c)}var Y={"random-short":`3 short random runs`,"random-long":`1 long random run`,seek:`1 long run, its own buttons`};function X(e){let t=document.querySelector(`#play`);t.classList.remove(`dim`),t.innerHTML=`<table class="play">${`<tr><th>cart</th>${(e.carts[0]?.results.map(e=>e.strategy)??[]).map(e=>`<th>${T(Y[e]??e)}</th>`).join(``)}</tr>`}${e.carts.map(e=>{let t=Math.min(...e.results.map(e=>e.heldError));return`<tr><td>${T(e.name)}</td>${e.results.map(e=>`<td class="${e.heldError===t?`best`:``}" title="${e.chars} characters: ${T(e.rules.join(` `))}">${U(e.heldError)}${e.hits===null?``:` <span class="dim">· ${e.hits} hits</span>`}</td>`).join(``)}</tr>`}).join(``)}</table>`}fetch(`./games/play.json`).then(e=>e.ok?e.json():Promise.reject(Error(String(e.status)))).then(X).catch(()=>document.querySelector(`#play`).textContent=`No comparison published yet.`),fetch(`./games/video.json`).then(e=>e.ok?e.json():Promise.reject(Error(String(e.status)))).then(J).catch(()=>document.querySelector(`#videos`).textContent=`No recovered videos published yet.`);