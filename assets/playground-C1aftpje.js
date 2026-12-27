import"./modulepreload-polyfill-P2Xu9kJm.js";import{C as e,S as t,T as n,_ as r,b as i,c as a,d as o,f as s,g as c,i as l,l as u,m as d,p as f,u as p,w as m,x as h}from"./cpuRender-S0WsuW5d.js";import{t as ee}from"./share-BZ1_LCqK.js";import{n as g,r as te,t as ne}from"./compact-wwNrXxeF.js";function _(e){if(typeof e!=`number`)return e.op===`time`?`u_time`:m[e.op].glsl(e.args.map(_));if(e<0)return`(-${_(-e)})`;let t=e.toFixed(5);if(Number(t)===e)return t;let n=String(e);return/[.e]/.test(n)?n:`${n}.0`}function v(e){return`vec3(${e.map(_).join(`, `)})`}function re(e,n=1/0){r(e);let{camera:a,geometry:o}=p(e),l=0,d=e=>`${e}${l++}`;function f(e,r,i){let a=u(e,n),o=e=>c(a,e),s=(e,t=``)=>{let n=d(`p`),r=f(a.children[0],n,i);if(!t)return{...r,code:e(n)+r.code};let o=d(`d`);return{code:`${e(n)}${r.code}    float ${o} = ${r.dist}${t};\n`,dist:o,mat:r.mat}},l=e=>{let t=d(`d`);return{code:`    float ${t} = ${e};\n`,dist:t,mat:_(i)}};switch(a.type){case`sphere`:return l(`sdSphere(${r}${a.params.center?` - ${v(o(`center`))}`:``}, ${_(o(`radius`))})`);case`box`:return l(`sdBox(${r}, ${v(o(`size`))})`);case`plane`:return l(`sdPlane(${r}, ${v(o(`normal`))}, ${_(o(`offset`))})`);case`translate`:return s(e=>`    vec3 ${e} = ${r} - ${v(o(`offset`))};\n`);case`scale`:{let e=_(o(`factor`));return s(t=>`    vec3 ${t} = ${r} / ${e};\n`,` * ${e}`)}case`rotate`:return s(e=>`    vec3 ${e} = rotateAxis(${r}, ${v(o(`axis`))}, -(${_(o(`angle`))}));\n`);case`repeat`:{let e=_(o(`spacing`));return s(t=>`    vec3 ${t} = ${r};
    {
        vec3 ax = normalize(${v(o(`axis`))});
        float cellIndex = floor(dot(${t}, ax) / ${e} + 0.5);
        cellIndex = clamp(cellIndex, 0.0, ${_(o(`count`)-1)});
        ${t} -= ax * (cellIndex * ${e});
    }
`)}case`mirror`:return s(e=>`    vec3 ${e} = ${r};
    {
        vec3 ax = normalize(${v(o(`axis`))});
        float d = dot(${e}, ax);
        if (d < 0.0) ${e} -= 2.0 * d * ax;
    }
`);case`radial-repeat`:return s(e=>`    vec3 ${e} = ${r};
    {
        vec3 ax = normalize(${v(o(`axis`))});
        vec3 up = abs(ax.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 right = normalize(cross(up, ax));
        vec3 fwd = cross(ax, right);
        float x = dot(${e}, right);
        float z = dot(${e}, fwd);
        float sector = 6.28318530718 / float(${o(`count`)});
        float copy = x == 0.0 && z == 0.0 ? 0.0 : floor(atan(x, z) / sector + 0.5);
        ${e} = rotateAxis(${e}, ax, copy * sector);
    }
`);case`material`:return f(a.children[0],r,t(o(`color`)));case`union`:case`subtract`:case`intersect`:case`smooth-union`:{let e=f(a.children[0],r,i);for(let t of a.children.slice(1)){let n=f(t,r,i),s=d(`d`),[c,l]=[e.dist,n.dist],[u,p]={union:[`opUnion(${c}, ${l})`,`${l} < ${c}`],subtract:[`opSubtract(${l}, ${c})`,`-${l} > ${c}`],intersect:[`opIntersect(${c}, ${l})`,`${l} > ${c}`],"smooth-union":[`opSmoothUnion(${c}, ${l}, ${_(o(`k`)??1)})`,`${l} < ${c}`]}[a.type],m=`${e.code}${n.code}    float ${s} = ${u};\n`,h=e.mat;n.mat!==e.mat&&(h=d(`m`),m+=`    float ${h} = ${p} ? ${n.mat} : ${e.mat};\n`),e={code:m,dist:s,mat:h}}return e}default:throw Error(`No GLSL for node '${a.type}'`)}}let m=o&&f(o,`p`,i);return`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;

const vec3 PALETTE[16] = vec3[16](
    ${h.map(({rgb:e})=>`vec3(${e.map(e=>`${e}.0`).join(`, `)}) / 255.0`).join(`,
    `)}
);

float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0); }
float sdPlane(vec3 p, vec3 n, float h) { return dot(p, normalize(n)) + h; }

float opUnion(float d1, float d2) { return min(d1,d2); }
float opSubtract(float d1, float d2) { return max(-d1,d2); }
float opIntersect(float d1, float d2) { return max(d1,d2); }
float opSmoothUnion(float d1, float d2, float k) {
    float h = clamp( 0.5 + 0.5*(d2-d1)/k, 0.0, 1.0 );
    return mix( d2, d1, h ) - k*h*(1.0-h);
}

// Rodrigues rotation, right-handed about the axis.
vec3 rotateAxis(vec3 p, vec3 axis, float angle) {
    vec3 k = normalize(axis);
    float c = cos(angle);
    return p * c + cross(k, p) * sin(angle) + k * dot(k, p) * (1.0 - c);
}

// x: signed distance, y: material number (palette index)
vec2 map(vec3 p) {
${m?`${m.code}    return vec2(${m.dist}, ${m.mat});`:`    return vec2(9999.0, 0.0);`}
}

vec3 calcNormal(vec3 p) {
    vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.0005;
    return normalize(e.xyy*map(p + e.xyy).x +
                     e.yyx*map(p + e.yyx).x +
                     e.yxy*map(p + e.yxy).x +
                     e.xxx*map(p + e.xxx).x);
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

    vec3 ro = ${v(c(a,`position`))};
    vec3 cw = normalize(-ro);
    vec3 up = abs(cw.y) < 0.9999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));

    float fov = ${_(c(a,`fov`))};
    vec3 rd = normalize(uv.x * cu + uv.y * cv + cw * ${s(`fov`)});

    float t = 0.0;
    float max_t = 100.0;
    for (int i = 0; i < 100; i++) {
        float d = map(ro + rd * t).x;
        if (d < 0.001) break;
        t += d;
        if (t > max_t) break;
    }

    if (t < max_t) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 lightDir = normalize(vec3(1.0, 2.0, 1.0));
        float diff = max(dot(n, lightDir), 0.0);
        float amb = 0.2;
        vec3 baseColor = PALETTE[int(map(p).y + 0.5)];
        fragColor = vec4(baseColor * (diff + amb), 1.0);
    } else {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    }
}`}var ie=`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;function y(e){return e.split(`u_time`).length>2}var ae=class{kind=`webgl2`;animated=!1;program=null;uResolution=null;uTime=null;canvas;gl;vertex;constructor(e,t){this.canvas=e,this.gl=t,this.vertex=this.compile(t.VERTEX_SHADER,ie),t.bindVertexArray(t.createVertexArray())}compile(e,t){let{gl:n}=this,r=n.createShader(e);if(n.shaderSource(r,t),n.compileShader(r),!n.getShaderParameter(r,n.COMPILE_STATUS)){let e=n.getShaderInfoLog(r)??`unknown error`;throw n.deleteShader(r),Error(`GLSL compile error: ${e}`)}return r}show({glsl:e}){let{gl:t}=this,n=this.compile(t.FRAGMENT_SHADER,e),r=t.createProgram();if(t.attachShader(r,this.vertex),t.attachShader(r,n),t.linkProgram(r),t.deleteShader(n),!t.getProgramParameter(r,t.LINK_STATUS)){let e=t.getProgramInfoLog(r)??`unknown error`;throw t.deleteProgram(r),Error(`GLSL link error: ${e}`)}this.program&&t.deleteProgram(this.program),this.program=r,this.uResolution=t.getUniformLocation(r,`u_resolution`),this.uTime=t.getUniformLocation(r,`u_time`),this.animated=y(e)}draw(e){let{gl:t,canvas:n}=this;if(!this.program)return;let r=Math.min(window.devicePixelRatio||1,2),i=Math.max(1,Math.round(n.clientWidth*r));(n.width!==i||n.height!==i)&&(n.width=i,n.height=i),t.viewport(0,0,n.width,n.height),t.useProgram(this.program),t.uniform2f(this.uResolution,n.width,n.height),t.uniform1f(this.uTime,e),t.drawArrays(t.TRIANGLES,0,3)}},oe=class{kind=`cpu`;animated=!1;current=null;size=96;canvas;ctx;constructor(e,t){this.canvas=e,this.ctx=t}show(e){if(!e.ast)throw Error(`Pasted GLSL needs WebGL 2, and this browser only has the CPU renderer. Paste GFL code instead.`);this.current=e,this.animated=y(e.glsl)}showImage({width:e,height:t,data:n}){(this.canvas.width!==e||this.canvas.height!==t)&&(this.canvas.width=e,this.canvas.height=t),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(n),e,t),0,0)}draw(e){if(!this.current?.ast)return;let t=performance.now(),{size:n}=this,r=l(this.current.ast,{width:n,time:e,budget:this.current.budget});this.canvas.width!==n&&(this.canvas.width=n,this.canvas.height=n),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(r.color),n,n),0,0);let i=performance.now()-t;i<40&&n<192?this.size=n+32:i>150&&n>64&&(this.size=n-32)}};function se(e,t=!1){if(!t){let t=e.getContext(`webgl2`,{antialias:!1,preserveDrawingBuffer:!0});if(t)return new ae(e,t)}let n=e.getContext(`2d`);if(!n)throw Error(`This browser can draw neither WebGL 2 nor a 2D canvas.`);return new oe(e,n)}var ce=`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;`;function le(e){return/\bvoid\s+main(Image)?\s*\(/.test(e)||/^\s*#version\b/m.test(e)}function ue(e){let t=e.replace(/^\s*#version[^\n]*\n?/m,``);return/\bvoid\s+mainImage\s*\(/.test(t)&&!/\bvoid\s+main\s*\(/.test(t)?`${ce}
#define iResolution vec3(u_resolution, 1.0)
#define iTime u_time
#define iTimeDelta 0.016
#define iFrame int(u_time * 60.0)
#define iMouse vec4(0.0)

${t}

void main() { mainImage(fragColor, gl_FragCoord.xy); }`:`${[`#version 300 es`,/\bprecision\s+\w+\s+float\b/.test(t)?``:`precision highp float;`,/\buniform\s+vec2\s+u_resolution\b/.test(t)?``:`uniform vec2 u_resolution;`,/\buniform\s+float\s+u_time\b/.test(t)?``:`uniform float u_time;`,/\bout\s+vec4\s+\w+/.test(t)?``:`out vec4 fragColor;`].filter(Boolean).join(`
`)}\n${t}`}function de(e){return e.replace(/^#version[^\n]*\n/m,``).replace(/^precision[^\n]*\n/m,``).replace(/^uniform vec2 u_resolution;\n/m,``).replace(/^uniform float u_time;\n/m,``).replace(/^out vec4 fragColor;\n/m,``).replace(/void main\(\)\s*\{/,`void mainImage(out vec4 fragColor, in vec2 fragCoord) {`).replace(/gl_FragCoord/g,`fragCoord`).replace(/u_resolution\.xy/g,`iResolution.xy`).replace(/u_resolution\.y/g,`iResolution.y`).replace(/\bu_resolution\b/g,`iResolution.xy`).replace(/\bu_time\b/g,`iTime`).replace(/^\n+/,`// Made with the GFL playground: https://suitzero.github.io/gfl/playground.html
`)}function fe(e,t,n=8){let r=Math.max(0,Math.ceil(Math.log2(t/Math.min(n,t)))),i=Math.max(e,r),a=[];for(let r=0;r<=i;r++)a.push({depth:Math.min(r,e),size:Math.min(n*2**r,t)});return a}function pe(e,t,n={}){let r=o(e,{depth:t.depth}),i=l(r,{width:t.size,...n});return{width:i.width,height:i.height,data:i.color}}a([1,2,1]);var b=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function me(e){return e.split(/\n\s*\n/).map(e=>`<p>${b(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``)}function x(e,t){let n=t.type===`vec3`?`[x y z]`:t.integer?`integer`:t.type,r=t.default===void 0?``:Array.isArray(t.default)?`[${t.default.join(` `)}]`:String(t.default);return`<li><code>:${b(e)}</code> <span class="dim">${b(n)}${r?` = ${b(r)}`:``}</span> ${b(t.doc)}</li>`}function he(){let t={},n={primitive:`Primitives`,transform:`Transforms`,csg:`Combining`,modifier:`Modifiers`,scene:`Scene`,"scene-item":`Scene items`};for(let[e,n]of Object.entries(d)){if(n.inert)continue;let[r,i]=n.children,a=i===0?``:i===1?` child`:r===0?` item…`:` child…`,o=Object.entries(n.params).filter(([,e])=>!e.inert);(t[n.category]??=[]).push(`
      <div class="ref-node">
        <div><code>(${b(e)}${a})</code> <span class="dim">${b(n.doc)}</span></div>
        ${o.length?`<ul>${o.map(([e,t])=>x(e,t)).join(``)}</ul>`:``}
      </div>`)}let r=Object.entries(m).map(([e,t])=>`<li><code>${b(e)}</code> <span class="dim">${b(t.doc)}</span></li>`).join(``),i=h.map(({name:e,rgb:t})=>`<span class="swatch" title="${e}"><i style="background: rgb(${t.join(`,`)})"></i>${e}</span>`).join(``);return`
    ${Object.entries(t).map(([e,t])=>`<h3>${n[e]??e}</h3>${t.join(``)}`).join(``)}
    <h3>Level of detail</h3>
    <p class="dim">Any shape also takes these two, always together:</p>
    <ul>${Object.entries(f).map(([e,t])=>x(e,t)).join(``)}</ul>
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
    <ul>${r}</ul>
    <p class="dim">Constants: ${Object.keys(e).map(e=>`<code>${e}</code>`).join(` `)}</p>
    <h3>Palette</h3>
    <div class="palette">${i}</div>`}var ge=[...new Set(g.map(e=>e.chapter))],_e=0,ve=ge.map(e=>`
  <div class="chapter">${b(e)}</div>
  ${g.filter(t=>t.chapter===e).map(e=>`
    <a class="lesson-link" href="#${e.id}" data-id="${e.id}"><span class="num">${++_e}</span>${b(e.title)}</a>`).join(``)}
`).join(``);document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> Playground <span class="dim">· learn the Geometric Function Language by editing it</span></div>
    <nav>
      <a href="./index.html">Photo → program</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <aside class="sidebar">${ve}</aside>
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
      <div class="tab-body" id="tab-reference">${he()}</div>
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
`;var S=e=>document.getElementById(e),C=S(`code`),w=S(`gutter`),T=S(`status`),E=S(`glsl-code`),ye=S(`tab-glsl`),D=S(`budget`),O=S(`play`),k=new Map,A=g[0],j=-1,M,N=null,P=!0,F=performance.now(),I=0,L=()=>P?(performance.now()-F)/1e3:I;function R(){let e=Number(D.value);return e>=100?1/0:e}function z(e){let t=S(`view`),n=document.createElement(`canvas`);if(n.id=`view`,e&&n.classList.add(`cpu`),t.replaceWith(n),M=se(n,e),S(`renderer`).textContent=M.kind===`webgl2`?`WebGL 2 · compiled GLSL`:`CPU · reference interpreter`,N)try{M.show(N)}catch(e){V(e.message,`error`)}}function B(){let e=C.value.split(`
`).length,t=``;for(let n=1;n<=e;n++)t+=`${n===j?`●`:``}${n}\n`;w.textContent=t,w.scrollTop=C.scrollTop}function V(e,t){T.textContent=e,T.className=`status ${t}`}var H=!1;function U(){M.kind===`cpu`&&!H&&(H=!0,setTimeout(()=>{H=!1,M.draw(L())},0))}function W(e,t){try{M.show(e)}catch(n){if(console.error(n),!t||M.kind===`cpu`)return V(n.message,`error`),!1;z(!0),M.show(e)}return N=e,!0}function G(){j=-1;try{if(le(C.value)){let e=ue(C.value);W({ast:null,glsl:e,budget:R()},!1)&&(E.textContent=e,V(`OK · raw GLSL${M.animated?` · animated`:``}`,`ok`))}else{let e=o(C.value),t=R(),n=re(e,t);W({ast:e,glsl:n,budget:t},!0)&&(E.textContent=n,V(M.animated?`OK · animated`:`OK`,`ok`),Q()?be(C.value):U())}}catch(e){e instanceof n&&e.line>0&&(j=e.line),V(e.message,`error`)}B()}async function K(e,t){try{await navigator.clipboard.writeText(e),S(`copy-note`).textContent=`${t} copied`}catch{let e=document.createRange();e.selectNodeContents(E),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),S(`copy-note`).textContent=`Selected; press Ctrl+C or ⌘C`}setTimeout(()=>{S(`copy-note`).textContent=``},2500)}S(`copy-glsl`).addEventListener(`click`,()=>{K(E.textContent??``,`GLSL`)}),S(`copy-shadertoy`).addEventListener(`click`,()=>{K(le(C.value)&&/\bmainImage\s*\(/.test(C.value)?C.value:de(E.textContent??``),`Shadertoy version`)});function q(e){C.value&&A&&k.set(A.id,C.value);let t=ee(e);A=t===null?te(e)??g[0]:{id:e,chapter:``,title:`A program from a link`,text:`This program came from a link, for example the photo search on the research demo page. Edit it like any lesson.`,code:t},S(`lesson-title`).textContent=A.title,S(`lesson-text`).innerHTML=me(A.text),C.value=k.get(A.id)??A.code,C.scrollTop=0,document.querySelectorAll(`.lesson-link`).forEach(e=>{e.classList.toggle(`active`,e.dataset.id===A.id)});let n=g.indexOf(A);S(`prev`).disabled=n===0,S(`next`).disabled=n===g.length-1,document.title=`${A.title} · GFL Playground`,G()}var J=0;C.addEventListener(`input`,()=>{B(),clearTimeout(J),J=window.setTimeout(G,200)}),C.addEventListener(`scroll`,()=>{w.scrollTop=C.scrollTop}),C.addEventListener(`keydown`,e=>{e.key===`Tab`&&!e.shiftKey&&(e.preventDefault(),C.setRangeText(`  `,C.selectionStart,C.selectionEnd,`end`),C.dispatchEvent(new Event(`input`)))}),S(`reset-code`).addEventListener(`click`,()=>{k.delete(A.id),C.value=A.code,G()}),S(`prev`).addEventListener(`click`,()=>{location.hash=g[Math.max(0,g.indexOf(A)-1)].id}),S(`next`).addEventListener(`click`,()=>{location.hash=g[Math.min(g.length-1,g.indexOf(A)+1)].id}),window.addEventListener(`hashchange`,()=>q(location.hash.slice(1))),O.addEventListener(`click`,()=>{P?(I=L(),P=!1):(F=performance.now()-I*1e3,P=!0),O.textContent=P?`Pause`:`Play`,U()}),S(`rewind`).addEventListener(`click`,()=>{F=performance.now(),I=0,U()}),D.addEventListener(`input`,()=>{S(`budget-value`).textContent=Number.isFinite(R())?String(R()):`∞`,G()}),S(`force-cpu`).addEventListener(`change`,e=>{let t=e.target.checked;!t&&Q()&&(Y.checked=!1,S(`anytime-status`).textContent=``),z(t),U()}),document.querySelectorAll(`.tab`).forEach(e=>{e.addEventListener(`click`,()=>{document.querySelectorAll(`.tab`).forEach(t=>t.classList.toggle(`active`,t===e)),S(`tab-reference`).hidden=e.dataset.tab!==`reference`,ye.hidden=e.dataset.tab!==`glsl`})});var Y=S(`anytime`),X=S(`grid`),Z=0,Q=()=>Y.checked;function be(e){let t=++Z,n=fe(ne(e),128),r=L(),i=R(),a=0,o=()=>{if(t!==Z||!Q()||!M.showImage)return;let s=n[a];try{M.showImage(pe(e,s,{time:r,budget:i}))}catch(e){V(e.message,`error`);return}let c=s.depth===0?`literals at the frame center`:`literals ${s.depth} level${s.depth>1?`s`:``} deep`;S(`anytime-status`).textContent=`step ${a+1}/${n.length} · ${c} · ${s.size}×${s.size}`,++a<n.length&&setTimeout(o,120)};o()}function xe(){let e=S(`canvas-box`),t=document.getElementById(`grid-overlay`);if(!X.checked){t?.remove();return}t||(t=document.createElement(`canvas`),t.id=`grid-overlay`,e.appendChild(t)),t.width=512,t.height=512;let n=t.getContext(`2d`);n.clearRect(0,0,512,512),n.strokeStyle=`rgba(255, 255, 255, 0.45)`,n.fillStyle=`rgba(255, 255, 255, 0.85)`,n.font=`13px ui-monospace, monospace`;for(let e=0;e<=8;e++)n.beginPath(),n.moveTo(e*64,0),n.lineTo(e*64,512),n.moveTo(0,e*64),n.lineTo(512,e*64),n.stroke();for(let e=0;e<8;e++)n.fillText(String(e),e*64+4,14),e>0&&n.fillText(String(e),4,e*64+14)}Y.addEventListener(`change`,()=>{S(`anytime-status`).textContent=``,Q()?(S(`force-cpu`).checked=!0,z(!0),S(`view`).classList.add(`anytime`)):S(`view`).classList.remove(`anytime`),G(),xe()}),X.addEventListener(`change`,xe),z(!1),q(location.hash.slice(1));var Se=0;function $(){S(`time`).textContent=`t = ${L().toFixed(1)} s`,N&&(M.kind===`webgl2`?M.draw(L()):P&&M.animated&&!Q()&&performance.now()-Se>120&&(Se=performance.now(),M.draw(L()))),requestAnimationFrame($)}requestAnimationFrame($);