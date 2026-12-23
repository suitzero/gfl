import{a as e,c as t,d as n,f as r,i,l as a,m as o,o as s,p as c,r as l,s as u,t as d,u as f}from"./parser-BNhariuC.js";function p(e,t){let n=e;for(;;)if(n.params.fallback&&t<n.params.cost)n=n.params.fallback;else if(n.type===`refine`)n=n.children[0];else return n}var m={type:`camera`,children:[],params:{},cost:0};function h(e){if(e.type!==`scene`)return{camera:m,geometry:e};let t=e.children.find(e=>e.type===`camera`)??m,n=e.children.filter(e=>e.type!==`camera`&&e.type!==`light`);return n.length<=1?{camera:t,geometry:n[0]??null}:{camera:t,geometry:{type:`union`,children:n,params:{},cost:0}}}function g(e){if(typeof e!=`number`)return e.op===`time`?`u_time`:n[e.op].glsl(e.args.map(g));if(e<0)return`(-${g(-e)})`;let t=e.toFixed(5);if(Number(t)===e)return t;let r=String(e);return/[.e]/.test(r)?r:`${r}.0`}function _(e){return`vec3(${e.map(g).join(`, `)})`}function ee(n,r=1/0){s(n);let{camera:i,geometry:o}=h(n),c=0,l=e=>`${e}${c++}`;function d(t,n,i){let o=p(t,r),s=t=>e(o,t),c=(e,t=``)=>{let n=l(`p`),r=d(o.children[0],n,i);if(!t)return{...r,code:e(n)+r.code};let a=l(`d`);return{code:`${e(n)}${r.code}    float ${a} = ${r.dist}${t};\n`,dist:a,mat:r.mat}},u=e=>{let t=l(`d`);return{code:`    float ${t} = ${e};\n`,dist:t,mat:g(i)}};switch(o.type){case`sphere`:return u(`sdSphere(${n}${o.params.center?` - ${_(s(`center`))}`:``}, ${g(s(`radius`))})`);case`box`:return u(`sdBox(${n}, ${_(s(`size`))})`);case`plane`:return u(`sdPlane(${n}, ${_(s(`normal`))}, ${g(s(`offset`))})`);case`translate`:return c(e=>`    vec3 ${e} = ${n} - ${_(s(`offset`))};\n`);case`scale`:{let e=g(s(`factor`));return c(t=>`    vec3 ${t} = ${n} / ${e};\n`,` * ${e}`)}case`rotate`:return c(e=>`    vec3 ${e} = rotateAxis(${n}, ${_(s(`axis`))}, -(${g(s(`angle`))}));\n`);case`repeat`:{let e=g(s(`spacing`));return c(t=>`    vec3 ${t} = ${n};
    {
        vec3 ax = normalize(${_(s(`axis`))});
        float cellIndex = floor(dot(${t}, ax) / ${e} + 0.5);
        cellIndex = clamp(cellIndex, 0.0, ${g(s(`count`)-1)});
        ${t} -= ax * (cellIndex * ${e});
    }
`)}case`mirror`:return c(e=>`    vec3 ${e} = ${n};
    {
        vec3 ax = normalize(${_(s(`axis`))});
        float d = dot(${e}, ax);
        if (d < 0.0) ${e} -= 2.0 * d * ax;
    }
`);case`radial-repeat`:return c(e=>`    vec3 ${e} = ${n};
    {
        vec3 ax = normalize(${_(s(`axis`))});
        vec3 up = abs(ax.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 right = normalize(cross(up, ax));
        vec3 fwd = cross(ax, right);
        float x = dot(${e}, right);
        float z = dot(${e}, fwd);
        float sector = 6.28318530718 / float(${s(`count`)});
        float copy = x == 0.0 && z == 0.0 ? 0.0 : floor(atan(x, z) / sector + 0.5);
        ${e} = rotateAxis(${e}, ax, copy * sector);
    }
`);case`material`:return d(o.children[0],n,a(s(`color`)));case`union`:case`subtract`:case`intersect`:case`smooth-union`:{let e=d(o.children[0],n,i);for(let t of o.children.slice(1)){let r=d(t,n,i),a=l(`d`),[c,u]=[e.dist,r.dist],[f,p]={union:[`opUnion(${c}, ${u})`,`${u} < ${c}`],subtract:[`opSubtract(${u}, ${c})`,`-${u} > ${c}`],intersect:[`opIntersect(${c}, ${u})`,`${u} > ${c}`],"smooth-union":[`opSmoothUnion(${c}, ${u}, ${g(s(`k`)??1)})`,`${u} < ${c}`]}[o.type],m=`${e.code}${r.code}    float ${a} = ${f};\n`,h=e.mat;r.mat!==e.mat&&(h=l(`m`),m+=`    float ${h} = ${p} ? ${r.mat} : ${e.mat};\n`),e={code:m,dist:a,mat:h}}return e}default:throw Error(`No GLSL for node '${o.type}'`)}}let f=o&&d(o,`p`,u);return`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;

const vec3 PALETTE[16] = vec3[16](
    ${t.map(({rgb:e})=>`vec3(${e.map(e=>`${e}.0`).join(`, `)}) / 255.0`).join(`,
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
${f?`${f.code}    return vec2(${f.dist}, ${f.mat});`:`    return vec2(9999.0, 0.0);`}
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

    vec3 ro = ${_(e(i,`position`))};
    vec3 cw = normalize(-ro);
    vec3 up = abs(cw.y) < 0.9999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));

    float fov = ${g(e(i,`fov`))};
    vec3 rd = normalize(uv.x * cu + uv.y * cv + cw * (1.0 / tan(fov * 0.5 * 3.14159265359 / 180.0)));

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
}`}var v=[{id:`hello-sphere`,chapter:`Basics`,title:`Hello, sphere`,text:"A GFL program describes a shape as a signed distance field. The smallest program is one node in parentheses.\n\nParameters start with a colon, like `:radius`. Change the number and the picture updates as you type. Lines that start with `;` are comments.",code:`; One node. Try :radius 0.5 or 1.5.
(sphere :radius 1)`},{id:`primitives`,chapter:`Basics`,title:`Primitives and the scene`,text:"There are three primitives: `sphere`, `box` and `plane`. A `scene` holds a camera and any number of shapes, which are drawn together.\n\n`box :size` is half the width, height and depth. A plane is an endless floor; a floor at height y needs `:offset` -y.",code:`(scene
  (camera :position [0 4 12])
  (sphere :radius 0.6 :center [-1.6 0 0])
  (box :size [0.6 0.6 0.6])        ; centered at the origin
  (sphere :radius 0.4 :center [1.6 -0.2 0])
  (plane :offset 0.6))             ; floor at y = -0.6`},{id:`camera`,chapter:`Basics`,title:`Camera`,text:"The camera always looks at the origin. Move it with `:position` and zoom with `:fov`, the field of view in degrees.\n\nA scene takes at most one camera. Without one, the camera sits at [0 0 5].",code:`(scene
  ; Try [8 1 0], [0 8 0.1] or :fov 30.
  (camera :position [6 5 6] :fov 60)
  (box :size [1 0.4 0.4])
  (plane :offset 0.4))`},{id:`colors`,chapter:`Basics`,title:`Colors`,text:`Wrap a shape in \`material\` to color it. A color is a palette name in quotes or [r g b] between 0 and 1; RGB snaps to the nearest of the 16 palette colors.

When materials are nested, the innermost one wins. The full palette is under Reference.`,code:`(scene
  (camera :position [0 2.5 12])
  (material :color "red" (sphere :radius 0.6 :center [-1.5 0 0]))
  (material :color "yellow" (sphere :radius 0.6))
  (material :color [0.2 0.6 1] (sphere :radius 0.6 :center [1.5 0 0]))
  (material :color "dark-green" (plane :offset 0.6)))`},{id:`transforms`,chapter:`Transforms`,title:`Translate, rotate, scale`,text:"Transforms change the one shape inside them. `translate` moves it, `rotate` turns it about an axis through the origin (angles in radians), and `scale` resizes it.\n\nEach transform takes exactly one child. To move several shapes at once, wrap them in `union`.",code:`(scene
  (camera :position [0 4 14])
  (translate :offset [-2 0 0]
    (box :size [0.5 0.5 0.5]))
  (rotate :axis [0 1 0] :angle 0.8
    (box :size [0.5 0.5 0.5]))
  (translate :offset [2 0.25 0]
    (scale :factor 1.5 (box :size [0.5 0.5 0.5])))
  (material :color "dark-blue" (plane :offset 0.5)))`},{id:`nesting`,chapter:`Transforms`,title:`Order matters`,text:`Transforms apply from the inside out. Move a box and then turn it, and it swings around the origin. Turn it and then move it, and it spins in place.

Change both angles to the same value and compare the two boxes.`,code:`(scene
  (camera :position [0 9 11])
  ; move, then turn: the box orbits the origin
  (material :color "orange"
    (rotate :axis [0 1 0] :angle 0.8
      (translate :offset [2 0 0] (box :size [0.4 0.4 0.4]))))
  ; turn, then move: the box turns where it is
  (material :color "blue"
    (translate :offset [-2 0 0]
      (rotate :axis [0 1 0] :angle 0.8 (box :size [0.4 0.4 0.4]))))
  (material :color "light-gray" (sphere :radius 0.15))
  (material :color "dark-blue" (plane :offset 0.4)))`},{id:`csg`,chapter:`Combining`,title:`Union, intersect, subtract`,text:"Combine shapes like sets. `union` keeps both, `intersect` keeps only the overlap, and `subtract` cuts every later child out of the first one.\n\nThese three cover most modeling: a die is a box minus spheres, a lens is two spheres intersected.",code:`(scene
  (camera :position [0 4 14])
  (translate :offset [-1.9 0 0]
    (union (box :size [0.6 0.6 0.6]) (sphere :radius 0.8)))
  (intersect (box :size [0.6 0.6 0.6]) (sphere :radius 0.8))
  (translate :offset [1.9 0 0]
    (subtract (box :size [0.6 0.6 0.6]) (sphere :radius 0.8)))
  (material :color "dark-blue" (plane :offset 0.8)))`},{id:`smooth-union`,chapter:`Combining`,title:`Smooth union`,text:"`smooth-union` melts its children together. `:k` sets how wide the blend is; try 0.1 and then 0.8.\n\nThis is where distance fields shine: the blend costs one line, and there is no mesh to stitch.",code:`(scene
  (camera :position [0 1.5 6])
  (material :color "pink"
    (smooth-union :k 0.4
      (sphere :radius 0.7 :center [-0.6 0 0])
      (sphere :radius 0.5 :center [0.5 0.3 0])
      (sphere :radius 0.4 :center [0.2 -0.5 0.4])))
  (material :color "dark-blue" (plane :offset 1)))`},{id:`repeat`,chapter:`Repetition`,title:`Repeat`,text:"`repeat` makes copies in a row, starting at the origin and going along `:axis`. The copies are free: the shape is evaluated once, however large `:count` is.",code:`(scene
  (camera :position [0 4 14])
  (translate :offset [-2.4 0 0]
    (repeat :count 5 :axis [1 0 0] :spacing 1.2
      (material :color "lavender" (sphere :radius 0.45))))
  (material :color "dark-blue" (plane :offset 0.45)))`},{id:`grid`,chapter:`Repetition`,title:`Grids`,text:"Put a `repeat` inside another `repeat` to fill a grid. Twenty-five boxes, one box in the code.",code:`(scene
  (camera :position [5 5 7])
  (translate :offset [-2 0 -2]
    (repeat :count 5 :axis [1 0 0] :spacing 1
      (repeat :count 5 :axis [0 0 1] :spacing 1
        (material :color "blue" (box :size [0.3 0.3 0.3])))))
  (material :color "light-gray" (plane :offset 0.3)))`},{id:`radial-mirror`,chapter:`Repetition`,title:`Radial repeat and mirror`,text:"`radial-repeat` places copies around an axis. Put the child off the axis: along +x for a y axis.\n\n`mirror` copies the half of its child on the +axis side onto the other side, so you only model one half of a symmetric object.",code:`(scene
  (camera :position [0 8 9])
  (radial-repeat :count 8 :axis [0 1 0]
    (translate :offset [2 0 0]
      (material :color "brown" (box :size [0.3 0.3 0.3]))))
  (mirror :axis [1 0 0]
    (translate :offset [0.6 0 0]
      (material :color "blue" (sphere :radius 0.4))))
  (material :color "dark-green" (plane :offset 0.3)))`},{id:`expressions`,chapter:`Code`,title:`Expressions`,text:"Any number can be an expression in prefix form: `(+ 1 2)`, `(* 2 pi)`, `(sin x)`. `pi` and `tau` (2 pi) are built in.\n\nConstant expressions are folded away before the shader is generated; open the GLSL tab to check.",code:`(scene
  (camera :position [0 2 6])
  (rotate :axis [0 0 1] :angle (/ pi 4)
    (box :size [(* 2 0.5) 0.15 0.15]))
  (rotate :axis [0 0 1] :angle (/ pi -4)
    (box :size [1 0.15 0.15]))
  (sphere :radius (sqrt 0.1) :center [0 0 0.2])
  (material :color "dark-blue" (plane :offset 1)))`},{id:`define-let`,chapter:`Code`,title:`define and let`,text:"`define` names a value at the top of the program, before the scene. `let` names values inside one expression.\n\nA name can hold a number, a vector, a color or a whole shape. Change `r` and everything that depends on it follows.",code:`(define r 0.4)
(define gap (* 3 r))
(define ball (material :color "orange" (sphere :radius r)))

(scene
  (camera :position [0 3 11])
  (let ((step (+ r gap)))
    (union
      (translate :offset [(- step) 0 0] ball)
      ball
      (translate :offset [step 0 0] ball)))
  (material :color "dark-blue" (plane :offset r)))`},{id:`functions`,chapter:`Code`,title:`Functions`,text:'`(define (name arg ...) body)` makes a function. Call it like a node: `(pillar 2 "yellow")`.\n\nFunctions are expanded when the program is read, so the shader has no calls in it. Recursion is not allowed.',code:`; A pillar standing on the floor at y = -1.
(define (pillar height color)
  (material :color color
    (translate :offset [0 (+ -1 (/ height 2)) 0]
      (box :size [0.3 (/ height 2) 0.3]))))

(scene
  (camera :position [0 2.5 11])
  (translate :offset [-1.5 0 0] (pillar 1 "red"))
  (pillar 2 "yellow")
  (translate :offset [1.5 0 0] (pillar 3 "blue"))
  (material :color "light-gray" (plane :offset 1)))`},{id:`time`,chapter:`Animation`,title:`Time`,text:`\`time\` is the number of seconds since the page started. Use it in any expression and the scene moves.

The pause button under the picture stops the clock; the reset button sets it back to 0.`,code:`(scene
  (camera :position [0 2 6])
  (translate :offset [0 (abs (sin (* 3 time))) 0]
    (material :color "orange" (sphere :radius 0.5)))
  (material :color "dark-blue" (plane :offset 0.5)))`},{id:`spin`,chapter:`Animation`,title:`Spin and pulse`,text:`Any parameter that is not a count or a color can depend on \`time\`. Here the angle turns steadily and the size breathes.

Counts and colors must stay constant, because the shader's structure depends on them.`,code:`(scene
  (camera :position [3 3 5])
  (rotate :axis [0 1 0] :angle time
    (scale :factor (+ 1 (* 0.15 (sin (* 2 time))))
      (material :color "blue"
        (subtract (box :size [0.8 0.8 0.8]) (sphere :radius 1)))))
  (material :color "light-gray" (plane :offset 1.2)))`},{id:`windmill`,chapter:`Animation`,title:`Windmill`,text:"Functions and time together: one `blade` function, called three times with different angles and colors, all turning with `time`.",code:`(define turn (* 0.5 time))
(define (blade angle color)
  (rotate :axis [0 0 1] :angle angle
    (translate :offset [0.9 0 0]
      (material :color color (box :size [0.8 0.2 0.05])))))
(define third (/ tau 3))

(scene
  (camera :position [2.5 1.5 12])
  (rotate :axis [0 0 1] :angle turn
    (union
      (blade 0 "red")
      (blade third "yellow")
      (blade (* 2 third) "blue")
      (material :color "dark-gray" (sphere :radius 0.25))))
  (material :color "brown" (translate :offset [0 -1.2 -0.4] (box :size [0.12 1.3 0.12])))
  (material :color "dark-green" (plane :offset 2.2)))`},{id:`budget`,chapter:`Budget`,title:`Level of detail`,text:"GFL is budget-aware. Any shape can carry `:cost` and `:fallback`: when the render budget is below the cost, the cheaper fallback is drawn instead.\n\nDrag the Budget slider under the picture down past 70 and then past 30.",code:`(define flower
  (material :color "red"
    (smooth-union :k 0.2
      (sphere :radius 0.6)
      (radial-repeat :count 6 :axis [0 1 0]
        (translate :offset [0.75 0 0] (sphere :radius 0.35))))))

(scene
  (camera :position [0 3 7])
  (refine :cost 70
    :fallback (refine :cost 30
                :fallback (material :color "light-gray" (box :size [0.8 0.4 0.8]))
                (material :color "pink" (sphere :radius 0.9)))
    flower)
  (material :color "dark-blue" (plane :offset 1)))`},{id:`robot`,chapter:`Putting it together`,title:`Little robot`,text:"Everything at once: functions for the eyes, `mirror` for the legs, nested transforms for an arm that waves from the shoulder, and `time` for the motion.\n\nTry giving the robot a hat, or make the other arm wave.",code:`(define wave (* 0.6 (sin (* 3 time))))
(define (eye x)
  (translate :offset [x 1.75 0.36]
    (material :color "black" (sphere :radius 0.07))))
(define (arm) (box :size [0.12 0.45 0.12]))

(define robot
  (union
    ; body
    (material :color "light-gray"
      (translate :offset [0 0.7 0] (box :size [0.5 0.6 0.3])))
    ; head, turning slowly
    (rotate :axis [0 1 0] :angle (* 0.4 (sin time))
      (union
        (material :color "blue" (translate :offset [0 1.7 0] (box :size [0.4 0.3 0.35])))
        (eye -0.15)
        (eye 0.15)))
    ; arms: pivot at the shoulder, then hang down
    (material :color "orange"
      (union
        (translate :offset [-0.65 0.8 0] (arm))
        (translate :offset [0.65 1.25 0]
          (rotate :axis [0 0 1] :angle wave
            (translate :offset [0 -0.45 0] (arm))))))
    ; legs: model one, mirror the other
    (mirror :axis [1 0 0]
      (translate :offset [0.25 -0.25 0]
        (material :color "dark-gray" (box :size [0.15 0.35 0.15]))))))

(scene
  (camera :position [3 2 8.5])
  ; the camera looks at the origin, so lower the robot into view
  (translate :offset [0 -0.6 0] robot)
  (material :color "dark-green" (plane :offset 1.2)))`}];function te(e){return v.find(t=>t.id===e)}var y=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],b=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],x=e=>{let t=Math.sqrt(y(e,e));return[e[0]/t,e[1]/t,e[2]/t]},S=(e,t,n)=>[e[0]+t[0]*n,e[1]+t[1]*n,e[2]+t[2]*n];function C(e,t,n){let r=Math.cos(n);return S(S([e[0]*r,e[1]*r,e[2]*r],b(t,e),Math.sin(n)),t,y(t,e)*(1-r))}function w(e,t,n,r){return{dist:t,material:()=>e,fromUnit:r,moveTo:(e,t)=>t.fromUnit(n(e))}}function T(e,t,n,{distScale:r=1,copyAt:i=()=>0}={}){return{dist:n=>e.dist(t(n))*r,material:n=>e.material(t(n)),child:e,toWorld:n,moveTo:(n,r)=>{let a=r;return a.toWorld(e.moveTo(t(n),a.child),i(n))}}}function E(t,n,i){let a=e(t,n);return Array.isArray(a)?a.map(e=>r(e,i)):c(a)?r(a,i):a}function D(e,t,n,r){let i=p(e,t),o=e=>E(i,e,n),s=()=>D(i.children[0],t,n,r);switch(i.type){case`sphere`:{let[e,t,n]=o(`center`),i=o(`radius`);return w(r,r=>{let a=r[0]-e,o=r[1]-t,s=r[2]-n;return Math.sqrt(a*a+o*o+s*s)-i},r=>[(r[0]-e)/i,(r[1]-t)/i,(r[2]-n)/i],r=>[r[0]*i+e,r[1]*i+t,r[2]*i+n])}case`box`:{let[e,t,n]=o(`size`);return w(r,r=>{let i=Math.abs(r[0])-e,a=Math.abs(r[1])-t,o=Math.abs(r[2])-n,s=Math.max(i,0),c=Math.max(a,0),l=Math.max(o,0);return Math.sqrt(s*s+c*c+l*l)+Math.min(Math.max(i,a,o),0)},r=>[r[0]/e,r[1]/t,r[2]/n],r=>[r[0]*e,r[1]*t,r[2]*n])}case`plane`:{let e=x(o(`normal`)),t=o(`offset`);return w(r,n=>y(n,e)+t,n=>S(n,e,t),n=>S(n,e,-t))}case`translate`:{let e=o(`offset`);return T(s(),t=>[t[0]-e[0],t[1]-e[1],t[2]-e[2]],t=>S(t,e,1))}case`scale`:{let e=o(`factor`);return T(s(),t=>[t[0]/e,t[1]/e,t[2]/e],t=>[t[0]*e,t[1]*e,t[2]*e],{distScale:e})}case`rotate`:{let e=x(o(`axis`)),t=o(`angle`);return T(s(),n=>C(n,e,-t),n=>C(n,e,t))}case`repeat`:{let e=x(o(`axis`)),t=o(`spacing`),n=o(`count`)-1,r=r=>Math.min(Math.max(Math.floor(y(r,e)/t+.5),0),n);return T(s(),n=>S(n,e,-r(n)*t),(n,r)=>S(n,e,r*t),{copyAt:r})}case`mirror`:{let e=x(o(`axis`)),t=t=>S(t,e,-2*y(t,e));return T(s(),n=>y(n,e)<0?t(n):n,(e,n)=>n?t(e):e,{copyAt:t=>+(y(t,e)<0)})}case`radial-repeat`:{let e=x(o(`axis`)),t=x(b(Math.abs(e[1])<.999?[0,1,0]:[1,0,0],e)),n=b(e,t),r=2*Math.PI/o(`count`),i=e=>Math.floor(Math.atan2(y(e,t),y(e,n))/r+.5);return T(s(),t=>C(t,e,i(t)*r),(t,n)=>C(t,e,-n*r),{copyAt:i})}case`material`:return D(i.children[0],t,n,a(o(`color`)));case`union`:case`intersect`:case`subtract`:case`smooth-union`:return i.children.map(e=>D(e,t,n,r)).reduce(ne[i.type](o(`k`)));default:throw Error(`No interpretation for node '${i.type}'`)}}var O=(e,t)=>(n,r)=>{let i=e=>t(n.dist(e),r.dist(e));return{a:n,b:r,dist:t=>e(n.dist(t),r.dist(t)),material:e=>(i(e)?r:n).material(e),moveTo:(e,t)=>i(e)?r.moveTo(e,t.b):n.moveTo(e,t.a)}},ne={union:()=>O((e,t)=>Math.min(e,t),(e,t)=>t<e),intersect:()=>O((e,t)=>Math.max(e,t),(e,t)=>t>e),subtract:()=>O((e,t)=>Math.max(e,-t),(e,t)=>-t>e),"smooth-union":e=>O((t,n)=>{let r=Math.min(Math.max(.5+.5*(n-t)/e,0),1);return n*(1-r)+t*r-e*r*(1-r)},(e,t)=>t<e)};function re(e,{budget:t=1/0,time:n=0}={}){s(e);let{camera:r,geometry:i}=h(e);return{field:i&&D(i,t,n,u),camera:{position:E(r,`position`,n),fov:E(r,`fov`,n)}}}var ie=100,ae=.001,oe=x([1,2,1]),se=.2;function ce({position:e,fov:t}){let n=x([-e[0],-e[1],-e[2]]),r=x(b(n,Math.abs(n[1])<.9999?[0,1,0]:[0,0,-1]));return{position:e,right:r,up:b(r,n),forward:n,focal:1/Math.tan(t*.5*Math.PI/180)}}function le(e,t,n,r,i){let a=(t+.5-.5*r)/i,o=(.5*i-n-.5)/i;return x([a*e.right[0]+o*e.up[0]+e.focal*e.forward[0],a*e.right[1]+o*e.up[1]+e.focal*e.forward[1],a*e.right[2]+o*e.up[2]+e.focal*e.forward[2]])}function ue(e,t,n){let r=0;for(let i=0;i<ie;i++){let i=e.dist(S(t,n,r));if(i<ae||(r+=i,r>100))break}return r<100?r:1/0}function de(e,t){let n=.5773*5e-4,r=[0,0,0];for(let[i,a,o]of[[1,-1,-1],[-1,-1,1],[-1,1,-1],[1,1,1]]){let s=e.dist([t[0]+i*n,t[1]+a*n,t[2]+o*n]);r[0]+=i*s,r[1]+=a*s,r[2]+=o*s}return y(r,r)>0?x(r):[0,0,0]}function fe(e,t,n,r){let i=y(t,e.forward);return i<=0?[NaN,NaN]:[e.focal*y(t,e.right)/i*r+.5*n-.5,.5*r-e.focal*y(t,e.up)/i*r-.5]}function pe(e,n){let{width:r,height:i=r,budget:a,time:o,previousTime:s}=n,{field:c,camera:l}=re(e,{budget:a,time:o}),u=ce(l),d=r*i,f={width:r,height:i,color:new Uint8ClampedArray(d*4),depth:new Float32Array(d).fill(1/0),normal:new Float32Array(d*3),material:new Int8Array(d).fill(-1)},p=s===void 0?null:re(e,{budget:a,time:s}),m=p&&ce(p.camera);p&&(f.motion=new Float32Array(d*2));let h=(e,t)=>{let[n,a]=fe(m,t,r,i);f.motion[e*2]=n-e%r,f.motion[e*2+1]=a-Math.floor(e/r)};for(let e=0;e<d;e++){f.color[e*4+3]=255;let n=le(u,e%r,Math.floor(e/r),r,i),a=c?ue(c,u.position,n):1/0;if(!c||a===1/0){p&&h(e,n);continue}let o=S(u.position,n,a),s=de(c,o),l=c.material(o),d=Math.max(y(s,oe),0)+se,{rgb:g}=t[l];for(let t=0;t<3;t++)f.color[e*4+t]=g[t]*d;f.depth[e]=a*y(n,u.forward),f.normal[e*3]=y(s,u.right),f.normal[e*3+1]=y(s,u.up),f.normal[e*3+2]=-y(s,u.forward),f.material[e]=l,p&&h(e,S(c.moveTo(o,p.field),m.position,-1))}return f}var me=`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;function k(e){return e.split(`u_time`).length>2}var he=class{kind=`webgl2`;animated=!1;program=null;uResolution=null;uTime=null;canvas;gl;vertex;constructor(e,t){this.canvas=e,this.gl=t,this.vertex=this.compile(t.VERTEX_SHADER,me),t.bindVertexArray(t.createVertexArray())}compile(e,t){let{gl:n}=this,r=n.createShader(e);if(n.shaderSource(r,t),n.compileShader(r),!n.getShaderParameter(r,n.COMPILE_STATUS)){let e=n.getShaderInfoLog(r)??`unknown error`;throw n.deleteShader(r),Error(`GLSL compile error: ${e}`)}return r}show({glsl:e}){let{gl:t}=this,n=this.compile(t.FRAGMENT_SHADER,e),r=t.createProgram();if(t.attachShader(r,this.vertex),t.attachShader(r,n),t.linkProgram(r),t.deleteShader(n),!t.getProgramParameter(r,t.LINK_STATUS)){let e=t.getProgramInfoLog(r)??`unknown error`;throw t.deleteProgram(r),Error(`GLSL link error: ${e}`)}this.program&&t.deleteProgram(this.program),this.program=r,this.uResolution=t.getUniformLocation(r,`u_resolution`),this.uTime=t.getUniformLocation(r,`u_time`),this.animated=k(e)}draw(e){let{gl:t,canvas:n}=this;if(!this.program)return;let r=Math.min(window.devicePixelRatio||1,2),i=Math.max(1,Math.round(n.clientWidth*r));(n.width!==i||n.height!==i)&&(n.width=i,n.height=i),t.viewport(0,0,n.width,n.height),t.useProgram(this.program),t.uniform2f(this.uResolution,n.width,n.height),t.uniform1f(this.uTime,e),t.drawArrays(t.TRIANGLES,0,3)}},ge=class{kind=`cpu`;animated=!1;current=null;size=96;canvas;ctx;constructor(e,t){this.canvas=e,this.ctx=t}show(e){if(!e.ast)throw Error(`Pasted GLSL needs WebGL 2, and this browser only has the CPU renderer. Paste GFL code instead.`);this.current=e,this.animated=k(e.glsl)}draw(e){if(!this.current?.ast)return;let t=performance.now(),{size:n}=this,r=pe(this.current.ast,{width:n,time:e,budget:this.current.budget});this.canvas.width!==n&&(this.canvas.width=n,this.canvas.height=n),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(r.color),n,n),0,0);let i=performance.now()-t;i<40&&n<192?this.size=n+32:i>150&&n>64&&(this.size=n-32)}};function _e(e,t=!1){if(!t){let t=e.getContext(`webgl2`,{antialias:!1,preserveDrawingBuffer:!0});if(t)return new he(e,t)}let n=e.getContext(`2d`);if(!n)throw Error(`This browser can draw neither WebGL 2 nor a 2D canvas.`);return new ge(e,n)}var ve=`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;`;function A(e){return/\bvoid\s+main(Image)?\s*\(/.test(e)||/^\s*#version\b/m.test(e)}function ye(e){let t=e.replace(/^\s*#version[^\n]*\n?/m,``);return/\bvoid\s+mainImage\s*\(/.test(t)&&!/\bvoid\s+main\s*\(/.test(t)?`${ve}
#define iResolution vec3(u_resolution, 1.0)
#define iTime u_time
#define iTimeDelta 0.016
#define iFrame int(u_time * 60.0)
#define iMouse vec4(0.0)

${t}

void main() { mainImage(fragColor, gl_FragCoord.xy); }`:`${[`#version 300 es`,/\bprecision\s+\w+\s+float\b/.test(t)?``:`precision highp float;`,/\buniform\s+vec2\s+u_resolution\b/.test(t)?``:`uniform vec2 u_resolution;`,/\buniform\s+float\s+u_time\b/.test(t)?``:`uniform float u_time;`,/\bout\s+vec4\s+\w+/.test(t)?``:`out vec4 fragColor;`].filter(Boolean).join(`
`)}\n${t}`}function be(e){return e.replace(/^#version[^\n]*\n/m,``).replace(/^precision[^\n]*\n/m,``).replace(/^uniform vec2 u_resolution;\n/m,``).replace(/^uniform float u_time;\n/m,``).replace(/^out vec4 fragColor;\n/m,``).replace(/void main\(\)\s*\{/,`void mainImage(out vec4 fragColor, in vec2 fragCoord) {`).replace(/gl_FragCoord/g,`fragCoord`).replace(/u_resolution\.xy/g,`iResolution.xy`).replace(/u_resolution\.y/g,`iResolution.y`).replace(/\bu_resolution\b/g,`iResolution.xy`).replace(/\bu_time\b/g,`iTime`).replace(/^\n+/,`// Made with the GFL playground: https://suitzero.github.io/gfl/playground.html
`)}var j=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function xe(e){return e.split(/\n\s*\n/).map(e=>`<p>${j(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``)}function M(e,t){let n=t.type===`vec3`?`[x y z]`:t.integer?`integer`:t.type,r=t.default===void 0?``:Array.isArray(t.default)?`[${t.default.join(` `)}]`:String(t.default);return`<li><code>:${j(e)}</code> <span class="dim">${j(n)}${r?` = ${j(r)}`:``}</span> ${j(t.doc)}</li>`}function Se(){let e={},r={primitive:`Primitives`,transform:`Transforms`,csg:`Combining`,modifier:`Modifiers`,scene:`Scene`,"scene-item":`Scene items`};for(let[t,n]of Object.entries(i)){if(n.inert)continue;let[r,i]=n.children,a=i===0?``:i===1?` child`:r===0?` item…`:` child…`,o=Object.entries(n.params).filter(([,e])=>!e.inert);(e[n.category]??=[]).push(`
      <div class="ref-node">
        <div><code>(${j(t)}${a})</code> <span class="dim">${j(n.doc)}</span></div>
        ${o.length?`<ul>${o.map(([e,t])=>M(e,t)).join(``)}</ul>`:``}
      </div>`)}let a=Object.entries(n).map(([e,t])=>`<li><code>${j(e)}</code> <span class="dim">${j(t.doc)}</span></li>`).join(``),o=t.map(({name:e,rgb:t})=>`<span class="swatch" title="${e}"><i style="background: rgb(${t.join(`,`)})"></i>${e}</span>`).join(``);return`
    ${Object.entries(e).map(([e,t])=>`<h3>${r[e]??e}</h3>${t.join(``)}`).join(``)}
    <h3>Level of detail</h3>
    <p class="dim">Any shape also takes these two, always together:</p>
    <ul>${Object.entries(l).map(([e,t])=>M(e,t)).join(``)}</ul>
    <h3>Code</h3>
    <ul>
      <li><code>(define name value)</code> <span class="dim">a top-level name for a number, vector, color or shape</span></li>
      <li><code>(define (name arg …) body)</code> <span class="dim">a function, called as (name arg …)</span></li>
      <li><code>(let ((name value) …) body)</code> <span class="dim">local names</span></li>
      <li><code>time</code> <span class="dim">seconds since the page started</span></li>
      <li><code>; text</code> <span class="dim">a comment, up to the end of the line</span></li>
    </ul>
    <h3>Operators</h3>
    <ul>${a}</ul>
    <p class="dim">Constants: ${Object.keys(f).map(e=>`<code>${e}</code>`).join(` `)}</p>
    <h3>Palette</h3>
    <div class="palette">${o}</div>`}var Ce=[...new Set(v.map(e=>e.chapter))],we=0,Te=Ce.map(e=>`
  <div class="chapter">${j(e)}</div>
  ${v.filter(t=>t.chapter===e).map(e=>`
    <a class="lesson-link" href="#${e.id}" data-id="${e.id}"><span class="num">${++we}</span>${j(e.title)}</a>`).join(``)}
`).join(``);document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> Playground <span class="dim">· learn the Geometric Function Language by editing it</span></div>
    <nav>
      <a href="./index.html">Research demo</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <aside class="sidebar">${Te}</aside>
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
      <div class="tabs">
        <button class="tab active" data-tab="reference">Reference</button>
        <button class="tab" data-tab="glsl">Generated GLSL</button>
      </div>
      <div class="tab-body" id="tab-reference">${Se()}</div>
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
`;var N=e=>document.getElementById(e),P=N(`code`),F=N(`gutter`),I=N(`status`),L=N(`glsl-code`),Ee=N(`tab-glsl`),De=N(`budget`),Oe=N(`play`),R=new Map,z=v[0],B=-1,V,H=null,U=!0,W=performance.now(),G=0,K=()=>U?(performance.now()-W)/1e3:G;function q(){let e=Number(De.value);return e>=100?1/0:e}function J(e){let t=N(`view`),n=document.createElement(`canvas`);if(n.id=`view`,e&&n.classList.add(`cpu`),t.replaceWith(n),V=_e(n,e),N(`renderer`).textContent=V.kind===`webgl2`?`WebGL 2 · compiled GLSL`:`CPU · reference interpreter`,H)try{V.show(H)}catch(e){Y(e.message,`error`)}}function ke(){let e=P.value.split(`
`).length,t=``;for(let n=1;n<=e;n++)t+=`${n===B?`●`:``}${n}\n`;F.textContent=t,F.scrollTop=P.scrollTop}function Y(e,t){I.textContent=e,I.className=`status ${t}`}var X=!1;function Z(){V.kind===`cpu`&&!X&&(X=!0,setTimeout(()=>{X=!1,V.draw(K())},0))}function Ae(e,t){try{V.show(e)}catch(n){if(console.error(n),!t||V.kind===`cpu`)return Y(n.message,`error`),!1;J(!0),V.show(e)}return H=e,!0}function Q(){B=-1;try{if(A(P.value)){let e=ye(P.value);Ae({ast:null,glsl:e,budget:q()},!1)&&(L.textContent=e,Y(`OK · raw GLSL${V.animated?` · animated`:``}`,`ok`))}else{let e=d(P.value),t=q(),n=ee(e,t);Ae({ast:e,glsl:n,budget:t},!0)&&(L.textContent=n,Y(V.animated?`OK · animated`:`OK`,`ok`),Z())}}catch(e){e instanceof o&&e.line>0&&(B=e.line),Y(e.message,`error`)}ke()}async function je(e,t){try{await navigator.clipboard.writeText(e),N(`copy-note`).textContent=`${t} copied`}catch{let e=document.createRange();e.selectNodeContents(L),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),N(`copy-note`).textContent=`Selected; press Ctrl+C or ⌘C`}setTimeout(()=>{N(`copy-note`).textContent=``},2500)}N(`copy-glsl`).addEventListener(`click`,()=>{je(L.textContent??``,`GLSL`)}),N(`copy-shadertoy`).addEventListener(`click`,()=>{je(A(P.value)&&/\bmainImage\s*\(/.test(P.value)?P.value:be(L.textContent??``),`Shadertoy version`)});function Me(e){P.value&&z&&R.set(z.id,P.value),z=te(e)??v[0],N(`lesson-title`).textContent=z.title,N(`lesson-text`).innerHTML=xe(z.text),P.value=R.get(z.id)??z.code,P.scrollTop=0,document.querySelectorAll(`.lesson-link`).forEach(e=>{e.classList.toggle(`active`,e.dataset.id===z.id)});let t=v.indexOf(z);N(`prev`).disabled=t===0,N(`next`).disabled=t===v.length-1,document.title=`${z.title} · GFL Playground`,Q()}var Ne=0;P.addEventListener(`input`,()=>{ke(),clearTimeout(Ne),Ne=window.setTimeout(Q,200)}),P.addEventListener(`scroll`,()=>{F.scrollTop=P.scrollTop}),P.addEventListener(`keydown`,e=>{e.key===`Tab`&&!e.shiftKey&&(e.preventDefault(),P.setRangeText(`  `,P.selectionStart,P.selectionEnd,`end`),P.dispatchEvent(new Event(`input`)))}),N(`reset-code`).addEventListener(`click`,()=>{R.delete(z.id),P.value=z.code,Q()}),N(`prev`).addEventListener(`click`,()=>{location.hash=v[Math.max(0,v.indexOf(z)-1)].id}),N(`next`).addEventListener(`click`,()=>{location.hash=v[Math.min(v.length-1,v.indexOf(z)+1)].id}),window.addEventListener(`hashchange`,()=>Me(location.hash.slice(1))),Oe.addEventListener(`click`,()=>{U?(G=K(),U=!1):(W=performance.now()-G*1e3,U=!0),Oe.textContent=U?`Pause`:`Play`,Z()}),N(`rewind`).addEventListener(`click`,()=>{W=performance.now(),G=0,Z()}),De.addEventListener(`input`,()=>{N(`budget-value`).textContent=Number.isFinite(q())?String(q()):`∞`,Q()}),N(`force-cpu`).addEventListener(`change`,e=>{J(e.target.checked),Z()}),document.querySelectorAll(`.tab`).forEach(e=>{e.addEventListener(`click`,()=>{document.querySelectorAll(`.tab`).forEach(t=>t.classList.toggle(`active`,t===e)),N(`tab-reference`).hidden=e.dataset.tab!==`reference`,Ee.hidden=e.dataset.tab!==`glsl`})}),J(!1),Me(location.hash.slice(1));var Pe=0;function $(){N(`time`).textContent=`t = ${K().toFixed(1)} s`,H&&(V.kind===`webgl2`?V.draw(K()):U&&V.animated&&performance.now()-Pe>120&&(Pe=performance.now(),V.draw(K()))),requestAnimationFrame($)}requestAnimationFrame($);