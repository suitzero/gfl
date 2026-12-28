import"./modulepreload-polyfill-P2Xu9kJm.js";import{C as e,E as t,d as n,i as r,w as i}from"./cpuRender-BR0Ed0ym.js";import{i as a,r as o,s}from"./photoSearch-BcSu70Tv.js";/* empty css              */import{t as c}from"./charCount-DRfybq1F.js";var l=[{id:`paddle`,name:`Paddle`,controls:`Left and right arrows move the paddle`,source:`; Paddle: keep the ball up. Left and right move the paddle.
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
  (material :color "orange" (translate :offset [a b 0] (box :size [.12 .12 .12]))))`}],u=[`L`,`R`,`U`,`D`,`A`],d=new Set([...u,`f`,`time`,`if`,`and`,`or`,`not`,...Object.keys(e)]),f=class extends Error{};function p(e){switch(e.kind){case`number`:return String(e.value);case`string`:return`"${e.value}"`;case`keyword`:return`:${e.value}`;case`symbol`:return e.value;case`list`:return`${e.open}${e.items.map(p).join(` `)}${e.open===`(`?`)`:`]`}`}}var m=e=>e.kind===`list`&&e.items[0]?.kind===`symbol`?e.items[0].value:null;function h(e,t){let n=e.items.slice(1);if(n.length%2)throw new f(`(${t} ...) takes name value pairs`);let r=[];for(let e=0;e<n.length;e+=2){let i=n[e];if(i.kind!==`symbol`)throw new f(`In (${t} ...), expected a name, got ${p(i)}`);if(d.has(i.value))throw new f(`'${i.value}' is reserved in carts`);r.push([i.value,n[e+1]])}return r}function g(e){let n=t(e),r=null,i=null,a=0;for(;a<n.length;a++){let e=m(n[a]);if(e===`state`&&!r)r=n[a];else if(e===`step`&&!i)i=n[a];else break}if(!r)throw new f(`A cart starts with (state name value ...)`);let o=h(r,`state`),s=o.map(([e])=>e);if(new Set(s).size!==s.length)throw new f(`A state name appears twice`);let c=o.map(([e,t])=>{if(t.kind!==`number`)throw new f(`Starting value of '${e}' must be a number`);return t.value}),l=s.map(()=>null);for(let[e,t]of i?h(i,`step`):[]){let n=s.indexOf(e);if(n<0)throw new f(`(step ...) sets '${e}', which is not in (state ...)`);if(l[n])throw new f(`(step ...) sets '${e}' twice`);l[n]=t}let u=n.slice(a);if(!u.length)throw new f(`A cart needs a picture after (state ...) and (step ...)`);let d={source:e,names:s,start:c,next:l,picture:u.map(p).join(`
`)};return b(d,c,{},0),d}var _=e=>+!!e,v={"<":([e,t])=>_(e<t),">":([e,t])=>_(e>t),"<=":([e,t])=>_(e<=t),">=":([e,t])=>_(e>=t),"=":([e,t])=>_(e===t),and:e=>_(e.every(e=>e!==0)),or:e=>_(e.some(e=>e!==0)),not:([e])=>_(e===0)};function y(t,n){switch(t.kind){case`number`:return t.value;case`symbol`:{let r=n.get(t.value)??e[t.value];if(r===void 0)throw new f(`Unknown name '${t.value}' in (step ...)`);return r}case`list`:{let e=m(t);if(!e||t.open!==`(`)throw new f(`Expected (operator ...), got ${p(t)}`);let r=t.items.slice(1);if(e===`if`){if(r.length!==3)throw new f(`(if c a b) takes 3 arguments`);return y(r[0],n)===0?y(r[2],n):y(r[1],n)}let a=r.map(e=>y(e,n));if(v[e])return v[e](a);let o=i[e];if(!o)throw new f(`Unknown operator '${e}' in (step ...)`);if(a.length<o.arity[0]||a.length>o.arity[1])throw new f(`'${e}' got ${a.length} argument(s)`);return o.eval(a)}default:throw new f(`Unexpected ${p(t)} in (step ...)`)}}function b(e,t,n,r){let i=new Map;e.names.forEach((e,n)=>i.set(e,t[n]));for(let e of u)i.set(e,+!!n[e]);return i.set(`f`,r),e.next.map((n,a)=>{if(!n)return t[a];let o=y(n,i);if(!Number.isFinite(o))throw new f(`'${e.names[a]}' became ${o} at frame ${r}`);return o})}function x(e,t,n){return`${e.names.map((e,n)=>`(define ${e} ${t[n]})`).join(`
`)}\n(define f ${n})\n${e.picture}`}function S(e,t,i,c,l=`reference`){let u=n(x(e,t,i));if(l===`fast`)try{return a(s(u),c).rgb}catch(e){if(!(e instanceof o))throw e}let d=r(u,{width:c,time:i/30}).color,f=new Uint8ClampedArray(c*c*3);for(let e=0;e<c*c;e++)for(let t=0;t<3;t++)f[e*3+t]=d[e*4+t];return f}var C=160,w=document.querySelector(`#app`),T=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);w.innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> carts</div>
    <span class="dim">tiny games written in GFL</span>
    <nav><a href="./playground.html">Playground</a><a href="./budget.html">Character budgets</a><a href="https://github.com/suitzero/gfl/blob/main/docs/games.md">Write-up</a></nav>
  </header>
  <main>
    <h1>Tiny games in GFL</h1>
    <p class="lead">A cart is a GFL scene plus two forms: <code>(state ...)</code> names some numbers and <code>(step ...)</code> says how each one changes per frame, reading the buttons. The same buttons always give the same frames, so a cart is exact ground truth for recovering a game from play.</p>
    <div class="picker">${l.map(e=>`<button data-cart="${e.id}">${T(e.name)}</button>`).join(``)}</div>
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
    <h2>How a cart works</h2>
    <ul class="plain">
      <li><code>(state x 0 v .03)</code>: names and starting values.</li>
      <li><code>(step x (+ x v) v (if (> x .9) (- v) v))</code>: every name's next value, all computed from the current values at once. Names without a rule keep their value.</li>
      <li>In <code>step</code>: buttons <code>L R U D A</code> are 1 while held, <code>f</code> is the frame number, and besides GFL's number operators there are <code>if &lt; &gt; &lt;= &gt;= = and or not</code>.</li>
      <li>After those two forms comes ordinary GFL. Each frame, every state name is defined to its current value before the scene is read. Frames run at 30 per second.</li>
    </ul>
    <p class="dim">Keys: arrows, and Space or Z for the action button. Click the picture first so it gets the keys.</p>
  </main>`;var E=document.querySelector(`#screen`),D=E.getContext(`2d`),O=document.querySelector(`#source`),k=document.querySelector(`#error`),A=document.querySelector(`#info`),j={},M=null,N=[],P=0,F=!1;function I(e,t){try{M=g(e),N=M.start.slice(),P=0,k.textContent=``,document.querySelector(`#title`).textContent=t,document.querySelector(`#count`).textContent=`${c(e)} characters`}catch(e){k.textContent=e.message}}function L(e){let t=l.find(t=>t.id===e);O.value=t.source,document.querySelectorAll(`[data-cart]`).forEach(t=>t.classList.toggle(`on`,t.dataset.cart===e)),I(t.source,`${t.name}: ${t.controls}`),E.focus()}function R(){if(!M)return;let e=S(M,N,P,C,`fast`),t=D.createImageData(C,C);for(let n=0;n<25600;n++)t.data[n*4]=e[n*3],t.data[n*4+1]=e[n*3+1],t.data[n*4+2]=e[n*3+2],t.data[n*4+3]=255;D.putImageData(t,0,0);let n=M.names.map((e,t)=>`${e} ${Math.round(N[t]*100)/100}`).join(` · `);A.textContent=`frame ${P} · ${n}`}var z=0;function B(e){if(requestAnimationFrame(B),!(!M||F||e-z<1e3/30-2)){z=e;try{R(),N=b(M,N,j,P),P++}catch(e){k.textContent=e instanceof f?e.message:String(e),F=!0}}}var V={ArrowLeft:`L`,ArrowRight:`R`,ArrowUp:`U`,ArrowDown:`D`," ":`A`,z:`A`,Z:`A`};E.addEventListener(`keydown`,e=>{let t=V[e.key];t&&(j[t]=!0,e.preventDefault())}),E.addEventListener(`keyup`,e=>{let t=V[e.key];t&&(j[t]=!1,e.preventDefault())}),E.addEventListener(`blur`,()=>u.forEach(e=>j[e]=!1)),document.querySelectorAll(`[data-btn]`).forEach(e=>{let t=e.dataset.btn,n=e=>{j[t]=!0,e.preventDefault()},r=e=>{j[t]=!1,e.preventDefault()};e.addEventListener(`pointerdown`,n),e.addEventListener(`pointerup`,r),e.addEventListener(`pointerleave`,r),e.addEventListener(`pointercancel`,r)}),document.querySelectorAll(`[data-cart]`).forEach(e=>e.addEventListener(`click`,()=>L(e.dataset.cart))),document.querySelector(`#reset`).addEventListener(`click`,()=>{M&&(N=M.start.slice(),P=0,F=!1),E.focus()}),document.querySelector(`#pause`).addEventListener(`click`,e=>{F=!F,e.target.textContent=F?`Play`:`Pause`}),document.querySelector(`#load`).addEventListener(`click`,()=>{I(O.value,`Your cart`),F=!1,E.focus()}),L(l[0].id),requestAnimationFrame(B);