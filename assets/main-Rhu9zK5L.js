import"./modulepreload-polyfill-P2Xu9kJm.js";import{i as e,p as t}from"./cpuRender-Dcu-qfI3.js";import{a as n,c as r,l as i,n as a,o,s}from"./photoSearch-DgLKktl5.js";import{i as c,n as l,r as u,t as d}from"./photoImage-CpL7yNJI.js";import{n as f}from"./share-BZ1_LCqK.js";var p=64,m=256,h=128,g=160,_=3e4;document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> Photo → program</div>
    <nav>
      <a href="./playground.html">Playground</a>
      <a href="./budget.html">Character budgets</a>
      <a href="./games.html">Games</a>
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
`;var v=e=>document.getElementById(e),y=v(`target`),b=v(`result`),x=v(`shapes`),S=v(`detail`),C=v(`start`),w=v(`status`),T=v(`code`),E=v(`open`),D=null,O=0,k=0,A=null,j=null,M=!1,N=0,P=()=>Number(x.value),F=()=>10**(-2.2-2.3*Number(S.value)/100);function I(e,t=``){w.textContent=e,w.className=`status ${t}`}function L(e,t,n){e.width=e.height=n;let r=e.getContext(`2d`).createImageData(n,n);r.data.set(t),e.getContext(`2d`).putImageData(r,0,0)}function R(){let e=b.getContext(`2d`);e.fillStyle=`#000`,e.fillRect(0,0,b.width,b.height)}R();function z(e,t,n){let r=c(e,t,n,m);y.getContext(`2d`).drawImage(r,0,0),D=d(l(r,p)),v(`again`).disabled=!1,W()}v(`photo`).addEventListener(`change`,async e=>{let t=e.target.files?.[0];if(t)try{let e=await u(t);z(e,e.naturalWidth,e.naturalHeight)}catch(e){I(e.message,`error`)}});var B={backdrop:{color:12,tilt:2},shapes:[{kind:`sphere`,center:[0,-.8,0],size:[.65,0,0],angle:0,color:7},{kind:`sphere`,center:[0,.1,.1],size:[.45,0,0],angle:0,color:7},{kind:`sphere`,center:[0,.75,.2],size:[.32,0,0],angle:0,color:7},{kind:`box`,center:[.2,.75,.5],size:[.14,.04,.04],angle:-.1,color:9},{kind:`box`,center:[0,1.12,.2],size:[.26,.14,.22],angle:.15,color:0}].map(i)};function V(e){let t=document.createElement(`canvas`);t.width=t.height=m;let r=t.getContext(`2d`),i=m;if(e===`snowman`)L(t,n(B,i),i);else if(e===`apple`){let e=r.createLinearGradient(0,0,0,i);e.addColorStop(0,`#e9e4dc`),e.addColorStop(1,`#bdb6ab`),r.fillStyle=e,r.fillRect(0,0,i,i),r.fillStyle=`rgba(0,0,0,0.25)`,r.beginPath(),r.ellipse(i*.52,i*.8,i*.3,i*.06,0,0,Math.PI*2),r.fill();let t=r.createRadialGradient(i*.42,i*.42,i*.03,i*.5,i*.55,i*.32);t.addColorStop(0,`#ff6a6a`),t.addColorStop(.6,`#d0101e`),t.addColorStop(1,`#6e0710`),r.fillStyle=t,r.beginPath(),r.arc(i*.5,i*.55,i*.27,0,Math.PI*2),r.fill(),r.fillStyle=`#5a3a1a`,r.fillRect(i*.49,i*.2,i*.025,i*.1),r.fillStyle=`#2f9a3a`,r.beginPath(),r.ellipse(i*.58,i*.24,i*.08,i*.035,-.5,0,Math.PI*2),r.fill()}else{let e=r.createLinearGradient(0,0,0,i*.62);e.addColorStop(0,`#2b2160`),e.addColorStop(.6,`#d9536b`),e.addColorStop(1,`#ffb15c`),r.fillStyle=e,r.fillRect(0,0,i,i*.62),r.fillStyle=`#ffe680`,r.beginPath(),r.arc(i*.5,i*.58,i*.14,0,Math.PI*2),r.fill();let t=r.createLinearGradient(0,i*.62,0,i);t.addColorStop(0,`#1f3b73`),t.addColorStop(1,`#0c1730`),r.fillStyle=t,r.fillRect(0,i*.62,i,i*.38),r.fillStyle=`rgba(255, 210, 120, 0.6)`;for(let e=0;e<6;e++)r.fillRect(i*(.42+e%2*.03),i*(.66+e*.045),i*(.13-e*.015),i*.012)}return t}document.querySelectorAll(`[data-sample]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=V(e.dataset.sample);z(t,t.width,t.height)})});function H(){let e=C.value.trim();if(e)try{return s(t(e))}catch(e){return I(`Starting program: ${e.message}`,`error`),null}}function U(){O++,j?.postMessage({type:`stop`}),clearTimeout(N),v(`stop`).disabled=!0}function W(){if(!D)return;let e=H();if(e===null)return;U();let t=O;A=null,k=performance.now();let n={maxShapes:P(),lambda:F(),seed:Math.floor(Math.random()*2**31),start:e};if(I(`Searching…`),v(`stop`).disabled=!1,v(`result-caption`).textContent=`Live preview of the best program so far`,!M)try{j??=G(),j.postMessage({type:`start`,run:t,target:D,size:p,options:n,timeLimitMs:_});return}catch{M=!0}K(t,new a(D,p,n))}function G(){let e=new Worker(new URL(new URL(`searchWorker-CN8pdilm.js`,import.meta.url).href,``+import.meta.url),{type:`module`});return e.onmessage=e=>{e.data.run===O&&Y(e.data)},e.onerror=()=>{M=!0,j=null,e.terminate(),D&&W()},e}function K(e,t){let n=()=>{if(e!==O)return;let r=!t.step(25)||performance.now()-k>_;Y({scene:t.scene,error:t.error,evals:t.evals,done:r}),r||(N=window.setTimeout(n,0))};N=window.setTimeout(n,0)}var q=e=>`${(Math.sqrt(e)*100).toFixed(1)}%`;function J(e){let t=r(e.scene);return o(e.scene,`Found by photo search: ${t} shape${t===1?``:`s`}, RMS error ${q(e.error)}`)}function Y(e){A=e,L(b,n(e.scene,h),h);let t=J(e);T.textContent=t,E.href=`./playground.html#${f(t)}`,E.removeAttribute(`aria-disabled`),v(`copy`).disabled=!1;let i=((performance.now()-k)/1e3).toFixed(1);v(`stats`).textContent=`${r(e.scene)} shapes · RMS error ${q(e.error)} · ${e.evals.toLocaleString(`en-US`)} tries · ${i} s`,e.done&&X(t,`Done.`)}function X(n,r){U(),I(`${r} Checking the program with GFL's interpreter…`);let i=O;setTimeout(()=>{if(i===O)try{L(b,e(t(n),{width:g}).color,g),v(`result-caption`).textContent=`Drawn from the program by GFL's reference interpreter`,I(r)}catch(e){I(`${r} The interpreter could not draw it: ${e.message}`,`error`)}},30)}v(`again`).addEventListener(`click`,W),v(`stop`).addEventListener(`click`,()=>{A?X(J(A),`Stopped.`):(U(),I(`Stopped.`))});var Z=0,Q=()=>{clearTimeout(Z),Z=window.setTimeout(W,300)},$=()=>{v(`shapes-value`).textContent=x.value};$(),x.addEventListener(`input`,()=>{$(),Q()}),S.addEventListener(`input`,Q),v(`copy`).addEventListener(`click`,async()=>{try{await navigator.clipboard.writeText(T.textContent??``),I(`Program copied.`)}catch{let e=document.createRange();e.selectNodeContents(T),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),I(`Selected; press Ctrl+C or ⌘C.`)}});