import{A as e,C as t,M as n,P as r,d as i,f as a,h as o,i as s,j as c,w as l}from"./cpuRender-BbAyM9-l.js";function u(e){if(typeof e!=`number`)return e.op===`time`?`u_time`:r[e.op].glsl(e.args.map(u));if(e<0)return`(-${u(-e)})`;let t=e.toFixed(5);if(Number(t)===e)return t;let n=String(e);return/[.e]/.test(n)?n:`${n}.0`}function d(e){return`vec3(${e.map(u).join(`, `)})`}function f(r,s=1/0){l(r);let{camera:f,geometry:p}=a(r),m=0,h=e=>`${e}${m++}`;function g(e,r,a){let o=i(e,s),c=e=>t(o,e),l=(e,t=``)=>{let n=h(`p`),r=g(o.children[0],n,a);if(!t)return{...r,code:e(n)+r.code};let i=h(`d`);return{code:`${e(n)}${r.code}    float ${i} = ${r.dist}${t};\n`,dist:i,mat:r.mat}},f=e=>{let t=h(`d`);return{code:`    float ${t} = ${e};\n`,dist:t,mat:u(a)}};switch(o.type){case`sphere`:return f(`sdSphere(${r}${o.params.center?` - ${d(c(`center`))}`:``}, ${u(c(`radius`))})`);case`box`:return f(`sdBox(${r}, ${d(c(`size`))})`);case`plane`:return f(`sdPlane(${r}, ${d(c(`normal`))}, ${u(c(`offset`))})`);case`translate`:return l(e=>`    vec3 ${e} = ${r} - ${d(c(`offset`))};\n`);case`scale`:{let e=u(c(`factor`));return l(t=>`    vec3 ${t} = ${r} / ${e};\n`,` * ${e}`)}case`rotate`:return l(e=>`    vec3 ${e} = rotateAxis(${r}, ${d(c(`axis`))}, -(${u(c(`angle`))}));\n`);case`repeat`:{let e=u(c(`spacing`));return l(t=>`    vec3 ${t} = ${r};
    {
        vec3 ax = normalize(${d(c(`axis`))});
        float cellIndex = floor(dot(${t}, ax) / ${e} + 0.5);
        cellIndex = clamp(cellIndex, 0.0, ${u(c(`count`)-1)});
        ${t} -= ax * (cellIndex * ${e});
    }
`)}case`mirror`:return l(e=>`    vec3 ${e} = ${r};
    {
        vec3 ax = normalize(${d(c(`axis`))});
        float d = dot(${e}, ax);
        if (d < 0.0) ${e} -= 2.0 * d * ax;
    }
`);case`radial-repeat`:return l(e=>`    vec3 ${e} = ${r};
    {
        vec3 ax = normalize(${d(c(`axis`))});
        vec3 up = abs(ax.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 right = normalize(cross(up, ax));
        vec3 fwd = cross(ax, right);
        float x = dot(${e}, right);
        float z = dot(${e}, fwd);
        float sector = 6.28318530718 / float(${c(`count`)});
        float copy = x == 0.0 && z == 0.0 ? 0.0 : floor(atan(x, z) / sector + 0.5);
        ${e} = rotateAxis(${e}, ax, copy * sector);
    }
`);case`material`:return g(o.children[0],r,n(c(`color`)));case`union`:case`subtract`:case`intersect`:case`smooth-union`:{let e=g(o.children[0],r,a);for(let t of o.children.slice(1)){let n=g(t,r,a),i=h(`d`),[s,l]=[e.dist,n.dist],[d,f]={union:[`opUnion(${s}, ${l})`,`${l} < ${s}`],subtract:[`opSubtract(${l}, ${s})`,`-${l} > ${s}`],intersect:[`opIntersect(${s}, ${l})`,`${l} > ${s}`],"smooth-union":[`opSmoothUnion(${s}, ${l}, ${u(c(`k`)??1)})`,`${l} < ${s}`]}[o.type],p=`${e.code}${n.code}    float ${i} = ${d};\n`,m=e.mat;n.mat!==e.mat&&(m=h(`m`),p+=`    float ${m} = ${f} ? ${n.mat} : ${e.mat};\n`),e={code:p,dist:i,mat:m}}return e}default:throw Error(`No GLSL for node '${o.type}'`)}}let _=p&&g(p,`p`,e);return`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;

const vec3 PALETTE[16] = vec3[16](
    ${c.map(({rgb:e})=>`vec3(${e.map(e=>`${e}.0`).join(`, `)}) / 255.0`).join(`,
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
${_?`${_.code}    return vec2(${_.dist}, ${_.mat});`:`    return vec2(9999.0, 0.0);`}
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

    vec3 ro = ${d(t(f,`position`))};
    vec3 cw = normalize(-ro);
    vec3 up = abs(cw.y) < 0.9999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));

    float fov = ${u(t(f,`fov`))};
    vec3 rd = normalize(uv.x * cu + uv.y * cv + cw * ${o(`fov`)});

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
}`}var p=`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;function m(e){return e.split(`u_time`).length>2}var h=class{kind=`webgl2`;animated=!1;program=null;uResolution=null;uTime=null;canvas;gl;vertex;constructor(e,t){this.canvas=e,this.gl=t,this.vertex=this.compile(t.VERTEX_SHADER,p),t.bindVertexArray(t.createVertexArray())}compile(e,t){let{gl:n}=this,r=n.createShader(e);if(n.shaderSource(r,t),n.compileShader(r),!n.getShaderParameter(r,n.COMPILE_STATUS)){let e=n.getShaderInfoLog(r)??`unknown error`;throw n.deleteShader(r),Error(`GLSL compile error: ${e}`)}return r}show({glsl:e}){let{gl:t}=this,n=this.compile(t.FRAGMENT_SHADER,e),r=t.createProgram();if(t.attachShader(r,this.vertex),t.attachShader(r,n),t.linkProgram(r),t.deleteShader(n),!t.getProgramParameter(r,t.LINK_STATUS)){let e=t.getProgramInfoLog(r)??`unknown error`;throw t.deleteProgram(r),Error(`GLSL link error: ${e}`)}this.program&&t.deleteProgram(this.program),this.program=r,this.uResolution=t.getUniformLocation(r,`u_resolution`),this.uTime=t.getUniformLocation(r,`u_time`),this.animated=m(e)}draw(e){let{gl:t,canvas:n}=this;if(!this.program)return;let r=Math.min(window.devicePixelRatio||1,2),i=Math.max(1,Math.round(n.clientWidth*r));(n.width!==i||n.height!==i)&&(n.width=i,n.height=i),t.viewport(0,0,n.width,n.height),t.useProgram(this.program),t.uniform2f(this.uResolution,n.width,n.height),t.uniform1f(this.uTime,e),t.drawArrays(t.TRIANGLES,0,3)}},g=class{kind=`cpu`;animated=!1;current=null;size=96;canvas;ctx;constructor(e,t){this.canvas=e,this.ctx=t}show(e){if(!e.ast)throw Error(`Pasted GLSL needs WebGL 2, and this browser only has the CPU renderer. Paste GFL code instead.`);this.current=e,this.animated=m(e.glsl)}showImage({width:e,height:t,data:n}){(this.canvas.width!==e||this.canvas.height!==t)&&(this.canvas.width=e,this.canvas.height=t),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(n),e,t),0,0)}draw(e){if(!this.current?.ast)return;let t=performance.now(),{size:n}=this,r=s(this.current.ast,{width:n,time:e,budget:this.current.budget});this.canvas.width!==n&&(this.canvas.width=n,this.canvas.height=n),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(r.color),n,n),0,0);let i=performance.now()-t;i<40&&n<192?this.size=n+32:i>150&&n>64&&(this.size=n-32)}};function _(e,t=!1){if(!t){let t=e.getContext(`webgl2`,{antialias:!1,preserveDrawingBuffer:!0});if(t)return new h(e,t)}let n=e.getContext(`2d`);if(!n)throw Error(`This browser can draw neither WebGL 2 nor a 2D canvas.`);return new g(e,n)}export{f as n,_ as t};