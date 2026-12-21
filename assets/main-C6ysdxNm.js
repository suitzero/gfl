import{n as e,r as t}from"./parser-Bz8BM73m.js";var n=`
float sdSphere(vec3 p, float s) {
    return length(p) - s;
}

float sdPlane(vec3 p, vec3 n, float h) {
    return dot(p, n) + h;
}

float map(vec3 p) {
    float sphere1 = sdSphere(p - vec3(-1.0, 1.0, 0.0), u_sphereRadius);
    float sphere2 = sdSphere(p - vec3(1.0, 1.0, 0.0), 1.0);
    float floorPlane = sdPlane(p, vec3(0.0, 1.0, 0.0), 0.0);
    
    return min(min(sphere1, sphere2), floorPlane);
}
`;function r(){return`#version 300 es
    in vec2 a_position;
    out vec2 v_uv;
    void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `}function i(){return`#version 300 es
    precision highp float;
    
    in vec2 v_uv;
    out vec4 outColor;
    
    uniform vec2 u_resolution;
    uniform vec3 u_cameraPos;
    uniform vec3 u_cameraDir;
    uniform vec3 u_cameraUp;
    uniform vec3 u_lightDir;
    uniform vec3 u_lightColor;
    uniform float u_budget; // 1.0 to 100.0
    uniform float u_sphereRadius;
    
    // Configurable parameters
    const int BASE_MAX_STEPS = 100;
    const float MAX_DIST = 100.0;
    const float SURF_DIST = 0.001;
    
    ${n}
    
    vec3 getNormal(vec3 p, float budget) {
        float d = map(p);
        // At budget=100 -> e=0.001, at budget=1 -> e=0.01
        float e_val = mix(0.01, 0.001, (budget - 1.0) / 99.0);
        vec2 e = vec2(e_val, 0.0);
        vec3 n = d - vec3(
            map(p - e.xyy),
            map(p - e.yxy),
            map(p - e.yyx)
        );
        return normalize(n);
    }
    
    float raymarch(vec3 ro, vec3 rd, int max_steps) {
        float dO = 0.0;
        for(int i = 0; i < max_steps; i++) {
            vec3 p = ro + rd * dO;
            float dS = map(p);
            dO += dS;
            if(dO > MAX_DIST || dS < SURF_DIST) break;
        }
        return dO;
    }
    
    void main() {
        vec2 uv = (v_uv - 0.5) * 2.0;
        uv.x *= u_resolution.x / u_resolution.y;
        
        vec3 ro = u_cameraPos;
        
        // Setup camera basis
        vec3 w = normalize(u_cameraDir);
        vec3 u = normalize(cross(w, u_cameraUp));
        vec3 v = cross(u, w);
        
        // Ray direction
        vec3 rd = normalize(uv.x * u + uv.y * v + 1.5 * w);
        
        float budget_t = (u_budget - 1.0) / 99.0;
        int max_steps = int(mix(10.0, float(BASE_MAX_STEPS), budget_t));
        
        float d = raymarch(ro, rd, max_steps);
        
        vec3 color = vec3(0.0);
        
        if(d < MAX_DIST) {
            vec3 p = ro + rd * d;
            vec3 n = getNormal(p, u_budget);
            
            // Lighting
            vec3 l = normalize(u_lightDir);
            
            // Diffuse
            float dif = clamp(dot(n, l), 0.0, 1.0);
            
            // Specular (simple Phong) - only compute if budget is reasonable
            float spec = 0.0;
            if (u_budget > 20.0) {
                vec3 viewDir = normalize(ro - p);
                vec3 reflectDir = reflect(-l, n);
                spec = pow(max(dot(viewDir, reflectDir), 0.0), 32.0);
            }
            
            // Shadows - skip if budget is very low, reduce steps if low
            if (u_budget > 10.0) {
                int shadow_steps = int(mix(5.0, float(BASE_MAX_STEPS), budget_t));
                float dShadow = raymarch(p + n * SURF_DIST * 2.0, l, shadow_steps);
                if(dShadow < MAX_DIST) {
                    // Soften shadows at low budget by blending dif instead of harsh multiply
                    float shadow_intensity = mix(0.5, 0.1, budget_t);
                    dif *= shadow_intensity;
                    spec = 0.0;
                }
            }
            
            // Combine
            vec3 ambient = vec3(0.05);
            color = ambient + u_lightColor * (dif * vec3(0.8) + spec * vec3(0.5));
            
            // Gamma correction
            color = pow(color, vec3(1.0/2.2));
        } else {
            // Background color
            color = vec3(0.1, 0.1, 0.15);
        }
        
        outColor = vec4(color, 1.0);
    }
  `}function a(e){let t=0;for(;t===0;)t=e();let n=e();return Math.sqrt(-2*Math.log(t))*Math.cos(2*Math.PI*n)}function o(e,t){if(e<=0)return 0;if(e<30){let n=Math.exp(-e),r=0,i=1;do r++,i*=t();while(i>n);return r-1}{let n=a(t);return Math.max(0,Math.round(e+n*Math.sqrt(e)))}}function s(e,t,n=Math.random){return e<=0||t<=0?0:o(e*t,n)/t}function c(e,t,n,r=Math.random){return e.map(e=>{let i=0,a=0,o=Math.sqrt(t/e),c=Math.sqrt(e*t);for(let o=0;o<n;o++){let n=s(t,e,r);i+=n;let o=n-t;a+=o*o}let l=i/n,u=a/n,d=Math.sqrt(u),f=u+2*t*l-t*t-l*l,p=Math.sqrt(Math.max(0,f));return{N:e,simulatedError:d,theoreticalError:o,simulatedSNR:p>0?l/p:0,theoreticalSNR:c}})}var l,u,d,f,p,m=1e6,h=0;function g(e){m=e,_()}function _(){let e=document.getElementById(`metrics`);if(!e)return;let t=e.querySelector(`h2`);e.innerHTML=``,t?e.appendChild(t):(t=document.createElement(`h2`),t.textContent=`Metrics`,e.appendChild(t));let n=c([m],1,1e3)[0],r=document.createElement(`div`);r.innerHTML=`
        <div><strong>Photon Budget (N):</strong> ${m>1e3?m.toExponential(2):Math.round(m)}</div>
        <div><strong>Theoretical SNR:</strong> ${n.theoreticalSNR.toFixed(2)}</div>
        <div><strong>Measured Noise:</strong> ${n.simulatedError.toFixed(4)}</div>
    `,e.appendChild(r)}function v(e,t,n){let r=e.createShader(t);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))throw console.error(e.getShaderInfoLog(r)),e.deleteShader(r),Error(`Shader compile error`);return r}function y(){p=document.getElementById(`render-canvas`);let e=document.getElementById(`render`);if(!p||!e){setTimeout(y,100);return}l=document.createElement(`canvas`),l.id=`photon-overlay`,l.style.position=`absolute`,l.style.top=p.offsetTop+`px`,l.style.left=p.offsetLeft+`px`,l.style.width=p.offsetWidth+`px`,l.style.height=p.offsetHeight+`px`,l.style.pointerEvents=`none`,window.addEventListener(`resize`,()=>{l.style.top=p.offsetTop+`px`,l.style.left=p.offsetLeft+`px`,l.style.width=p.offsetWidth+`px`,l.style.height=p.offsetHeight+`px`}),p.style.opacity=`0`,e.appendChild(l);let t=l.getContext(`webgl2`);if(!t)return;u=t;let n=v(u,u.VERTEX_SHADER,`#version 300 es
    in vec2 a_position;
    out vec2 v_uv;
    void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
    }`),r=v(u,u.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 v_uv;
    out vec4 outColor;
    
    uniform sampler2D u_tex;
    uniform float u_n;
    uniform float u_time;
    
    float hash(vec3 p) {
        p  = fract(p * .1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
    }
    
    void main() {
        vec2 uv = v_uv;
        uv.y = 1.0 - uv.y; // flip Y for canvas texture
        vec4 color = texture(u_tex, uv);
        
        float noiseMag = 1.0 / sqrt(u_n);
        
        float r1 = hash(vec3(v_uv * 1000.0, u_time)) - 0.5;
        float r2 = hash(vec3(v_uv * 1000.0, u_time + 1.0)) - 0.5;
        float r3 = hash(vec3(v_uv * 1000.0, u_time + 2.0)) - 0.5;
        
        vec3 noise = vec3(r1, r2, r3) * noiseMag * sqrt(max(color.rgb, 0.0)) * 5.0; 
        
        outColor = vec4(clamp(color.rgb + noise, 0.0, 1.0), 1.0);
    }`);d=u.createProgram(),u.attachShader(d,n),u.attachShader(d,r),u.linkProgram(d);let i=u.createVertexArray();u.bindVertexArray(i);let a=u.createBuffer();u.bindBuffer(u.ARRAY_BUFFER,a),u.bufferData(u.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),u.STATIC_DRAW);let o=u.getAttribLocation(d,`a_position`);u.enableVertexAttribArray(o),u.vertexAttribPointer(o,2,u.FLOAT,!1,0,0),f=u.createTexture(),u.bindTexture(u.TEXTURE_2D,f),u.texParameteri(u.TEXTURE_2D,u.TEXTURE_WRAP_S,u.CLAMP_TO_EDGE),u.texParameteri(u.TEXTURE_2D,u.TEXTURE_WRAP_T,u.CLAMP_TO_EDGE),u.texParameteri(u.TEXTURE_2D,u.TEXTURE_MIN_FILTER,u.NEAREST),u.texParameteri(u.TEXTURE_2D,u.TEXTURE_MAG_FILTER,u.NEAREST);let s=()=>{h+=1,(l.width!==p.width||l.height!==p.height)&&(l.width=p.width,l.height=p.height,u.viewport(0,0,l.width,l.height)),u.useProgram(d),u.bindVertexArray(i),u.activeTexture(u.TEXTURE0),u.bindTexture(u.TEXTURE_2D,f),u.texImage2D(u.TEXTURE_2D,0,u.RGBA,u.RGBA,u.UNSIGNED_BYTE,p),u.uniform1i(u.getUniformLocation(d,`u_tex`),0),u.uniform1f(u.getUniformLocation(d,`u_n`),m),u.uniform1f(u.getUniformLocation(d,`u_time`),h),u.drawArrays(u.TRIANGLES,0,6),requestAnimationFrame(s)};requestAnimationFrame(s),_()}function b(e,t){let n=document.getElementById(`controls`);if(!n){console.warn(`Controls container not found, cannot setup budget UI.`);return}let r=document.createElement(`div`);r.style.marginTop=`10px`,r.style.display=`flex`,r.style.flexDirection=`column`,r.style.gap=`5px`;let i=document.createElement(`label`);i.htmlFor=`budget-slider`,i.textContent=`Structural Budget: 100`;let a=document.createElement(`input`);a.id=`budget-slider`,a.type=`range`,a.min=`1`,a.max=`100`,a.value=`100`,a.style.width=`100%`,a.addEventListener(`input`,t=>{let n=parseInt(t.target.value,10);i.textContent=`Structural Budget: ${n}`,e(n)}),r.appendChild(i),r.appendChild(a);let o=document.createElement(`label`);o.htmlFor=`photon-budget-slider`,o.textContent=`Photon Budget (N): 1.00e+6`;let s=document.createElement(`input`);s.id=`photon-budget-slider`,s.type=`range`,s.min=`0`,s.max=`6`,s.step=`0.01`,s.value=`6`,s.style.width=`100%`,s.addEventListener(`input`,e=>{let t=10**parseFloat(e.target.value);o.textContent=`Photon Budget (N): ${t>1e3?t.toExponential(2):Math.round(t)}`,g(t)}),r.appendChild(o),r.appendChild(s);let c=document.createElement(`button`);return c.textContent=`Run Budget Sweep`,c.style.marginTop=`10px`,c.style.width=`100%`,c.style.padding=`8px`,c.style.cursor=`pointer`,t&&c.addEventListener(`click`,()=>{t()}),r.appendChild(c),n.appendChild(r),y(),{setSweepProgress:e=>{e===null?(c.disabled=!1,c.textContent=`Run Budget Sweep`):(c.disabled=!0,c.textContent=`Sweeping... ${Math.round(e*100)}%`)}}}function x(e,t){let n=[],r=e;for(;r;)n.push(r),r=r.fallback;let i=n[n.length-1];for(let e=n.length-1;e>=0;e--){let r=n[e];t>=(r.qualityLevel??0)&&(i=r)}let a=i.children.map(e=>x(e,t));return{...i,children:a,fallback:void 0}}function S(e,t){if(e.width!==t.width||e.height!==t.height)throw Error(`Dimension mismatch: target is ${e.width}x${e.height}, render is ${t.width}x${t.height}`);if(e.data.length!==t.data.length)throw Error(`Data length mismatch: target has ${e.data.length} elements, render has ${t.data.length} elements`)}function C(e,t){S(e,t);let n=e.data.length;if(n===0)return 0;let r=0;for(let i=0;i<n;i++){let n=e.data[i]-t.data[i];r+=n*n}return r/n}function w(e){switch(e.type){case`sphere`:case`box`:case`plane`:case`union`:case`translate`:case`rotate`:case`scale`:case`repeat`:case`mirror`:case`radialRepeat`:case`radial-repeat`:return 1;case`smooth-union`:return 3;case`noise`:return 10;case`reflection`:return 20;default:return 1}}function T(e){let t=w(e);if(e.children&&e.children.length>0)for(let n of e.children)t+=T(n);return t}function E(e,t,n){let r=n(e,100),i=[];for(let a of t){let t=n(e,a),o=C(r.data,t.data),s=T(x(e,a));i.push({budget:a,error:o,cost:s,frameTime:t.timeMs})}return i}async function D(e,t,n,r){let i=n(e,100),a=[];for(let o=0;o<t.length;o++){let s=t[o];await new Promise(e=>setTimeout(e,0));let c=n(e,s),l=C(i.data,c.data),u=T(x(e,s));a.push({budget:s,error:l,cost:u,frameTime:c.timeMs}),r&&r((o+1)/t.length)}return a}var O=class{canvas;ctx;curves=[];currentBudget=100;container;renderer;constructor(e,t){this.container=e,this.renderer=t,this.canvas=document.createElement(`canvas`),this.canvas.style.width=`100%`,this.canvas.style.height=`100%`,this.canvas.style.minHeight=`200px`,this.canvas.width=400,this.canvas.height=300;let n=this.canvas.getContext(`2d`);if(!n)throw Error(`Could not get 2d context for metrics graph`);this.ctx=n,this.container.appendChild(this.canvas),this.recomputeCurves()}updateBudget(e){this.currentBudget=e,this.draw()}recomputeCurves(){if(!this.renderer.originalAST){this.drawEmpty();return}let e=[1,2,5,10,20,40,60,80,100],t=this.currentBudget,n=(e,t)=>{this.renderer.setBudget(t);let n=performance.now();this.renderer.render(0);let r=performance.now();return{data:this.renderer.getPixels(),timeMs:r-n}};this.curves=E(this.renderer.originalAST,e,n),this.renderer.setBudget(t),this.draw()}async runSweep(e){if(!this.renderer.originalAST)return;let t=[1,2,5,10,20,40,60,80,100],n=this.currentBudget,r=(e,t)=>{this.renderer.setBudget(t);let n=performance.now();this.renderer.render(0);let r=performance.now();return{data:this.renderer.getPixels(),timeMs:r-n}};e&&e(0),this.curves=await D(this.renderer.originalAST,t,r,t=>{e&&e(t),this.draw()}),this.renderer.setBudget(n),e&&e(null),this.draw()}drawEmpty(){let{ctx:e,canvas:t}=this;e.clearRect(0,0,t.width,t.height),e.fillStyle=`#ccc`,e.font=`16px sans-serif`,e.textAlign=`center`,e.fillText(`No AST to measure.`,t.width/2,t.height/2)}draw(){if(this.curves.length===0)return;let{ctx:e,canvas:t}=this,n=t.width,r=t.height;e.clearRect(0,0,n,r),e.fillStyle=`#222`,e.fillRect(0,0,n,r),e.strokeStyle=`#fff`,e.lineWidth=1,e.beginPath(),e.moveTo(40,40),e.lineTo(40,r-40),e.lineTo(n-40,r-40),e.stroke(),e.fillStyle=`#fff`,e.font=`12px sans-serif`,e.textAlign=`center`,e.fillText(`Budget (1-100)`,n/2,r-10),e.save(),e.translate(15,r/2),e.rotate(-Math.PI/2),e.fillText(`Value`,0,0),e.restore();let i=Math.max(...this.curves.map(e=>e.error),1e-5),a=Math.max(...this.curves.map(e=>e.cost),1),o=Math.max(...this.curves.map(e=>e.frameTime),1),s=n-80,c=r-80,l=e=>40+e/100*s,u=(t,n,i)=>{e.strokeStyle=t,e.lineWidth=2,e.beginPath(),this.curves.forEach((t,a)=>{let o=l(t.budget),s=r-40-n(t)/i*c;a===0?e.moveTo(o,s):e.lineTo(o,s)}),e.stroke()};u(`#ff4444`,e=>e.error,i),u(`#44ff44`,e=>e.cost,a),u(`#4444ff`,e=>e.frameTime,o),e.textAlign=`left`,e.fillStyle=`#ff4444`,e.fillText(`Error`,50,50),e.fillStyle=`#44ff44`,e.fillText(`Cost`,50,65),e.fillStyle=`#4444ff`,e.fillText(`Frame Time`,50,80);let d=l(this.currentBudget);e.strokeStyle=`#fff`,e.lineWidth=1,e.setLineDash([5,5]),e.beginPath(),e.moveTo(d,40),e.lineTo(d,r-40),e.stroke(),e.setLineDash([]);let f=this.curves.reduce((e,t)=>Math.abs(t.budget-this.currentBudget)<Math.abs(e.budget-this.currentBudget)?t:e),p=r-40-f.error/i*c;e.fillStyle=`#fff`,e.beginPath(),e.arc(d,p,4,0,Math.PI*2),e.fill()}};function k(e){let t=document.getElementById(`metrics`);return t?new O(t,e):(console.warn(`Metrics container not found.`),null)}var A=[{id:`scene-a-simple`,name:`Sphere and Floor`,description:`A simple scene with a sphere and a floor plane.`,gfl:`(scene
  (camera :position [0 2 5] :fov 45)
  (union
    (sphere :radius 1.0 :center [0 1 0])
    (plane :normal [0 1 0] :offset 0)
  )
)`},{id:`scene-b-robot`,name:`Multi-primitive Robot`,description:`A multi-primitive character/robot composed of spheres and boxes with material colors.`,gfl:`(scene
  (camera :position [0 2 8] :fov 45)
  (union
    (material :color [0.8 0.8 0.8]
      (plane :normal [0 1 0] :offset 0)
    )
    (translate :offset [0 1.5 0]
      (union
        (material :color [0.2 0.5 0.8]
          (box :size [0.5 0.5 0.5])
        )
        (translate :offset [0 0.8 0]
          (material :color [0.9 0.1 0.1]
            (sphere :radius 0.4)
          )
        )
      )
    )
  )
)`},{id:`scene-c-complex`,name:`Repeating Complex Object`,description:`A long naive program creating a complex repeating pattern.`,gfl:`(scene
  (camera :position [0 5 10] :fov 45)
  (union
    (plane :normal [0 1 0] :offset 0)
    (translate :offset [-2 1 0] (sphere :radius 1))
    (translate :offset [0 1 0] (sphere :radius 1))
    (translate :offset [2 1 0] (sphere :radius 1))
    (translate :offset [-2 3 0] (sphere :radius 1))
    (translate :offset [0 3 0] (sphere :radius 1))
    (translate :offset [2 3 0] (sphere :radius 1))
  )
)`}];function j(e){return A.find(t=>t.id===e)?.gfl}var M=class{container;renderer;lastUpdate=0;frames=0;fps=0;constructor(e,t){this.renderer=t,this.container=document.createElement(`div`),this.container.style.position=`absolute`,this.container.style.top=`10px`,this.container.style.right=`10px`,this.container.style.padding=`10px`,this.container.style.backgroundColor=`rgba(0, 0, 0, 0.7)`,this.container.style.color=`#fff`,this.container.style.fontFamily=`monospace`,this.container.style.fontSize=`12px`,this.container.style.pointerEvents=`none`,this.container.style.zIndex=`1000`,this.container.style.borderRadius=`5px`,this.container.style.whiteSpace=`pre`,e.style.position=`relative`,e.appendChild(this.container)}update(e){let t=performance.now();this.frames++,t-this.lastUpdate>=1e3&&(this.fps=Math.round(this.frames*1e3/(t-this.lastUpdate)),this.frames=0,this.lastUpdate=t);let{activeAST:n,originalAST:r,currentBudget:i,shaderCompileTimeMs:a}=this.renderer,o=n?T(n):0,s=[];if(r){let e=x(r,i),t=e=>{e.qualityLevel!==void 0&&s.push(e.qualityLevel),e.children.forEach(t)};t(e)}let c=s.length>0?s.join(`, `):`0`,l=(i-1)/99,u=Math.floor(10+90*l),d=this.renderer.refinableRadius.interval,f=`N/A`;d&&(f=`[${d[0].toFixed(3)}, ${d[1].toFixed(3)}] (w=${(d[1]-d[0]).toFixed(3)})`),this.container.textContent=`
FPS               : ${this.fps}
Frame Time (ms)   : ${e.toFixed(2)}
Shader Compile(ms): ${a.toFixed(2)}
AST Cost          : ${o}
Selected LOD      : [${c}]
Raymarch Steps    : ${u}
Sphere Radius Int.: ${f}
`.trim()}},N=class{value;errorBound;cost;interval;exactValue;initialWidth;constructor(e,t=1,n=1){this.exactValue=e,this.initialWidth=t,this.value=0,this.errorBound=0,this.cost=0,this.refine(n)}refine(e){e<1&&(e=1);let t=this.initialWidth/e/2;return this.interval=[this.exactValue-t,this.exactValue+t],this.errorBound=t,this.cost=e,this.value=this.interval[1],this.value}},P=class{container;renderer;visible=!1;constructor(e,t){this.renderer=t,this.container=document.createElement(`div`),this.container.style.position=`absolute`,this.container.style.bottom=`20px`,this.container.style.left=`20px`,this.container.style.padding=`15px`,this.container.style.backgroundColor=`rgba(20, 30, 40, 0.9)`,this.container.style.color=`#fff`,this.container.style.fontFamily=`sans-serif`,this.container.style.fontSize=`13px`,this.container.style.borderRadius=`8px`,this.container.style.border=`1px solid #555`,this.container.style.display=`none`,this.container.style.zIndex=`1000`,this.container.style.pointerEvents=`none`,this.container.style.width=`300px`,e.style.position=`relative`,e.appendChild(this.container);let n=e.querySelector(`canvas`);n&&n.addEventListener(`click`,()=>{this.visible=!this.visible,this.container.style.display=this.visible?`block`:`none`,this.visible&&this.update()})}update(){if(!this.visible)return;let{currentBudget:e,refinableRadius:t,originalAST:n}=this.renderer,r=new N(1,1,1),i=new N(1,1,10),a=new N(1,1,100),o=(e,t)=>`budget ${t} = 1 ± ${e.errorBound.toFixed(2)}`,s=0;if(n){let t=x(n,e),r=e=>{e.qualityLevel!==void 0&&(s=Math.max(s,e.qualityLevel)),e.children.forEach(r)};r(t)}let c=(e-1)/99,l=Math.floor(10+90*c),u=t.interval,d=`0`,f=`0`;u&&(d=(u[1]-u[0]).toFixed(3),f=t.errorBound.toFixed(3));let p=Math.max(0,Math.min(100,e)),m=Math.max(0,Math.min(100,100-t.errorBound/.5*100));this.container.innerHTML=`
      <h3 style="margin: 0 0 10px 0; font-size: 14px; border-bottom: 1px solid #555; padding-bottom: 5px;">
        Object Parameter Uncertainty
      </h3>
      <div style="margin-bottom: 15px; font-family: monospace; font-size: 11px; color: #aaa;">
        ${o(r,1)}<br>
        ${o(i,10)}<br>
        ${o(a,100)}
      </div>

      <div style="margin-bottom: 15px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <strong>Structural Budget (LOD)</strong>
          <span>${e.toFixed(0)} / 100</span>
        </div>
        <div style="width: 100%; height: 8px; background: #333; border-radius: 4px; overflow: hidden;">
          <div style="width: ${p}%; height: 100%; background: #f39c12; transition: width 0.1s;"></div>
        </div>
        <div style="font-size: 11px; color: #ccc; margin-top: 4px;">
          LOD: ${s} | Raymarch Steps: ${l}
        </div>
      </div>

      <div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <strong>Numerical Precision</strong>
          <span>width: ${d}</span>
        </div>
        <div style="width: 100%; height: 8px; background: #333; border-radius: 4px; overflow: hidden;">
          <div style="width: ${m}%; height: 100%; background: #00d2d3; transition: width 0.1s;"></div>
        </div>
        <div style="font-size: 11px; color: #ccc; margin-top: 4px;">
          Radius: 1 ± ${f}
        </div>
      </div>
    `}},F=class{gl;program;vao;uResolutionLoc;uCameraPosLoc;uCameraDirLoc;uCameraUpLoc;uLightDirLoc;uLightColorLoc;uBudgetLoc;uSphereRadiusLoc;currentBudget=100;shaderCompileTimeMs=0;refinableRadius=new N(1,1);originalAST=null;activeAST=null;onActiveASTChange;metricsUI=null;debugHUD=null;refinementUI=null;lastRenderTime=0;constructor(t){let n=t.getContext(`webgl2`);if(!n)throw Error(`WebGL2 is not available in your browser.`);this.gl=n,this.program=this.createProgram(r(),i()),this.uResolutionLoc=this.gl.getUniformLocation(this.program,`u_resolution`),this.uCameraPosLoc=this.gl.getUniformLocation(this.program,`u_cameraPos`),this.uCameraDirLoc=this.gl.getUniformLocation(this.program,`u_cameraDir`),this.uCameraUpLoc=this.gl.getUniformLocation(this.program,`u_cameraUp`),this.uLightDirLoc=this.gl.getUniformLocation(this.program,`u_lightDir`),this.uLightColorLoc=this.gl.getUniformLocation(this.program,`u_lightColor`),this.uBudgetLoc=this.gl.getUniformLocation(this.program,`u_budget`),this.uSphereRadiusLoc=this.gl.getUniformLocation(this.program,`u_sphereRadius`),this.vao=this.setupQuad();let a=b(e=>{this.currentBudget=e,this.updateActiveAST(),this.metricsUI&&this.metricsUI.updateBudget(e)},()=>{this.metricsUI&&this.metricsUI.runSweep(e=>{a&&a.setSweepProgress(e)})});this.metricsUI=k(this),t.parentElement&&(this.debugHUD=new M(t.parentElement,this),this.refinementUI=new P(t.parentElement,this));let o=j(`scene-b-robot`);if(o)try{let t=e(o);this.setAST(t)}catch(e){console.warn(`Failed to parse default example GFL for metrics`,e)}}setAST(e){this.originalAST=e,this.updateActiveAST(),this.metricsUI&&this.metricsUI.recomputeCurves()}setBudget(e){this.currentBudget=e,this.updateActiveAST()}getPixels(){let{gl:e}=this,t=e.canvas.width,n=e.canvas.height,r=new Uint8Array(t*n*4);return e.readPixels(0,0,t,n,e.RGBA,e.UNSIGNED_BYTE,r),{width:t,height:n,data:r}}updateActiveAST(){this.originalAST&&(this.activeAST=x(this.originalAST,this.currentBudget),this.onActiveASTChange&&this.onActiveASTChange(this.activeAST))}compileShader(e,t){let n=performance.now(),r=this.gl.createShader(e);if(!r)throw Error(`Failed to create shader`);if(this.gl.shaderSource(r,t),this.gl.compileShader(r),!this.gl.getShaderParameter(r,this.gl.COMPILE_STATUS)){let e=this.gl.getShaderInfoLog(r);throw this.gl.deleteShader(r),Error(`Shader compilation error: ${e}`)}return this.shaderCompileTimeMs+=performance.now()-n,r}createProgram(e,t){let n=this.compileShader(this.gl.VERTEX_SHADER,e),r=this.compileShader(this.gl.FRAGMENT_SHADER,t),i=performance.now(),a=this.gl.createProgram();if(!a)throw Error(`Failed to create WebGL program`);if(this.gl.attachShader(a,n),this.gl.attachShader(a,r),this.gl.linkProgram(a),!this.gl.getProgramParameter(a,this.gl.LINK_STATUS)){let e=this.gl.getProgramInfoLog(a);throw this.gl.deleteProgram(a),Error(`Program linking error: ${e}`)}return this.shaderCompileTimeMs+=performance.now()-i,this.gl.deleteShader(n),this.gl.deleteShader(r),a}setupQuad(){let e=this.gl.createVertexArray();if(!e)throw Error(`Failed to create VAO`);this.gl.bindVertexArray(e);let t=this.gl.createBuffer();this.gl.bindBuffer(this.gl.ARRAY_BUFFER,t);let n=new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]);this.gl.bufferData(this.gl.ARRAY_BUFFER,n,this.gl.STATIC_DRAW);let r=this.gl.getAttribLocation(this.program,`a_position`);return this.gl.enableVertexAttribArray(r),this.gl.vertexAttribPointer(r,2,this.gl.FLOAT,!1,0,0),this.gl.bindVertexArray(null),e}render(e=0){let{gl:t,program:n,vao:r}=this,i=t.canvas,a=i.clientWidth,o=i.clientHeight;(i.width!==a||i.height!==o)&&(i.width=a,i.height=o),t.viewport(0,0,t.canvas.width,t.canvas.height),t.clearColor(0,0,0,1),t.clear(t.COLOR_BUFFER_BIT),t.useProgram(n),t.bindVertexArray(r),t.uniform2f(this.uResolutionLoc,t.canvas.width,t.canvas.height),t.uniform1f(this.uBudgetLoc,this.currentBudget),this.refinableRadius.refine(this.currentBudget),t.uniform1f(this.uSphereRadiusLoc,this.refinableRadius.value),t.uniform3f(this.uCameraPosLoc,0,2,-5),t.uniform3f(this.uCameraDirLoc,0,-.2,1),t.uniform3f(this.uCameraUpLoc,0,1,0);let s=Math.sin(e)*5,c=Math.cos(e)*5;t.uniform3f(this.uLightDirLoc,s,5,c),t.uniform3f(this.uLightColorLoc,1,.9,.8),t.drawArrays(t.TRIANGLES,0,6);let l=performance.now(),u=0;this.lastRenderTime!==0&&(u=l-this.lastRenderTime),this.lastRenderTime=l,this.debugHUD&&this.debugHUD.update(u),this.refinementUI&&this.refinementUI.update()}};function I(e){let t=document.getElementById(`controls`);if(!t){console.warn(`Controls container not found, cannot setup lambda UI.`);return}let n=document.createElement(`div`);n.style.marginTop=`10px`,n.style.display=`flex`,n.style.flexDirection=`column`,n.style.gap=`5px`;let r=document.createElement(`label`);r.htmlFor=`lambda-slider`,r.textContent=`Lambda (Complexity Weight): 1.00`;let i=document.createElement(`input`);i.id=`lambda-slider`,i.type=`range`,i.min=`0`,i.max=`100`,i.value=`50`,i.style.width=`100%`;let a=e=>10**(e/100*6-3);e(a(parseInt(i.value,10))),i.addEventListener(`input`,t=>{let n=parseInt(t.target.value,10),i=a(n);i>=.01&&i<=1e3?r.textContent=`Lambda (Complexity Weight): ${i.toFixed(2)}`:r.textContent=`Lambda (Complexity Weight): ${i.toExponential(2)}`,e(i)}),n.appendChild(r),n.appendChild(i),t.appendChild(n)}function L(e){I(e=>{console.log(`[Inverse] Lambda updated to: ${e}`)});let t=document.createElement(`div`);t.className=`target-container`,t.style.display=`flex`,t.style.flexDirection=`column`,t.style.gap=`1rem`,t.style.alignItems=`center`,t.style.minHeight=`0`;let n=document.createElement(`input`);n.type=`file`,n.accept=`image/png, image/jpeg`,n.id=`target-upload`;let r=document.createElement(`canvas`);r.width=512,r.height=512,r.style.border=`1px solid #666`,r.style.maxWidth=`100%`,r.style.maxHeight=`100%`,r.style.aspectRatio=`1 / 1`,r.style.objectFit=`contain`;let i=r.getContext(`2d`);return i&&(i.fillStyle=`#333`,i.fillRect(0,0,r.width,r.height),i.fillStyle=`#888`,i.font=`24px sans-serif`,i.textAlign=`center`,i.textBaseline=`middle`,i.fillText(`No Target Image`,r.width/2,r.height/2)),n.addEventListener(`change`,e=>{let t=e.target;if(t.files&&t.files.length>0){let e=t.files[0],n=URL.createObjectURL(e),a=new Image;a.onload=()=>{i&&(i.clearRect(0,0,r.width,r.height),i.drawImage(a,0,0,r.width,r.height)),URL.revokeObjectURL(n)},a.onerror=()=>{URL.revokeObjectURL(n)},a.src=n}}),t.appendChild(n),t.appendChild(r),e.appendChild(t),{fileInput:n,canvas:r}}function R(e){let n=document.querySelector(`#app`);if(!n)return;let r=n.querySelector(`.layout`);r&&(r.style.gridTemplateRows=`1fr 1fr 1fr`);let i=document.createElement(`div`);i.className=`region`,i.id=`info`,i.style.gridArea=`3 / 1 / 4 / 3`,i.innerHTML=`
    <h2>Scene Info</h2>
    <div style="display: flex; gap: 20px;">
      <div style="flex: 1;">
        <strong>AST Cost:</strong> <span id="ast-cost">0</span><br/>
        <strong>Frame Time:</strong> <span id="frame-time">0</span> ms
      </div>
      <div style="flex: 2;">
        <strong>Generated GFL Source:</strong>
        <pre id="gfl-source" style="font-size: 0.8em; background: #333; padding: 10px; overflow: auto; max-height: 150px; margin-top: 5px;"></pre>
      </div>
    </div>
  `,r?r.appendChild(i):n.appendChild(i);let a=document.getElementById(`ast-cost`),o=document.getElementById(`gfl-source`),s=e=>{e&&(a&&(a.textContent=T(e).toString()),o&&(o.textContent=t(e)))};e.activeAST&&s(e.activeAST);let c=e.onActiveASTChange;e.onActiveASTChange=e=>{s(e),c&&c(e)}}var z=[];function B(e){let t=document.getElementById(`frame-time`);t&&(z.push(e),z.length>10&&z.shift(),t.textContent=(z.reduce((e,t)=>e+t,0)/z.length).toFixed(2))}document.querySelector(`#app`).innerHTML=`
  <div class="layout">
    <div class="region" id="target">
      <h2>Target</h2>
    </div>
    <div class="region" id="render">
      <h2>Render</h2>
      <canvas id="render-canvas" style="width: 100%; height: 100%; display: block;"></canvas>
    </div>
    <div class="region" id="controls">
      <h2>Controls</h2>
    </div>
    <div class="region" id="metrics">
      <h2>Metrics</h2>
    </div>
  </div>
`;var V=document.querySelector(`#render-canvas`);if(V)try{let e=new F(V);R(e);let t=performance.now(),n=r=>{let i=performance.now();B(i-t),t=i,e.render(r*.001),requestAnimationFrame(n)};requestAnimationFrame(n)}catch(e){console.error(`Failed to initialize WebGL2 renderer:`,e)}var H=document.getElementById(`target`);H&&L(H);