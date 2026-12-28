import"./modulepreload-polyfill-P2Xu9kJm.js";import{d as e,i as t}from"./cpuRender-S0WsuW5d.js";import{c as n,d as r,i,l as a,n as o,o as s,r as c,s as l,t as u,u as d}from"./photoImage-0yw86FJ5.js";import{n as f}from"./share-BZ1_LCqK.js";var p=64,m=256,h=128,g=160,_=3e4;document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> Photo → program</div>
    <nav>
      <a href="./playground.html">Playground</a>
      <a href="./budget.html">Character budgets</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="page">
    <p class="intro">
      Pick a photo. Your browser searches for a short GFL program, made of colored spheres and boxes in front of a
      backdrop, whose render looks like it. Nothing is uploaded. A single object on a plain background works best;
      a busy photo only comes out as rough blobs of color.
    </p>

    <section class="pick">
      <label class="button primary" for="photo">Choose a photo</label>
      <input type="file" id="photo" accept="image/*" hidden />
      <span class="dim">or try</span>
      <button data-sample="snowman">Snowman</button>
      <button data-sample="apple">Apple</button>
      <button data-sample="sunset">Sunset</button>
    </section>

    <section class="settings">
      <label>
        <span>Shapes, at most <b id="shapes-value"></b></span>
        <input type="range" id="shapes" min="1" max="30" value="12" />
      </label>
      <label>
        <span>Shorter code <span class="dim">↔</span> closer match</span>
        <input type="range" id="detail" min="0" max="100" value="52" />
      </label>
      <details id="start-box">
        <summary>Start from a program</summary>
        <p class="dim">
          Paste GFL here and the search refines it instead of starting from nothing, for example a program
          a vision model wrote for this photo. It can adjust spheres, boxes moved with <code>translate</code>,
          boxes turned with <code>rotate :axis [0 0 1]</code>, colors and a backdrop plane.
        </p>
        <textarea id="start" rows="5" spellcheck="false" autocapitalize="off" placeholder="(scene (material :color &quot;red&quot; (sphere :radius 0.8)))"></textarea>
      </details>
      <div class="run">
        <button id="again" disabled>Search again</button>
        <button id="stop" disabled>Stop</button>
        <span class="status" id="status">Pick a photo or a sample to start.</span>
      </div>
    </section>

    <section class="views">
      <figure>
        <canvas id="target" width="${m}" height="${m}"></canvas>
        <figcaption>Target</figcaption>
      </figure>
      <figure>
        <canvas id="result" width="${h}" height="${h}"></canvas>
        <figcaption id="result-caption">GFL render</figcaption>
      </figure>
    </section>
    <div class="stats" id="stats"></div>

    <section class="code-box">
      <div class="code-bar">
        <b>GFL program</b>
        <span class="spacer"></span>
        <button id="copy" disabled>Copy</button>
        <a class="button" id="open" aria-disabled="true">Open in playground</a>
      </div>
      <pre id="code" class="code">; The program shows up here.</pre>
    </section>
  </main>
`;var v=e=>document.getElementById(e),y=v(`target`),b=v(`result`),x=v(`shapes`),S=v(`detail`),C=v(`start`),w=v(`status`),T=v(`code`),E=v(`open`),D=null,O=0,k=0,A=null,j=null,M=!1,N=0,P=()=>Number(x.value),F=()=>10**(-2.2-2.3*Number(S.value)/100);function I(e,t=``){w.textContent=e,w.className=`status ${t}`}function L(e,t,n){e.width=e.height=n;let r=e.getContext(`2d`).createImageData(n,n);r.data.set(t),e.getContext(`2d`).putImageData(r,0,0)}function R(){let e=b.getContext(`2d`);e.fillStyle=`#000`,e.fillRect(0,0,b.width,b.height)}R();function z(e,t,n){let r=i(e,t,n,m);y.getContext(`2d`).drawImage(r,0,0),D=u(o(r,p)),v(`again`).disabled=!1,W()}v(`photo`).addEventListener(`change`,async e=>{let t=e.target.files?.[0];if(t)try{let e=await c(t);z(e,e.naturalWidth,e.naturalHeight)}catch(e){I(e.message,`error`)}});var B={backdrop:{color:12,tilt:2},shapes:[{kind:`sphere`,center:[0,-.8,0],size:[.65,0,0],angle:0,color:7},{kind:`sphere`,center:[0,.1,.1],size:[.45,0,0],angle:0,color:7},{kind:`sphere`,center:[0,.75,.2],size:[.32,0,0],angle:0,color:7},{kind:`box`,center:[.2,.75,.5],size:[.14,.04,.04],angle:-.1,color:9},{kind:`box`,center:[0,1.12,.2],size:[.26,.14,.22],angle:.15,color:0}].map(r)};function V(e){let t=document.createElement(`canvas`);t.width=t.height=m;let n=t.getContext(`2d`),r=m;if(e===`snowman`)L(t,l(B,r),r);else if(e===`apple`){let e=n.createLinearGradient(0,0,0,r);e.addColorStop(0,`#e9e4dc`),e.addColorStop(1,`#bdb6ab`),n.fillStyle=e,n.fillRect(0,0,r,r),n.fillStyle=`rgba(0,0,0,0.25)`,n.beginPath(),n.ellipse(r*.52,r*.8,r*.3,r*.06,0,0,Math.PI*2),n.fill();let t=n.createRadialGradient(r*.42,r*.42,r*.03,r*.5,r*.55,r*.32);t.addColorStop(0,`#ff6a6a`),t.addColorStop(.6,`#d0101e`),t.addColorStop(1,`#6e0710`),n.fillStyle=t,n.beginPath(),n.arc(r*.5,r*.55,r*.27,0,Math.PI*2),n.fill(),n.fillStyle=`#5a3a1a`,n.fillRect(r*.49,r*.2,r*.025,r*.1),n.fillStyle=`#2f9a3a`,n.beginPath(),n.ellipse(r*.58,r*.24,r*.08,r*.035,-.5,0,Math.PI*2),n.fill()}else{let e=n.createLinearGradient(0,0,0,r*.62);e.addColorStop(0,`#2b2160`),e.addColorStop(.6,`#d9536b`),e.addColorStop(1,`#ffb15c`),n.fillStyle=e,n.fillRect(0,0,r,r*.62),n.fillStyle=`#ffe680`,n.beginPath(),n.arc(r*.5,r*.58,r*.14,0,Math.PI*2),n.fill();let t=n.createLinearGradient(0,r*.62,0,r);t.addColorStop(0,`#1f3b73`),t.addColorStop(1,`#0c1730`),n.fillStyle=t,n.fillRect(0,r*.62,r,r*.38),n.fillStyle=`rgba(255, 210, 120, 0.6)`;for(let e=0;e<6;e++)n.fillRect(r*(.42+e%2*.03),r*(.66+e*.045),r*(.13-e*.015),r*.012)}return t}document.querySelectorAll(`[data-sample]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=V(e.dataset.sample);z(t,t.width,t.height)})});function H(){let t=C.value.trim();if(t)try{return a(e(t))}catch(e){return I(`Starting program: ${e.message}`,`error`),null}}function U(){O++,j?.postMessage({type:`stop`}),clearTimeout(N),v(`stop`).disabled=!0}function W(){if(!D)return;let e=H();if(e===null)return;U();let t=O;A=null,k=performance.now();let n={maxShapes:P(),lambda:F(),seed:Math.floor(Math.random()*2**31),start:e};if(I(`Searching…`),v(`stop`).disabled=!1,v(`result-caption`).textContent=`Live preview of the best program so far`,!M)try{j??=G(),j.postMessage({type:`start`,run:t,target:D,size:p,options:n,timeLimitMs:_});return}catch{M=!0}K(t,new s(D,p,n))}function G(){let e=new Worker(new URL(new URL(`searchWorker-CN8pdilm.js`,import.meta.url).href,``+import.meta.url),{type:`module`});return e.onmessage=e=>{e.data.run===O&&Y(e.data)},e.onerror=()=>{M=!0,j=null,e.terminate(),D&&W()},e}function K(e,t){let n=()=>{if(e!==O)return;let r=!t.step(25)||performance.now()-k>_;Y({scene:t.scene,error:t.error,evals:t.evals,done:r}),r||(N=window.setTimeout(n,0))};N=window.setTimeout(n,0)}var q=e=>`${(Math.sqrt(e)*100).toFixed(1)}%`;function J(e){let t=d(e.scene);return n(e.scene,`Found by photo search: ${t} shape${t===1?``:`s`}, RMS error ${q(e.error)}`)}function Y(e){A=e,L(b,l(e.scene,h),h);let t=J(e);T.textContent=t,E.href=`./playground.html#${f(t)}`,E.removeAttribute(`aria-disabled`),v(`copy`).disabled=!1;let n=((performance.now()-k)/1e3).toFixed(1);v(`stats`).textContent=`${d(e.scene)} shapes · RMS error ${q(e.error)} · ${e.evals.toLocaleString(`en-US`)} tries · ${n} s`,e.done&&X(t,`Done.`)}function X(n,r){U(),I(`${r} Checking the program with GFL's interpreter…`);let i=O;setTimeout(()=>{if(i===O)try{L(b,t(e(n),{width:g}).color,g),v(`result-caption`).textContent=`Drawn from the program by GFL's reference interpreter`,I(r)}catch(e){I(`${r} The interpreter could not draw it: ${e.message}`,`error`)}},30)}v(`again`).addEventListener(`click`,W),v(`stop`).addEventListener(`click`,()=>{A?X(J(A),`Stopped.`):(U(),I(`Stopped.`))});var Z=0,Q=()=>{clearTimeout(Z),Z=window.setTimeout(W,300)},$=()=>{v(`shapes-value`).textContent=x.value};$(),x.addEventListener(`input`,()=>{$(),Q()}),S.addEventListener(`input`,Q),v(`copy`).addEventListener(`click`,async()=>{try{await navigator.clipboard.writeText(T.textContent??``),I(`Program copied.`)}catch{let e=document.createRange();e.selectNodeContents(T),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),I(`Selected; press Ctrl+C or ⌘C.`)}});