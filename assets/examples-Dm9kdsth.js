import{n as e,t}from"./parser-Bz8BM73m.js";function n(e,t=1/0){let n=[];n.push(`#version 300 es`),n.push(`precision highp float;`),n.push(`uniform vec2 u_resolution;`),n.push(`uniform float u_time;`),n.push(`out vec4 fragColor;`),n.push(`float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0); }
float sdPlane(vec3 p, vec3 n, float h) { return dot(p,n) + h; }

float opUnion(float d1, float d2) { return min(d1,d2); }
float opSubtract(float d1, float d2) { return max(-d1,d2); }
float opIntersect(float d1, float d2) { return max(d1,d2); }
float opSmoothUnion(float d1, float d2, float k) {
    float h = clamp( 0.5 + 0.5*(d2-d1)/k, 0.0, 1.0 );
    return mix( d2, d1, h ) - k*h*(1.0-h);
}`);let r=``,i=[0,0,5],a=45,o=e;if(e.type===`scene`){let t=[];for(let n of e.children)n.type===`camera`?(n.params.position&&(i=n.params.position),n.params.fov!==void 0&&(a=n.params.fov)):n.type===`light`||t.push(n);o=t.length===1?t[0]:t.length>1?{type:`union`,children:t,params:{},cost:0}:null}let s=0;function c(e,t,n){if(n<(typeof e.params.cost==`number`?e.params.cost:0)&&e.params.fallback)return c(e.params.fallback,t,n);let r=`d${s++}`,i=``;if(e.type===`refine`)return e.children.length>0?c(e.children[0],t,n):{code:`    float ${r} = 9999.0;\n`,outVar:r};switch(e.type){case`sphere`:{let n=e.params.radius??1,a=``;if(e.params.center){let t=e.params.center;a=` - vec3(${t[0].toFixed(5)}, ${t[1].toFixed(5)}, ${t[2].toFixed(5)})`}i+=`    float ${r} = sdSphere(${t}${a}, ${n.toFixed(5)});\n`;break}case`box`:{let n=`vec3(1.0, 1.0, 1.0)`;if(e.params.size){let t=e.params.size;n=`vec3(${t[0].toFixed(5)}, ${t[1].toFixed(5)}, ${t[2].toFixed(5)})`}i+=`    float ${r} = sdBox(${t}, ${n});\n`;break}case`plane`:{let n=`vec3(0.0, 1.0, 0.0)`;if(e.params.normal){let t=e.params.normal;n=`vec3(${t[0].toFixed(5)}, ${t[1].toFixed(5)}, ${t[2].toFixed(5)})`}let a=e.params.offset??0;i+=`    float ${r} = sdPlane(${t}, ${n}, ${a.toFixed(5)});\n`;break}case`translate`:{let a=e.params.offset||[0,0,0],o=`vec3(${a[0].toFixed(5)}, ${a[1].toFixed(5)}, ${a[2].toFixed(5)})`,l=`p${s++}`;if(i+=`    vec3 ${l} = ${t} - ${o};\n`,e.children.length>0){let t=c(e.children[0],l,n);i+=t.code,i+=`    float ${r} = ${t.outVar};\n`}else i+=`    float ${r} = 9999.0;\n`;break}case`scale`:{let a=e.params.factor??1,o=`p${s++}`;if(i+=`    vec3 ${o} = ${t} / ${a.toFixed(5)};\n`,e.children.length>0){let t=c(e.children[0],o,n);i+=t.code,i+=`    float ${r} = ${t.outVar} * ${a.toFixed(5)};\n`}else i+=`    float ${r} = 9999.0;\n`;break}case`rotate`:{let a=e.params.axis||[0,1,0],o=e.params.angle||0,l=`p${s++}`;if(i+=`    vec3 ${l} = ${t};\n`,i+=`    {
`,i+=`        float a = ${o.toFixed(5)};\n`,i+=`        vec3 axis = normalize(vec3(${a[0].toFixed(5)}, ${a[1].toFixed(5)}, ${a[2].toFixed(5)}));\n`,i+=`        float s = sin(a); float c = cos(a); float oc = 1.0 - c;
`,i+=`        mat3 rot = mat3(
`,i+=`            oc * axis.x * axis.x + c,           oc * axis.x * axis.y - axis.z * s,  oc * axis.z * axis.x + axis.y * s,
`,i+=`            oc * axis.x * axis.y + axis.z * s,  oc * axis.y * axis.y + c,           oc * axis.y * axis.z - axis.x * s,
`,i+=`            oc * axis.z * axis.x - axis.y * s,  oc * axis.y * axis.z + axis.x * s,  oc * axis.z * axis.z + c
`,i+=`        );
`,i+=`        ${l} = rot * ${t};\n`,i+=`    }
`,e.children.length>0){let t=c(e.children[0],l,n);i+=t.code,i+=`    float ${r} = ${t.outVar};\n`}else i+=`    float ${r} = 9999.0;\n`;break}case`union`:case`subtract`:case`intersect`:case`smooth-union`:{if(e.children.length===0){i+=`    float ${r} = 9999.0;\n`;break}let a=``;for(let r=0;r<e.children.length;r++){let o=c(e.children[r],t,n);if(i+=o.code,r===0)a=o.outVar;else{let t=`d${s++}`;if(e.type===`union`)i+=`    float ${t} = opUnion(${a}, ${o.outVar});\n`;else if(e.type===`subtract`)i+=`    float ${t} = opSubtract(${o.outVar}, ${a});\n`;else if(e.type===`intersect`)i+=`    float ${t} = opIntersect(${a}, ${o.outVar});\n`;else if(e.type===`smooth-union`){let n=e.params.k??.1;i+=`    float ${t} = opSmoothUnion(${a}, ${o.outVar}, ${n.toFixed(5)});\n`}a=t}}i+=`    float ${r} = ${a};\n`;break}case`material`:if(e.children.length>0){let a=c(e.children[0],t,n);i+=a.code,i+=`    float ${r} = ${a.outVar};\n`}else i+=`    float ${r} = 9999.0;\n`;break;case`repeat`:{let a=e.params.count??1,o=e.params.axis||[1,0,0],l=e.params.spacing??1,u=`p${s++}`,d=`vec3(${o[0].toFixed(5)}, ${o[1].toFixed(5)}, ${o[2].toFixed(5)})`,f=a-1;if(i+=`    vec3 ${u} = ${t};\n`,i+=`    {
`,i+=`        vec3 ax = normalize(${d});\n`,i+=`        float proj = dot(${u}, ax);\n`,i+=`        float cellIndex = round(proj / ${l.toFixed(5)});\n`,i+=`        cellIndex = clamp(cellIndex, 0.0, ${f.toFixed(5)});\n`,i+=`        ${u} = ${u} - ax * (cellIndex * ${l.toFixed(5)});\n`,i+=`    }
`,e.children.length>0){let t=c(e.children[0],u,n);i+=t.code,i+=`    float ${r} = ${t.outVar};\n`}else i+=`    float ${r} = 9999.0;\n`;break}case`mirror`:{let a=e.params.axis||[1,0,0],o=`p${s++}`,l=`vec3(${a[0].toFixed(5)}, ${a[1].toFixed(5)}, ${a[2].toFixed(5)})`;if(i+=`    vec3 ${o} = ${t};\n`,i+=`    {
`,i+=`        vec3 ax = normalize(${l});\n`,i+=`        float d = dot(${o}, ax);\n`,i+=`        if (d < 0.0) ${o} -= 2.0 * d * ax;\n`,i+=`    }
`,e.children.length>0){let t=c(e.children[0],o,n);i+=t.code,i+=`    float ${r} = ${t.outVar};\n`}else i+=`    float ${r} = 9999.0;\n`;break}case`radialRepeat`:case`radial-repeat`:{let a=e.params.count??1,o=e.params.axis||[0,1,0],l=`p${s++}`,u=`vec3(${o[0].toFixed(5)}, ${o[1].toFixed(5)}, ${o[2].toFixed(5)})`;if(i+=`    vec3 ${l} = ${t};\n`,i+=`    {
`,i+=`        vec3 ax = normalize(${u});\n`,i+=`        vec3 up = abs(ax.y) < 0.999 ? vec3(0,1,0) : vec3(1,0,0);
`,i+=`        vec3 right = normalize(cross(up, ax));
`,i+=`        vec3 fwd = cross(ax, right);
`,i+=`        
`,i+=`        float pRight = dot(${l}, right);\n`,i+=`        float pFwd = dot(${l}, fwd);\n`,i+=`        float pAx = dot(${l}, ax);\n`,i+=`        
`,i+=`        float r = length(vec2(pRight, pFwd));
`,i+=`        float phi = atan(pRight, pFwd);
`,i+=`        
`,i+=`        float sector = 6.28318530718 / float(${a});\n`,i+=`        float halfSector = sector / 2.0;
`,i+=`        phi = mod(phi + halfSector, sector) - halfSector;
`,i+=`        
`,i+=`        pRight = r * sin(phi);
`,i+=`        pFwd = r * cos(phi);
`,i+=`        
`,i+=`        ${l} = right * pRight + fwd * pFwd + ax * pAx;\n`,i+=`    }
`,e.children.length>0){let t=c(e.children[0],l,n);i+=t.code,i+=`    float ${r} = ${t.outVar};\n`}else i+=`    float ${r} = 9999.0;\n`;break}default:i+=`    float ${r} = 9999.0;\n`}return{code:i,outVar:r}}if(o){let e=c(o,`p`,t);r=e.code+`    return ${e.outVar};`}else r=`    return 9999.0;`;return n.push(`
float map(vec3 p) {
${r}
}

vec3 calcNormal(vec3 p) {
    vec2 e = vec2(1.0, -1.0) * 0.5773 * 0.0005;
    return normalize(e.xyy*map(p + e.xyy) + 
                     e.yyx*map(p + e.yyx) + 
                     e.yxy*map(p + e.yxy) + 
                     e.xxx*map(p + e.xxx));
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
    
    vec3 ro = vec3(${i[0].toFixed(5)}, ${i[1].toFixed(5)}, ${i[2].toFixed(5)});
    vec3 ta = vec3(0.0, 0.0, 0.0);
    vec3 cw = normalize(ta - ro);
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));
    
    float fov = ${a.toFixed(5)};
    vec3 rd = normalize(uv.x * cu + uv.y * cv + cw * (1.0 / tan(fov * 0.5 * 3.14159 / 180.0)));
    
    float t = 0.0;
    float max_t = 100.0;
    for(int i=0; i<100; i++) {
        vec3 p = ro + rd * t;
        float d = map(p);
        if(d < 0.001) break;
        t += d;
        if(t > max_t) break;
    }
    
    if(t < max_t) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 lightDir = normalize(vec3(1.0, 2.0, 1.0));
        float diff = max(dot(n, lightDir), 0.0);
        float amb = 0.2;
        vec3 baseColor = vec3(1.0);
        vec3 color = baseColor * (diff + amb);
        fragColor = vec4(color, 1.0);
    } else {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    }
}
    `.trim()),n.join(`

`)}var r=[{id:`sphere-floor`,title:`Sphere + Plane`,description:`The two simplest primitives: a sphere resting on a floor plane, joined with union.`,gfl:`(scene
  (camera :position [0 1.5 5] :fov 45)
  (union
    (sphere :radius 1 :center [0 0 0])
    (plane :normal [0 1 0] :offset 1)))`},{id:`box`,title:`Box`,description:`Box primitive. :size is half-extents, so [0.8 0.8 0.8] is a 1.6-wide cube.`,gfl:`(scene
  (camera :position [2.5 2 4.5] :fov 45)
  (union
    (box :size [0.8 0.8 0.8])
    (plane :normal [0 1 0] :offset 0.8)))`},{id:`union`,title:`Union`,description:`CSG union: sphere, box, and floor merged into one surface (min of distances).`,gfl:`(scene
  (camera :position [0 2 6] :fov 45)
  (union
    (translate :offset [-1.1 0 0]
      (sphere :radius 0.9))
    (translate :offset [1.1 -0.2 0]
      (box :size [0.7 0.7 0.7]))
    (plane :normal [0 1 0] :offset 0.9)))`},{id:`subtract`,title:`Subtract`,description:`CSG subtract: a sphere carved out of a box. Children after the first are removed from it.`,gfl:`(scene
  (camera :position [2.5 2 4.5] :fov 45)
  (union
    (subtract
      (box :size [1 1 1])
      (translate :offset [0.7 0.7 0.7]
        (sphere :radius 0.95)))
    (plane :normal [0 1 0] :offset 1)))`},{id:`intersect`,title:`Intersect`,description:`CSG intersect: only the volume shared by the sphere and the box survives.`,gfl:`(scene
  (camera :position [2.5 2 4.5] :fov 45)
  (union
    (intersect
      (sphere :radius 1.25)
      (box :size [0.85 0.85 0.85]))
    (plane :normal [0 1 0] :offset 0.85)))`},{id:`smooth-union`,title:`Smooth Union`,description:`Metaball blend: smooth-union with :k 0.6 melts two spheres into each other.`,gfl:`(scene
  (camera :position [0 1.5 5.5] :fov 45)
  (union
    (smooth-union :k 0.6
      (translate :offset [-0.8 0 0]
        (sphere :radius 0.85))
      (translate :offset [0.8 0.25 0]
        (sphere :radius 0.65)))
    (plane :normal [0 1 0] :offset 0.85)))`},{id:`transforms`,title:`Translate / Rotate / Scale`,description:`Transforms nest: this box is scaled, rotated around Z, then moved. Angle is radians.`,gfl:`(scene
  (camera :position [0 1.5 6] :fov 45)
  (union
    (translate :offset [0 0.3 0]
      (rotate :axis [0 0 1] :angle 0.6
        (scale :factor 1.4
          (box :size [0.7 0.35 0.35]))))
    (plane :normal [0 1 0] :offset 1)))`},{id:`repeat`,title:`Repeat`,description:`One sphere repeated 5 times along X. The outer translate re-centers the row.`,gfl:`(scene
  (camera :position [0 2 7] :fov 45)
  (union
    (translate :offset [-2.2 0 0]
      (repeat :count 5 :axis [1 0 0] :spacing 1.1
        (sphere :radius 0.45)))
    (plane :normal [0 1 0] :offset 0.45)))`},{id:`mirror`,title:`Mirror`,description:`Write one sphere, get two: mirror folds space across the YZ plane.`,gfl:`(scene
  (camera :position [0 1.5 5.5] :fov 45)
  (union
    (mirror :axis [1 0 0]
      (translate :offset [1.2 0 0]
        (sphere :radius 0.8)))
    (plane :normal [0 1 0] :offset 0.8)))`},{id:`radial-repeat`,title:`Radial Repeat`,description:`A crown of 8 boxes from one box repeated around the Y axis.`,gfl:`(scene
  (camera :position [0 3.2 6] :fov 45)
  (union
    (radial-repeat :count 8 :axis [0 1 0]
      (translate :offset [1.6 0 0]
        (box :size [0.25 0.6 0.25])))
    (plane :normal [0 1 0] :offset 0.6)))`},{id:`budget-lod`,title:`Budget LOD (refine/fallback)`,description:`Anytime rendering: below budget 50 the detailed crown falls back to a cheap sphere. Drag the budget slider under the canvas.`,gfl:`(scene
  (camera :position [0 2.5 6.5] :fov 45)
  (union
    (union :cost 50 :fallback (sphere :radius 1.1)
      (radial-repeat :count 12 :axis [0 1 0]
        (translate :offset [1.5 0 0]
          (sphere :radius 0.42)))
      (sphere :radius 0.7))
    (plane :normal [0 1 0] :offset 1.1)))`},{id:`snowman`,title:`Showcase: Snowman`,description:`Everything together: smooth-union body, subtracted eyes, rotated box nose, mirrored arms.`,gfl:`(scene
  (camera :position [0 1.8 6.5] :fov 45)
  (union
    (subtract
      (smooth-union :k 0.35
        (translate :offset [0 -0.55 0]
          (sphere :radius 1.05))
        (translate :offset [0 0.95 0]
          (sphere :radius 0.68)))
      (translate :offset [-0.24 1.1 0.58]
        (sphere :radius 0.11))
      (translate :offset [0.24 1.1 0.58]
        (sphere :radius 0.11)))
    (translate :offset [0 0.88 0.78]
      (rotate :axis [1 0 0] :angle 1.35
        (box :size [0.09 0.09 0.34])))
    (mirror :axis [1 0 0]
      (translate :offset [1.25 0.15 0]
        (rotate :axis [0 0 1] :angle 0.7
          (box :size [0.55 0.07 0.07]))))
    (plane :normal [0 1 0] :offset 1.6)))`}],i=`#version 300 es
layout(location = 0) in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`,a=class{gl;program=null;vao;canvas;constructor(e){this.canvas=e;let t=e.getContext(`webgl2`);if(!t)throw Error(`WebGL2 is not available in this browser.`);this.gl=t;let n=t.createVertexArray();if(!n)throw Error(`Failed to create VAO`);this.vao=n,t.bindVertexArray(n);let r=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,r),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0),t.bindVertexArray(null)}draw(e){let{gl:t,canvas:n}=this,r=(e,n)=>{let r=t.createShader(e);if(!r)throw Error(`Failed to create shader`);if(t.shaderSource(r,n),t.compileShader(r),!t.getShaderParameter(r,t.COMPILE_STATUS)){let e=t.getShaderInfoLog(r);throw t.deleteShader(r),Error(`GLSL compile error: ${e}`)}return r},a=r(t.VERTEX_SHADER,i),o=r(t.FRAGMENT_SHADER,e),s=t.createProgram();if(!s)throw Error(`Failed to create program`);if(t.attachShader(s,a),t.attachShader(s,o),t.linkProgram(s),t.deleteShader(a),t.deleteShader(o),!t.getProgramParameter(s,t.LINK_STATUS)){let e=t.getProgramInfoLog(s);throw t.deleteProgram(s),Error(`GLSL link error: ${e}`)}this.program&&t.deleteProgram(this.program),this.program=s,t.viewport(0,0,n.width,n.height),t.useProgram(s),t.bindVertexArray(this.vao),t.uniform2f(t.getUniformLocation(s,`u_resolution`),n.width,n.height),t.uniform1f(t.getUniformLocation(s,`u_time`),0),t.drawArrays(t.TRIANGLES,0,6),t.bindVertexArray(null)}};function o(e){return e.replace(/[&<>"']/g,e=>`&#${e.charCodeAt(0)};`)}var s=document.querySelector(`#app`);s.innerHTML=`
  <header>
    <h1>GFL <span>Examples</span></h1>
    <p>SDF scenes in an S-expression language, compiled to GLSL and raymarched live.
       Click an example, edit the code, watch it re-render.</p>
  </header>
  <main>
    <section id="stage">
      <div id="stage-head">
        <h2 id="current-title"></h2>
        <p id="current-desc"></p>
      </div>
      <div id="stage-body">
        <div id="canvas-wrap">
          <canvas id="main-canvas" width="720" height="540"></canvas>
          <div id="budget-row">
            <label for="budget">Budget</label>
            <input id="budget" type="range" min="1" max="100" value="100" />
            <span id="budget-value">100</span>
          </div>
          <p class="hint">Budget drives <code>:cost</code>/<code>:fallback</code> LOD — try it on the Budget LOD example.</p>
        </div>
        <div id="editor-wrap">
          <textarea id="editor" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
          <div id="editor-bar">
            <button id="run" type="button">Run (Ctrl+Enter)</button>
            <span id="status"></span>
          </div>
          <pre id="error" hidden></pre>
          <details id="glsl-details">
            <summary>Generated GLSL</summary>
            <pre id="glsl"></pre>
          </details>
        </div>
      </div>
    </section>
    <section id="gallery-section">
      <h2>Gallery</h2>
      <div id="gallery"></div>
    </section>
  </main>
  <footer>GFL — suitzero/gfl · rendered in your browser with WebGL2</footer>
`;var c=document.querySelector(`#editor`),l=document.querySelector(`#error`),u=document.querySelector(`#status`),d=document.querySelector(`#glsl`),f=document.querySelector(`#current-title`),p=document.querySelector(`#current-desc`),m=document.querySelector(`#budget`),h=document.querySelector(`#budget-value`),g=document.querySelector(`#main-canvas`),_=document.querySelector(`#gallery`),v=null;try{v=new a(g)}catch(e){l.hidden=!1,l.textContent=e instanceof Error?e.message:String(e)}function y(){let e=g.getBoundingClientRect(),t=Math.min(window.devicePixelRatio||1,2),n=Math.max(2,Math.round(e.width*t)),r=Math.round(n*3/4);(g.width!==n||g.height!==r)&&(g.width=n,g.height=r)}function b(){let r=Number(m.value);h.textContent=String(r);try{let t=n(e(c.value),r);d.textContent=t,v&&(y(),v.draw(t)),l.hidden=!0,u.textContent=`compiled OK`,u.className=`ok`}catch(e){let n=e instanceof t?`${e.message}`:e instanceof Error?e.message:String(e);l.hidden=!1,l.textContent=n,u.textContent=`error — showing last good frame`,u.className=`bad`}}var x;function S(){window.clearTimeout(x),x=window.setTimeout(b,350)}c.addEventListener(`input`,S),c.addEventListener(`keydown`,e=>{if((e.ctrlKey||e.metaKey)&&e.key===`Enter`&&(e.preventDefault(),b()),e.key===`Tab`){e.preventDefault();let{selectionStart:t,selectionEnd:n,value:r}=c;c.value=`${r.slice(0,t)}  ${r.slice(n)}`,c.selectionStart=c.selectionEnd=t+2,S()}}),document.querySelector(`#run`).addEventListener(`click`,b),m.addEventListener(`input`,S),window.addEventListener(`resize`,S);function C(e,t){f.textContent=e.title,p.textContent=e.description,c.value=e.gfl,history.replaceState(null,``,`#${e.id}`),document.querySelectorAll(`.card`).forEach(t=>t.classList.toggle(`active`,t.dataset.id===e.id)),b(),t&&document.querySelector(`#stage`).scrollIntoView({behavior:`smooth`,block:`start`})}function w(){let t=new Map;try{let i=document.createElement(`canvas`);i.width=384,i.height=288;let o=new a(i);for(let a of r)try{o.draw(n(e(a.gfl),100)),t.set(a.id,i.toDataURL(`image/png`))}catch{}}catch{}return t}var T=w();for(let e of r){let t=document.createElement(`button`);t.type=`button`,t.className=`card`,t.dataset.id=e.id;let n=T.get(e.id);t.innerHTML=`
    ${n?`<img alt="${o(e.title)} render" src="${n}" />`:`<div class="no-thumb">no WebGL2</div>`}
    <span class="card-title">${o(e.title)}</span>
    <span class="card-desc">${o(e.description)}</span>
  `,t.addEventListener(`click`,()=>C(e,!0)),_.appendChild(t)}C(r.find(e=>e.id===location.hash.slice(1))??r[0],!1);