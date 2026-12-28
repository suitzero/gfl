import"./modulepreload-polyfill-P2Xu9kJm.js";import{B as e,I as t,L as n,P as r,b as i,i as a,l as o,p as s,y as c}from"./cpuRender-Dcu-qfI3.js";import{t as l}from"./share-BZ1_LCqK.js";import{n as ee,t as te}from"./preview-lBvQWJCd.js";import{n as ne,t as u}from"./lessons-CWj0V0Ag.js";import{n as d}from"./compact-W51LbCBs.js";var f=`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;`;function p(e){return/\bvoid\s+main(Image)?\s*\(/.test(e)||/^\s*#version\b/m.test(e)}function re(e){let t=e.replace(/^\s*#version[^\n]*\n?/m,``);return/\bvoid\s+mainImage\s*\(/.test(t)&&!/\bvoid\s+main\s*\(/.test(t)?`${f}
#define iResolution vec3(u_resolution, 1.0)
#define iTime u_time
#define iTimeDelta 0.016
#define iFrame int(u_time * 60.0)
#define iMouse vec4(0.0)

${t}

void main() { mainImage(fragColor, gl_FragCoord.xy); }`:`${[`#version 300 es`,/\bprecision\s+\w+\s+float\b/.test(t)?``:`precision highp float;`,/\buniform\s+vec2\s+u_resolution\b/.test(t)?``:`uniform vec2 u_resolution;`,/\buniform\s+float\s+u_time\b/.test(t)?``:`uniform float u_time;`,/\bout\s+vec4\s+\w+/.test(t)?``:`out vec4 fragColor;`].filter(Boolean).join(`
`)}\n${t}`}function ie(e){return e.replace(/^#version[^\n]*\n/m,``).replace(/^precision[^\n]*\n/m,``).replace(/^uniform vec2 u_resolution;\n/m,``).replace(/^uniform float u_time;\n/m,``).replace(/^out vec4 fragColor;\n/m,``).replace(/void main\(\)\s*\{/,`void mainImage(out vec4 fragColor, in vec2 fragCoord) {`).replace(/gl_FragCoord/g,`fragCoord`).replace(/u_resolution\.xy/g,`iResolution.xy`).replace(/u_resolution\.y/g,`iResolution.y`).replace(/\bu_resolution\b/g,`iResolution.xy`).replace(/\bu_time\b/g,`iTime`).replace(/^\n+/,`// Made with the GFL playground: https://suitzero.github.io/gfl/playground.html
`)}function m(e,t,n=8){let r=Math.max(0,Math.ceil(Math.log2(t/Math.min(n,t)))),i=Math.max(e,r),a=[];for(let r=0;r<=i;r++)a.push({depth:Math.min(r,e),size:Math.min(n*2**r,t)});return a}function ae(e,t,n={}){let r=s(e,{depth:t.depth}),i=a(r,{width:t.size,...n});return{width:i.width,height:i.height,data:i.color}}o([1,2,1]);var h=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function g(e){return e.split(/\n\s*\n/).map(e=>`<p>${h(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``)}function _(e,t){let n=t.type===`vec3`?`[x y z]`:t.integer?`integer`:t.type,r=t.default===void 0?``:Array.isArray(t.default)?`[${t.default.join(` `)}]`:String(t.default);return`<li><code>:${h(e)}</code> <span class="dim">${h(n)}${r?` = ${h(r)}`:``}</span> ${h(t.doc)}</li>`}function v(){let e={},a={primitive:`Primitives`,transform:`Transforms`,csg:`Combining`,modifier:`Modifiers`,scene:`Scene`,"scene-item":`Scene items`};for(let[t,n]of Object.entries(i)){if(n.inert)continue;let[r,i]=n.children,a=i===0?``:i===1?` child`:r===0?` item…`:` child…`,o=Object.entries(n.params).filter(([,e])=>!e.inert);(e[n.category]??=[]).push(`
      <div class="ref-node">
        <div><code>(${h(t)}${a})</code> <span class="dim">${h(n.doc)}</span></div>
        ${o.length?`<ul>${o.map(([e,t])=>_(e,t)).join(``)}</ul>`:``}
      </div>`)}let o=Object.entries(n).map(([e,t])=>`<li><code>${h(e)}</code> <span class="dim">${h(t.doc)}</span></li>`).join(``),s=r.map(({name:e,rgb:t})=>`<span class="swatch" title="${e}"><i style="background: rgb(${t.join(`,`)})"></i>${e}</span>`).join(``);return`
    ${Object.entries(e).map(([e,t])=>`<h3>${a[e]??e}</h3>${t.join(``)}`).join(``)}
    <h3>Level of detail</h3>
    <p class="dim">Any shape also takes these two, always together:</p>
    <ul>${Object.entries(c).map(([e,t])=>_(e,t)).join(``)}</ul>
    <h3>Code</h3>
    <ul>
      <li><code>(define name value)</code> <span class="dim">a top-level name for a number, vector, color or shape</span></li>
      <li><code>(define (name arg …) body)</code> <span class="dim">a function, called as (name arg …)</span></li>
      <li><code>(let ((name value) …) body)</code> <span class="dim">local names</span></li>
      <li><code>time</code> <span class="dim">seconds since the page started</span></li>
      <li><code>; text</code> <span class="dim">a comment, up to the end of the line</span></li>
    </ul>
    <h3>Relations</h3>
    <ul>
      <li><code>(on support item …)</code> <span class="dim">rests each item on top of the support (a table, a floor plane); the items' own y does not matter, and ons nest</span></li>
      <li><code>(fill 0.33 item)</code> <span class="dim">scales the item about its center until it is that share of the picture height; the camera must come first</span></li>
      <li><code>~0.6</code> <span class="dim">a frame decimal: 0.6 frame halves, the same tree read in base ten</span></li>
    </ul>
    <h3>Frame-relative numbers</h3>
    <ul>
      <li><code>~+-+</code> <span class="dim">a length in frame halves, read as a surreal number: ~+ = 1, ~+- = 1/2, ~+-+ = 3/4, ~- = -1, ~ = 0. Each sign after the first change halves the step. An octal digit stands for three signs: ~+-5 = ~+-+-+</span></li>
      <li><code>@73</code> <span class="dim">a place: the center of an octree cell of the frame, one octal digit per level (bit 0 x, bit 1 y, bit 2 z; set = +)</span></li>
      <li><code>[~ ~-+ ~]</code> <span class="dim">in a place, ~ is measured from the frame's center</span></li>
      <li><code>(frame :at place :size half body)</code> <span class="dim">measures ~ and @ in body from a new cube; nests, and functions use their caller's frame</span></li>
      <li><code>(camera … :fill 0.6)</code> <span class="dim">moves the camera along :position until the frame fills that share of the picture height</span></li>
    </ul>
    <h3>Operators</h3>
    <ul>${o}</ul>
    <p class="dim">Constants: ${Object.keys(t).map(e=>`<code>${e}</code>`).join(` `)}</p>
    <h3>Palette</h3>
    <div class="palette">${s}</div>`}var oe=[...new Set(u.map(e=>e.chapter))],se=0,ce=oe.map(e=>`
  <div class="chapter">${h(e)}</div>
  ${u.filter(t=>t.chapter===e).map(e=>`
    <a class="lesson-link" href="#${e.id}" data-id="${e.id}"><span class="num">${++se}</span>${h(e.title)}</a>`).join(``)}
`).join(``);document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> Playground <span class="dim">· learn the Geometric Function Language by editing it</span></div>
    <nav>
      <a href="./daily.html">오늘의 문제</a>
      <a href="./index.html">Photo → program</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <aside class="sidebar">${ce}</aside>
    <section class="middle">
      <div class="lesson">
        <h1 id="lesson-title"></h1>
        <div id="lesson-text"></div>
      </div>
      <div class="editor-bar">
        <span class="dim">Edit the code. The picture follows as you type.</span>
        <span class="spacer"></span>
        <button id="reset-code" title="Put back the lesson's original code">Reset code</button>
      </div>
      <div class="editor">
        <pre class="gutter" id="gutter" aria-hidden="true"></pre>
        <textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="GFL code"></textarea>
      </div>
      <div class="status" id="status"></div>
      <div class="pager">
        <button id="prev">← Previous</button>
        <span class="spacer"></span>
        <button id="next">Next →</button>
      </div>
    </section>
    <section class="right">
      <div class="canvas-box" id="canvas-box"><canvas id="view"></canvas></div>
      <div class="controls">
        <button id="play" title="Pause or play time">Pause</button>
        <button id="rewind" title="Set time back to 0">↺</button>
        <span class="time" id="time">t = 0.0 s</span>
        <span class="spacer"></span>
        <span class="badge" id="renderer"></span>
      </div>
      <div class="controls">
        <label for="budget">Budget</label>
        <input type="range" id="budget" min="0" max="100" value="100" />
        <span class="time" id="budget-value">∞</span>
        <label class="check"><input type="checkbox" id="force-cpu" /> CPU renderer</label>
      </div>
      <div class="controls">
        <label class="check" title="Draw coarse to fine: every step reads each ~ and @ literal one level deeper and splits every pixel into four"><input type="checkbox" id="anytime" /> Anytime</label>
        <label class="check" title="An 8 x 8 grid numbered 0-7, about the size of a vision model's patches"><input type="checkbox" id="grid" /> Grid</label>
        <span class="time" id="anytime-status"></span>
      </div>
      <div class="tabs">
        <button class="tab active" data-tab="reference">Reference</button>
        <button class="tab" data-tab="glsl">Generated GLSL</button>
      </div>
      <div class="tab-body" id="tab-reference">${v()}</div>
      <div class="tab-body" id="tab-glsl" hidden>
        <div class="glsl-bar">
          <button id="copy-glsl">Copy GLSL</button>
          <button id="copy-shadertoy" title="mainImage, iResolution and iTime, ready for a new Shadertoy shader">Copy for Shadertoy</button>
          <span class="dim" id="copy-note"></span>
        </div>
        <p class="dim glsl-hint">This is the WebGL 2 fragment shader the preview runs. You can also paste GLSL (this shader, or a Shadertoy <code>mainImage</code>) into the editor and it runs as is.</p>
        <pre class="glsl" id="glsl-code"></pre>
      </div>
    </section>
  </main>
`;var y=e=>document.getElementById(e),b=y(`code`),x=y(`gutter`),S=y(`status`),C=y(`glsl-code`),w=y(`tab-glsl`),T=y(`budget`),E=y(`play`),D=new Map,O=u[0],k=-1,A,j=null,M=!0,N=performance.now(),P=0,F=()=>M?(performance.now()-N)/1e3:P;function I(){let e=Number(T.value);return e>=100?1/0:e}function L(e){let t=y(`view`),n=document.createElement(`canvas`);if(n.id=`view`,e&&n.classList.add(`cpu`),t.replaceWith(n),A=te(n,e),y(`renderer`).textContent=A.kind===`webgl2`?`WebGL 2 · compiled GLSL`:`CPU · reference interpreter`,j)try{A.show(j)}catch(e){z(e.message,`error`)}}function R(){let e=b.value.split(`
`).length,t=``;for(let n=1;n<=e;n++)t+=`${n===k?`●`:``}${n}\n`;x.textContent=t,x.scrollTop=b.scrollTop}function z(e,t){S.textContent=e,S.className=`status ${t}`}var B=!1;function V(){A.kind===`cpu`&&!B&&(B=!0,setTimeout(()=>{B=!1,A.draw(F())},0))}function H(e,t){try{A.show(e)}catch(n){if(console.error(n),!t||A.kind===`cpu`)return z(n.message,`error`),!1;L(!0),A.show(e)}return j=e,!0}function U(){k=-1;try{if(p(b.value)){let e=re(b.value);H({ast:null,glsl:e,budget:I()},!1)&&(C.textContent=e,z(`OK · raw GLSL${A.animated?` · animated`:``}`,`ok`))}else{let e=s(b.value),t=I(),n=ee(e,t);H({ast:e,glsl:n,budget:t},!0)&&(C.textContent=n,z(A.animated?`OK · animated`:`OK`,`ok`),X()?le(b.value):V())}}catch(t){t instanceof e&&t.line>0&&(k=t.line),z(t.message,`error`)}R()}async function W(e,t){try{await navigator.clipboard.writeText(e),y(`copy-note`).textContent=`${t} copied`}catch{let e=document.createRange();e.selectNodeContents(C),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),y(`copy-note`).textContent=`Selected; press Ctrl+C or ⌘C`}setTimeout(()=>{y(`copy-note`).textContent=``},2500)}y(`copy-glsl`).addEventListener(`click`,()=>{W(C.textContent??``,`GLSL`)}),y(`copy-shadertoy`).addEventListener(`click`,()=>{W(p(b.value)&&/\bmainImage\s*\(/.test(b.value)?b.value:ie(C.textContent??``),`Shadertoy version`)});function G(e){b.value&&O&&D.set(O.id,b.value);let t=l(e);O=t===null?ne(e)??u[0]:{id:e,chapter:``,title:`A program from a link`,text:`This program came from a link, for example the photo search on the research demo page. Edit it like any lesson.`,code:t},y(`lesson-title`).textContent=O.title,y(`lesson-text`).innerHTML=g(O.text),b.value=D.get(O.id)??O.code,b.scrollTop=0,document.querySelectorAll(`.lesson-link`).forEach(e=>{e.classList.toggle(`active`,e.dataset.id===O.id)});let n=u.indexOf(O);y(`prev`).disabled=n===0,y(`next`).disabled=n===u.length-1,document.title=`${O.title} · GFL Playground`,U()}var K=0;b.addEventListener(`input`,()=>{R(),clearTimeout(K),K=window.setTimeout(U,200)}),b.addEventListener(`scroll`,()=>{x.scrollTop=b.scrollTop}),b.addEventListener(`keydown`,e=>{e.key===`Tab`&&!e.shiftKey&&(e.preventDefault(),b.setRangeText(`  `,b.selectionStart,b.selectionEnd,`end`),b.dispatchEvent(new Event(`input`)))}),y(`reset-code`).addEventListener(`click`,()=>{D.delete(O.id),b.value=O.code,U()}),y(`prev`).addEventListener(`click`,()=>{location.hash=u[Math.max(0,u.indexOf(O)-1)].id}),y(`next`).addEventListener(`click`,()=>{location.hash=u[Math.min(u.length-1,u.indexOf(O)+1)].id}),window.addEventListener(`hashchange`,()=>G(location.hash.slice(1))),E.addEventListener(`click`,()=>{M?(P=F(),M=!1):(N=performance.now()-P*1e3,M=!0),E.textContent=M?`Pause`:`Play`,V()}),y(`rewind`).addEventListener(`click`,()=>{N=performance.now(),P=0,V()}),T.addEventListener(`input`,()=>{y(`budget-value`).textContent=Number.isFinite(I())?String(I()):`∞`,U()}),y(`force-cpu`).addEventListener(`change`,e=>{let t=e.target.checked;!t&&X()&&(q.checked=!1,y(`anytime-status`).textContent=``),L(t),V()}),document.querySelectorAll(`.tab`).forEach(e=>{e.addEventListener(`click`,()=>{document.querySelectorAll(`.tab`).forEach(t=>t.classList.toggle(`active`,t===e)),y(`tab-reference`).hidden=e.dataset.tab!==`reference`,w.hidden=e.dataset.tab!==`glsl`})});var q=y(`anytime`),J=y(`grid`),Y=0,X=()=>q.checked;function le(e){let t=++Y,n=m(d(e),128),r=F(),i=I(),a=0,o=()=>{if(t!==Y||!X()||!A.showImage)return;let s=n[a];try{A.showImage(ae(e,s,{time:r,budget:i}))}catch(e){z(e.message,`error`);return}let c=s.depth===0?`literals at the frame center`:`literals ${s.depth} level${s.depth>1?`s`:``} deep`;y(`anytime-status`).textContent=`step ${a+1}/${n.length} · ${c} · ${s.size}×${s.size}`,++a<n.length&&setTimeout(o,120)};o()}function Z(){let e=y(`canvas-box`),t=document.getElementById(`grid-overlay`);if(!J.checked){t?.remove();return}t||(t=document.createElement(`canvas`),t.id=`grid-overlay`,e.appendChild(t)),t.width=512,t.height=512;let n=t.getContext(`2d`);n.clearRect(0,0,512,512),n.strokeStyle=`rgba(255, 255, 255, 0.45)`,n.fillStyle=`rgba(255, 255, 255, 0.85)`,n.font=`13px ui-monospace, monospace`;for(let e=0;e<=8;e++)n.beginPath(),n.moveTo(e*64,0),n.lineTo(e*64,512),n.moveTo(0,e*64),n.lineTo(512,e*64),n.stroke();for(let e=0;e<8;e++)n.fillText(String(e),e*64+4,14),e>0&&n.fillText(String(e),4,e*64+14)}q.addEventListener(`change`,()=>{y(`anytime-status`).textContent=``,X()?(y(`force-cpu`).checked=!0,L(!0),y(`view`).classList.add(`anytime`)):y(`view`).classList.remove(`anytime`),U(),Z()}),J.addEventListener(`change`,Z),L(!1),G(location.hash.slice(1));var Q=0;function $(){y(`time`).textContent=`t = ${F().toFixed(1)} s`,j&&(A.kind===`webgl2`?A.draw(F()):M&&A.animated&&!X()&&performance.now()-Q>120&&(Q=performance.now(),A.draw(F()))),requestAnimationFrame($)}requestAnimationFrame($);