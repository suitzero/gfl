import"./modulepreload-polyfill-P2Xu9kJm.js";import{C as e,E as t,d as n,i as r,w as i,x as a}from"./cpuRender-BR0Ed0ym.js";import{i as o,r as s,s as c}from"./photoSearch-BcSu70Tv.js";/* empty css              */import{t as l}from"./charCount-DRfybq1F.js";var u=[{id:`paddle`,name:`Paddle`,controls:`Left and right arrows move the paddle`,source:`; Paddle: keep the ball up. Left and right move the paddle.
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
  (material :color "orange" (translate :offset [a b 0] (box :size [.12 .12 .12]))))`}],d=[`L`,`R`,`U`,`D`,`A`],f=new Set([...d,`f`,`time`,`if`,`and`,`or`,`not`,...Object.keys(e)]),p=class extends Error{};function m(e){switch(e.kind){case`number`:return String(e.value);case`string`:return`"${e.value}"`;case`keyword`:return`:${e.value}`;case`symbol`:return e.value;case`list`:return`${e.open}${e.items.map(m).join(` `)}${e.open===`(`?`)`:`]`}`}}var h=e=>e.kind===`list`&&e.items[0]?.kind===`symbol`?e.items[0].value:null;function g(e,t){let n=e.items.slice(1);if(n.length%2)throw new p(`(${t} ...) takes name value pairs`);let r=[];for(let e=0;e<n.length;e+=2){let i=n[e];if(i.kind!==`symbol`)throw new p(`In (${t} ...), expected a name, got ${m(i)}`);if(f.has(i.value))throw new p(`'${i.value}' is reserved in carts`);r.push([i.value,n[e+1]])}return r}function _(e){let n=t(e),r=null,i=null,a=0;for(;a<n.length;a++){let e=h(n[a]);if(e===`state`&&!r)r=n[a];else if(e===`step`&&!i)i=n[a];else break}if(!r)throw new p(`A cart starts with (state name value ...)`);let o=g(r,`state`),s=o.map(([e])=>e);if(new Set(s).size!==s.length)throw new p(`A state name appears twice`);let c=o.map(([e,t])=>{if(t.kind!==`number`)throw new p(`Starting value of '${e}' must be a number`);return t.value}),l=s.map(()=>null);for(let[e,t]of i?g(i,`step`):[]){let n=s.indexOf(e);if(n<0)throw new p(`(step ...) sets '${e}', which is not in (state ...)`);if(l[n])throw new p(`(step ...) sets '${e}' twice`);l[n]=t}let u=n.slice(a);if(!u.length)throw new p(`A cart needs a picture after (state ...) and (step ...)`);let d={source:e,names:s,start:c,next:l,picture:u.map(m).join(`
`)};return x(d,c,{},0),d}var v=e=>+!!e,y={"<":([e,t])=>v(e<t),">":([e,t])=>v(e>t),"<=":([e,t])=>v(e<=t),">=":([e,t])=>v(e>=t),"=":([e,t])=>v(e===t),and:e=>v(e.every(e=>e!==0)),or:e=>v(e.some(e=>e!==0)),not:([e])=>v(e===0)};function b(t,n){switch(t.kind){case`number`:return t.value;case`symbol`:{let r=n.get(t.value)??e[t.value];if(r===void 0)throw new p(`Unknown name '${t.value}' in (step ...)`);return r}case`list`:{let e=h(t);if(!e||t.open!==`(`)throw new p(`Expected (operator ...), got ${m(t)}`);let r=t.items.slice(1);if(e===`if`){if(r.length!==3)throw new p(`(if c a b) takes 3 arguments`);return b(r[0],n)===0?b(r[2],n):b(r[1],n)}let a=r.map(e=>b(e,n));if(y[e])return y[e](a);let o=i[e];if(!o)throw new p(`Unknown operator '${e}' in (step ...)`);if(a.length<o.arity[0]||a.length>o.arity[1])throw new p(`'${e}' got ${a.length} argument(s)`);return o.eval(a)}default:throw new p(`Unexpected ${m(t)} in (step ...)`)}}function x(e,t,n,r){let i=new Map;e.names.forEach((e,n)=>i.set(e,t[n]));for(let e of d)i.set(e,+!!n[e]);return i.set(`f`,r),e.next.map((n,a)=>{if(!n)return t[a];let o=b(n,i);if(!Number.isFinite(o))throw new p(`'${e.names[a]}' became ${o} at frame ${r}`);return o})}function ee(e,t,n){return`${e.names.map((e,n)=>`(define ${e} ${t[n]})`).join(`
`)}\n(define f ${n})\n${e.picture}`}function te(e,t){let n=[e.start.slice()];for(let r=0;r<t.length;r++)n.push(x(e,n[r],t[r],r));return n}function S(e,t,i,a,l=`reference`){let u=n(ee(e,t,i));if(l===`fast`)try{return o(c(u),a).rgb}catch(e){if(!(e instanceof s))throw e}let d=r(u,{width:a,time:i/30}).color,f=new Uint8ClampedArray(a*a*3);for(let e=0;e<a*a;e++)for(let t=0;t<3;t++)f[e*3+t]=d[e*4+t];return f}function ne(e,t,n,r=`reference`){return te(e,t).map((t,i)=>S(e,t,i,n,r))}function C(e,t,n=[`L`,`R`,`A`]){let r=t>>>0||1,i=()=>(r=Math.imul(r,1664525)+1013904223>>>0)/2**32,a=[],o={};for(let t=0;t<e;t++){if(t%6==0){o={};for(let e of n)i()<.35&&(o[e]=!0);o.L&&o.R&&delete o[i()<.5?`L`:`R`]}a.push({...o})}return a}var re=30;function w(e,t,i){let a=n(i);return{id:e,name:t,kind:`gfl`,source:i,sourceChars:l(i),frameAt(e,t){let n=r(a,{width:e,time:t/re}).color,i=new Uint8ClampedArray(e*e*3);for(let t=0;t<e*e;t++)for(let e=0;e<3;e++)i[t*3+e]=n[t*4+e];return i},frames(e,t){return Array.from({length:t},(t,n)=>this.frameAt(e,n))}}}var T=(e,t,n,r)=>({covers:(r,i)=>(r-e)**2+(i-t)**2<=n*n,color:r}),E=(e,t,n,r,i)=>({covers:(i,a)=>i>=e&&i<=n&&a>=t&&a<=r,color:i});function D(e,t,n,r){return{id:e,name:t,kind:`painted`,frames(e,t){return Array.from({length:t},(t,n)=>this.frameAt(e,n))},frameAt(e,t){let i=1.035;{let a=r(t),o=new Uint8ClampedArray(e*e*3);for(let t=0;t<e;t++)for(let r=0;r<e;r++){let s=[0,0,0];for(let o=0;o<2;o++)for(let c=0;c<2;c++){let l=((r+(c+.5)/2)/e*2-1)*i,u=(1-(t+(o+.5)/2)/e*2)*i,d=n;for(let e of a)e.covers(l,u)&&(d=e.color);s[0]+=d[0],s[1]+=d[1],s[2]+=d[2]}let c=(t*e+r)*3;o[c]=s[0]/4,o[c+1]=s[1]/4,o[c+2]=s[2]/4}return o}}}}var O=`; A pendulum: the bob swings on an arc.
(define (swing) (* .9 (sin (* 2.2 time))))
(union
  (material :color "dark-blue" (plane :normal [0 0 1] :offset 3))
  (material :color "light-gray" (translate :offset [0 .85 0] (box :size [.06 .06 .06])))
  (material :color "yellow" (sphere :radius .14 :center [(* 1.1 (sin (swing))) (- .85 (* 1.1 (cos (swing)))) 0])))`,k=`; A planet circles its sun, and a moon circles the planet.
(define (px) (* .65 (cos (* 1.1 time))))
(define (py) (* .4 (sin (* 1.1 time))))
(union
  (material :color "black" (plane :normal [0 0 1] :offset 3))
  (material :color "orange" (sphere :radius .2))
  (material :color "blue" (sphere :radius .1 :center [(px) (py) 0]))
  (material :color "light-gray" (sphere :radius .05 :center [(+ (px) (* .2 (cos (* 4 time)))) (+ (py) (* .2 (sin (* 4 time)))) 0])))`,A=u.find(e=>e.id===`bounce`),j=(e,t)=>a[e].rgb.map(e=>Math.min(255,Math.round(e*t))),M=.61,ie=[w(`pendulum`,`Pendulum (GFL)`,O),w(`orbit`,`Sun, planet, moon (GFL)`,k),D(`sunset`,`Sun going down (painted)`,j(14,M),e=>[T(.1,.75-.004*e,.18,j(10,.9)),E(-2,-2,2,-.35,j(1,M))]),D(`ferris`,`Two cars on a wheel (painted)`,j(12,M),e=>{let t=.05*e;return[E(-.04,-1.1,.04,0,j(5,M)),T(.6*Math.cos(t),.6*Math.sin(t),.13,j(8,.9)),T(-.6*Math.cos(t),-.6*Math.sin(t),.13,j(11,.9))]}),{id:`bounce`,name:`Bounce (cart)`,kind:`cart`,source:A.source,sourceChars:l(A.source),frames(e,t){return ne(_(A.source),Array.from({length:t-1},()=>({})),e,`fast`)}}],N=160,ae=document.querySelector(`#app`),P=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);ae.innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> carts</div>
    <span class="dim">tiny games written in GFL</span>
    <nav><a href="./playground.html">Playground</a><a href="./budget.html">Character budgets</a><a href="https://github.com/suitzero/gfl/blob/main/docs/games.md">Write-up</a></nav>
  </header>
  <main>
    <h1>Tiny games in GFL</h1>
    <p class="lead">A cart is a GFL scene plus two forms: <code>(state ...)</code> names some numbers and <code>(step ...)</code> says how each one changes per frame, reading the buttons. The same buttons always give the same frames, so a cart is exact ground truth for recovering a game from play.</p>
    <div class="picker">${u.map(e=>`<button data-cart="${e.id}">${P(e.name)}</button>`).join(``)}</div>
    <div class="play">
      <div>
        <canvas id="screen" width="${N}" height="${N}" tabindex="0"></canvas>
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
  </main>`;var F=document.querySelector(`#screen`),I=F.getContext(`2d`),L=document.querySelector(`#source`),R=document.querySelector(`#error`),oe=document.querySelector(`#info`),z={},B=null,V=[],H=0,U=!1;function W(e,t){try{B=_(e),V=B.start.slice(),H=0,R.textContent=``,document.querySelector(`#title`).textContent=t,document.querySelector(`#count`).textContent=`${l(e)} characters`}catch(e){R.textContent=e.message}}function G(e){let t=u.find(t=>t.id===e);L.value=t.source,document.querySelectorAll(`[data-cart]`).forEach(t=>t.classList.toggle(`on`,t.dataset.cart===e)),W(t.source,`${t.name}: ${t.controls}`),F.focus()}function K(){if(!B)return;let e=S(B,V,H,N,`fast`),t=I.createImageData(N,N);for(let n=0;n<25600;n++)t.data[n*4]=e[n*3],t.data[n*4+1]=e[n*3+1],t.data[n*4+2]=e[n*3+2],t.data[n*4+3]=255;I.putImageData(t,0,0);let n=B.names.map((e,t)=>`${e} ${Math.round(V[t]*100)/100}`).join(` · `);oe.textContent=`frame ${H} · ${n}`}var q=0;function J(e){if(requestAnimationFrame(J),!(!B||U||e-q<1e3/30-2)){q=e;try{K(),V=x(B,V,z,H),H++}catch(e){R.textContent=e instanceof p?e.message:String(e),U=!0}}}var Y={ArrowLeft:`L`,ArrowRight:`R`,ArrowUp:`U`,ArrowDown:`D`," ":`A`,z:`A`,Z:`A`};F.addEventListener(`keydown`,e=>{let t=Y[e.key];t&&(z[t]=!0,e.preventDefault())}),F.addEventListener(`keyup`,e=>{let t=Y[e.key];t&&(z[t]=!1,e.preventDefault())}),F.addEventListener(`blur`,()=>d.forEach(e=>z[e]=!1)),document.querySelectorAll(`[data-btn]`).forEach(e=>{let t=e.dataset.btn,n=e=>{z[t]=!0,e.preventDefault()},r=e=>{z[t]=!1,e.preventDefault()};e.addEventListener(`pointerdown`,n),e.addEventListener(`pointerup`,r),e.addEventListener(`pointerleave`,r),e.addEventListener(`pointercancel`,r)}),document.querySelectorAll(`[data-cart]`).forEach(e=>e.addEventListener(`click`,()=>G(e.dataset.cart))),document.querySelector(`#reset`).addEventListener(`click`,()=>{B&&(V=B.start.slice(),H=0,U=!1),F.focus()}),document.querySelector(`#pause`).addEventListener(`click`,e=>{U=!U,e.target.textContent=U?`Play`:`Pause`}),document.querySelector(`#load`).addEventListener(`click`,()=>{W(L.value,`Your cart`),U=!1,F.focus()}),G(u[0].id),requestAnimationFrame(J);var X=96,Z=e=>`${(e*100).toFixed(1)}%`;function se(e,t){let n=Math.max(800,e.knownChars+50),r=Math.max(e.backdropOnly,...e.entries.map(e=>e.heldError))*1.15,i=e=>34+e/n*258,a=e=>8+(1-e/r)*118,o=e.entries.filter(e=>!e.carried),s=o.map((e,t)=>`${t?`L`:`M`}${i(e.chars).toFixed(1)},${a(e.heldError).toFixed(1)}`).join(``),c=[0,r/2].map(e=>`<line class="grid" x1="34" x2="292" y1="${a(e)}" y2="${a(e)}"/><text class="tick" x="30" y="${a(e)+4}" text-anchor="end">${(e*100).toFixed(0)}%</text>`).join(``),l=[0,200,400,600,800].map(e=>`<text class="tick" x="${i(e)}" y="142" text-anchor="middle">${e}</text>`).join(``),u=o.map(e=>`<circle class="dot${e.budget===t?` sel`:``}" cx="${i(e.chars)}" cy="${a(e.heldError)}" r="${e.budget===t?5:3.5}"><title>${e.chars} characters, error ${Z(e.heldError)}</title></circle>`).join(``);return`<svg viewBox="0 0 300 150" class="mini" role="img" aria-label="Held-out error against characters">${c}${l}
    <line class="known" x1="${i(e.knownChars)}" x2="${i(e.knownChars)}" y1="8" y2="126"><title>hidden cart: ${e.knownChars} characters, error 0</title></line>
    <text class="tick" x="${i(e.knownChars)+3}" y="18">hidden ${e.knownChars}</text>
    <path class="line" d="${s}"/>${u}</svg>`}function ce(e){let t=document.querySelector(`#inverse`);t.classList.remove(`dim`),t.innerHTML=e.carts.map(e=>`<div class="inv" data-id="${e.id}">
      <div class="inv-head"><b>${P(e.name)}</b> <span class="dim">hidden cart ${e.knownChars} characters · ${e.objects} objects seen · backdrop alone ${Z(e.backdropOnly)}</span></div>
      <div class="inv-body">
        <div class="pair"><figure><canvas class="hid" width="${X}" height="${X}"></canvas><figcaption>hidden</figcaption></figure>
          <figure><canvas class="rec" width="${X}" height="${X}"></canvas><figcaption class="cap">recovered</figcaption></figure></div>
        <div class="chart"></div>
      </div>
      <div class="picker budgets">${e.entries.map(e=>`<button data-b="${e.budget}">≤ ${e.budget}</button>`).join(``)}</div>
      <pre class="wrap code"></pre>
    </div>`).join(``);let n=C(e.settings.frames,e.settings.heldSeeds[0]),r=[];e.carts.forEach(e=>{let n=t.querySelector(`.inv[data-id="${e.id}"]`),i={hidden:_(u.find(t=>t.id===e.id).source),rec:null,hs:[],rs:[],frame:0,el:n},a=t=>{let r=e.entries.find(e=>e.budget===t);i.rec=_(r.source),i.hs=i.hidden.start.slice(),i.rs=i.rec.start.slice(),i.frame=0,n.querySelector(`.chart`).innerHTML=se(e,t),n.querySelector(`.cap`).textContent=`recovered: ${r.chars} ch, error ${Z(r.heldError)}`,n.querySelector(`.code`).textContent=r.source,n.querySelectorAll(`[data-b]`).forEach(e=>e.classList.toggle(`on`,Number(e.dataset.b)===t))};n.querySelectorAll(`[data-b]`).forEach(e=>e.addEventListener(`click`,()=>a(Number(e.dataset.b)))),a(e.entries[e.entries.length-1].budget),r.push(i)});let i=(e,t)=>{let n=e.getContext(`2d`),r=n.createImageData(X,X);for(let e=0;e<9216;e++)r.data[e*4]=t[e*3],r.data[e*4+1]=t[e*3+1],r.data[e*4+2]=t[e*3+2],r.data[e*4+3]=255;n.putImageData(r,0,0)},a=0,o=e=>{if(requestAnimationFrame(o),!(e-a<1e3/30-2)){a=e;for(let e of r)e.rec&&(e.frame>=n.length&&(e.frame=0,e.hs=e.hidden.start.slice(),e.rs=e.rec.start.slice()),i(e.el.querySelector(`.hid`),S(e.hidden,e.hs,e.frame,X,`fast`)),i(e.el.querySelector(`.rec`),S(e.rec,e.rs,e.frame,X,`fast`)),e.hs=x(e.hidden,e.hs,n[e.frame],e.frame),e.rs=x(e.rec,e.rs,n[e.frame],e.frame),e.frame++)}};requestAnimationFrame(o)}fetch(`./games/inverse.json`).then(e=>e.ok?e.json():Promise.reject(Error(String(e.status)))).then(ce).catch(()=>document.querySelector(`#inverse`).textContent=`No recovered carts published yet.`);var Q=64;function le(e,t){let n=Math.max(e.freezeError,...e.entries.map(e=>Math.max(e.seenError,e.futureError)))*1.15,r=e=>34+e/800*258,i=e=>8+(1-e/n)*118,a=e.entries.filter(e=>!e.carried),o=(e,t)=>`<path class="${t}" d="${a.map((t,n)=>`${n?`L`:`M`}${r(t.chars).toFixed(1)},${i(t[e]).toFixed(1)}`).join(``)}"/>`,s=a.map(e=>`<circle class="dot${e.budget===t?` sel`:``}" cx="${r(e.chars)}" cy="${i(e.futureError)}" r="${e.budget===t?5:3.5}"><title>${e.chars} characters: watched ${Z(e.seenError)}, after ${Z(e.futureError)}</title></circle>`).join(``),c=[0,200,400,600,800].map(e=>`<text class="tick" x="${r(e)}" y="142" text-anchor="middle">${e}</text>`).join(``),l=[0,n/2].map(e=>`<line class="grid" x1="34" x2="292" y1="${i(e)}" y2="${i(e)}"/><text class="tick" x="30" y="${i(e)+4}" text-anchor="end">${(e*100).toFixed(0)}%</text>`).join(``),u=e.sourceChars?`<line class="known" x1="${r(e.sourceChars)}" x2="${r(e.sourceChars)}" y1="8" y2="126"/><text class="tick" x="${r(e.sourceChars)+3}" y="18">source ${e.sourceChars}</text>`:``;return`<svg viewBox="0 0 300 150" class="mini" role="img" aria-label="Error against characters, watched and after">${l}${c}
    <line class="freeze" x1="34" x2="292" y1="${i(e.freezeError)}" y2="${i(e.freezeError)}"><title>holding up the last frame: ${Z(e.freezeError)} after</title></line>
    ${u}${o(`seenError`,`line seen`)}${o(`futureError`,`line`)}${s}</svg>
    <div class="legend"><span class="sw seen"></span>watched <span class="sw after"></span>after <span class="sw freeze"></span>last frame held</div>`}function $(e){let t=document.querySelector(`#videos`);t.classList.remove(`dim`);let n=e.settings.watched+e.settings.future;t.innerHTML=e.videos.map(e=>`<div class="inv" data-vid="${e.id}">
      <div class="inv-head"><b>${P(e.name)}</b> <span class="dim">${e.sourceChars?`made by ${e.sourceChars} characters · `:`painted, not made by GFL · `}${e.objects} objects seen · last frame held: ${Z(e.freezeError)} after</span></div>
      <div class="inv-body">
        <div class="pair"><figure><canvas class="hid" width="${Q}" height="${Q}"></canvas><figcaption class="when">video</figcaption></figure>
          <figure><canvas class="rec" width="${Q}" height="${Q}"></canvas><figcaption class="cap">recovered</figcaption></figure></div>
        <div class="chart"></div>
      </div>
      <div class="picker budgets">${e.entries.map(e=>`<button data-b="${e.budget}">≤ ${e.budget}</button>`).join(``)}</div>
      <pre class="wrap code"></pre>
    </div>`).join(``);let r=[];e.videos.forEach(e=>{let n=t.querySelector(`.inv[data-vid="${e.id}"]`),i=ie.find(t=>t.id===e.id),a=i.kind===`cart`&&i.source?_(i.source):null,o={video:i,hiddenCart:a,hs:a?a.start.slice():[],rec:null,rs:[],frame:0,el:n},s=t=>{let r=e.entries.find(e=>e.budget===t);o.rec=_(r.source),o.rs=o.rec.start.slice(),o.hs=a?a.start.slice():[],o.frame=0,n.querySelector(`.chart`).innerHTML=le(e,t),n.querySelector(`.cap`).textContent=`recovered: ${r.chars} ch, ${Z(r.seenError)} / ${Z(r.futureError)}`,n.querySelector(`.code`).textContent=r.source,n.querySelectorAll(`[data-b]`).forEach(e=>e.classList.toggle(`on`,Number(e.dataset.b)===t))};n.querySelectorAll(`[data-b]`).forEach(e=>e.addEventListener(`click`,()=>s(Number(e.dataset.b)))),s(e.entries[e.entries.length-1].budget),r.push(o)});let i=(e,t)=>{let n=e.getContext(`2d`),r=n.createImageData(Q,Q);for(let e=0;e<4096;e++)r.data[e*4]=t[e*3],r.data[e*4+1]=t[e*3+1],r.data[e*4+2]=t[e*3+2],r.data[e*4+3]=255;n.putImageData(r,0,0)},a=0,o=t=>{if(requestAnimationFrame(o),!(t-a<1e3/30-2)){a=t;for(let t of r){if(!t.rec)continue;t.frame>=n&&(t.frame=0,t.rs=t.rec.start.slice(),t.hiddenCart&&(t.hs=t.hiddenCart.start.slice()));let r=t.hiddenCart?S(t.hiddenCart,t.hs,t.frame,Q,`fast`):t.video.frameAt(Q,t.frame);i(t.el.querySelector(`.hid`),r),i(t.el.querySelector(`.rec`),S(t.rec,t.rs,t.frame,Q,`fast`)),t.el.querySelector(`.when`).textContent=t.frame<e.settings.watched?`video · watched`:`video · never seen`,t.hiddenCart&&(t.hs=x(t.hiddenCart,t.hs,{},t.frame)),t.rs=x(t.rec,t.rs,{},t.frame),t.frame++}}};requestAnimationFrame(o)}fetch(`./games/video.json`).then(e=>e.ok?e.json():Promise.reject(Error(String(e.status)))).then($).catch(()=>document.querySelector(`#videos`).textContent=`No recovered videos published yet.`);