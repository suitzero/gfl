import{_ as e,a as t,b as n,c as r,d as i,g as a,l as o,m as s,p as c,s as l,t as u,u as d,v as f,x as p,y as m}from"./share-BkbGSo3U.js";function h(e){if(typeof e!=`number`)return e.op===`time`?`u_time`:n[e.op].glsl(e.args.map(h));if(e<0)return`(-${h(-e)})`;let t=e.toFixed(5);if(Number(t)===e)return t;let r=String(e);return/[.e]/.test(r)?r:`${r}.0`}function g(e){return`vec3(${e.map(h).join(`, `)})`}function ee(t,n=1/0){s(t);let{camera:i,geometry:o}=r(t),u=0,d=e=>`${e}${u++}`;function p(e,t,r){let i=l(e,n),a=e=>c(i,e),o=(e,t=``)=>{let n=d(`p`),a=p(i.children[0],n,r);if(!t)return{...a,code:e(n)+a.code};let o=d(`d`);return{code:`${e(n)}${a.code}    float ${o} = ${a.dist}${t};\n`,dist:o,mat:a.mat}},s=e=>{let t=d(`d`);return{code:`    float ${t} = ${e};\n`,dist:t,mat:h(r)}};switch(i.type){case`sphere`:return s(`sdSphere(${t}${i.params.center?` - ${g(a(`center`))}`:``}, ${h(a(`radius`))})`);case`box`:return s(`sdBox(${t}, ${g(a(`size`))})`);case`plane`:return s(`sdPlane(${t}, ${g(a(`normal`))}, ${h(a(`offset`))})`);case`translate`:return o(e=>`    vec3 ${e} = ${t} - ${g(a(`offset`))};\n`);case`scale`:{let e=h(a(`factor`));return o(n=>`    vec3 ${n} = ${t} / ${e};\n`,` * ${e}`)}case`rotate`:return o(e=>`    vec3 ${e} = rotateAxis(${t}, ${g(a(`axis`))}, -(${h(a(`angle`))}));\n`);case`repeat`:{let e=h(a(`spacing`));return o(n=>`    vec3 ${n} = ${t};
    {
        vec3 ax = normalize(${g(a(`axis`))});
        float cellIndex = floor(dot(${n}, ax) / ${e} + 0.5);
        cellIndex = clamp(cellIndex, 0.0, ${h(a(`count`)-1)});
        ${n} -= ax * (cellIndex * ${e});
    }
`)}case`mirror`:return o(e=>`    vec3 ${e} = ${t};
    {
        vec3 ax = normalize(${g(a(`axis`))});
        float d = dot(${e}, ax);
        if (d < 0.0) ${e} -= 2.0 * d * ax;
    }
`);case`radial-repeat`:return o(e=>`    vec3 ${e} = ${t};
    {
        vec3 ax = normalize(${g(a(`axis`))});
        vec3 up = abs(ax.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 right = normalize(cross(up, ax));
        vec3 fwd = cross(ax, right);
        float x = dot(${e}, right);
        float z = dot(${e}, fwd);
        float sector = 6.28318530718 / float(${a(`count`)});
        float copy = x == 0.0 && z == 0.0 ? 0.0 : floor(atan(x, z) / sector + 0.5);
        ${e} = rotateAxis(${e}, ax, copy * sector);
    }
`);case`material`:return p(i.children[0],t,f(a(`color`)));case`union`:case`subtract`:case`intersect`:case`smooth-union`:{let e=p(i.children[0],t,r);for(let n of i.children.slice(1)){let o=p(n,t,r),s=d(`d`),[c,l]=[e.dist,o.dist],[u,f]={union:[`opUnion(${c}, ${l})`,`${l} < ${c}`],subtract:[`opSubtract(${l}, ${c})`,`-${l} > ${c}`],intersect:[`opIntersect(${c}, ${l})`,`${l} > ${c}`],"smooth-union":[`opSmoothUnion(${c}, ${l}, ${h(a(`k`)??1)})`,`${l} < ${c}`]}[i.type],m=`${e.code}${o.code}    float ${s} = ${u};\n`,g=e.mat;o.mat!==e.mat&&(g=d(`m`),m+=`    float ${g} = ${f} ? ${o.mat} : ${e.mat};\n`),e={code:m,dist:s,mat:g}}return e}default:throw Error(`No GLSL for node '${i.type}'`)}}let m=o&&p(o,`p`,a);return`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;

const vec3 PALETTE[16] = vec3[16](
    ${e.map(({rgb:e})=>`vec3(${e.map(e=>`${e}.0`).join(`, `)}) / 255.0`).join(`,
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

    vec3 ro = ${g(c(i,`position`))};
    vec3 cw = normalize(-ro);
    vec3 up = abs(cw.y) < 0.9999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));

    float fov = ${h(c(i,`fov`))};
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
}`}var _=[{id:`hello-sphere`,chapter:`Basics`,title:`Hello, sphere`,text:"A GFL program describes a shape as a signed distance field. The smallest program is one node in parentheses.\n\nParameters start with a colon, like `:radius`. Change the number and the picture updates as you type. Lines that start with `;` are comments.",code:`; One node. Try :radius 0.5 or 1.5.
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
  (material :color "dark-green" (plane :offset 1.2)))`},{id:`primitives-gallery`,chapter:`Putting it together`,title:`Primitives gallery`,text:'A tribute to Inigo Quilez\'s Shadertoy "Raymarching - Primitives": rows of shapes on a checkered floor, with the camera circling slowly. Only the layout is borrowed; the program is written from scratch.\n\nGFL has three primitives, so the other shapes come from combining them: `intersect` a box and a ball for a rounded box, `subtract` for hollow and cut shapes, `smooth-union` for a capsule. The checkered floor is two `repeat`s of a thin tile, and the sky is the inside of a hollow ball.',code:`; After "Raymarching - Primitives" by Inigo Quilez (iq),
; https://www.shadertoy.com/view/ld3Gz2 . Rebuilt from scratch in GFL.
(define (at x z color shape)
  (translate :offset [x 0 z] (material :color color shape)))
(define ball (sphere :radius 0.25))
(define cube (box :size [0.2 0.2 0.2]))
(define tile (box :size [0.1 0.01 0.1]))

(scene
  (camera :position [(* 6 (cos (* 0.1 time))) 1.8 (* 6 (sin (* 0.1 time)))] :fov 50)
  ; sky: the inside of a hollow ball around everything
  (material :color "lavender" (subtract (box :size [40 40 40]) (sphere :radius 30)))
  ; floor: a plane with dark tiles on it, two per cell
  (material :color "dark-gray" (plane :offset 0.25))
  (material :color "dark-blue"
    (translate :offset [-6 -0.25 -6]
      (repeat :count 30 :axis [1 0 0] :spacing 0.4
        (repeat :count 30 :axis [0 0 1] :spacing 0.4
          (union tile (translate :offset [0.2 0 0.2] tile))))))
  ; back row
  (at -1.5 -1 "red" ball)
  (at -0.5 -1 "orange" cube)
  (at 0.5 -1 "yellow" (intersect cube (sphere :radius 0.27)))      ; rounded box
  (at 1.5 -1 "green" (subtract cube (sphere :radius 0.26)))        ; hollow box
  ; middle row
  (at -1.5 0 "blue" (smooth-union :k 0.1
                      (sphere :radius 0.15 :center [0 -0.1 0])
                      (sphere :radius 0.15 :center [0 0.1 0])))   ; capsule
  (at -0.5 0 "lavender" (rotate :axis [1 0 1] :angle 0.96 cube))  ; on its corner
  (at 0.5 0 "pink" (subtract ball cube))                          ; ball with a cube cut out
  (at 1.5 0 "peach" (intersect ball (box :size [0.25 0.08 0.25]))) ; disc
  ; front row
  (at -1.5 1 "dark-green" (box :size [0.25 0.06 0.06]))           ; bar
  (at -0.5 1 "brown" (union (box :size [0.22 0.05 0.05])
                            (box :size [0.05 0.22 0.05])
                            (box :size [0.05 0.05 0.22])))        ; cross
  (at 0.5 1 "white" (smooth-union :k 0.05 ball (sphere :radius 0.12 :center [0 0.3 0])))
  (at 1.5 1 "dark-purple" (repeat :count 3 :axis [0 1 0] :spacing 0.16
                            (translate :offset [0 -0.16 0] (box :size [0.2 0.05 0.2])))))`}];function v(e){return _.find(t=>t.id===e)}var te=`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;function y(e){return e.split(`u_time`).length>2}var ne=class{kind=`webgl2`;animated=!1;program=null;uResolution=null;uTime=null;canvas;gl;vertex;constructor(e,t){this.canvas=e,this.gl=t,this.vertex=this.compile(t.VERTEX_SHADER,te),t.bindVertexArray(t.createVertexArray())}compile(e,t){let{gl:n}=this,r=n.createShader(e);if(n.shaderSource(r,t),n.compileShader(r),!n.getShaderParameter(r,n.COMPILE_STATUS)){let e=n.getShaderInfoLog(r)??`unknown error`;throw n.deleteShader(r),Error(`GLSL compile error: ${e}`)}return r}show({glsl:e}){let{gl:t}=this,n=this.compile(t.FRAGMENT_SHADER,e),r=t.createProgram();if(t.attachShader(r,this.vertex),t.attachShader(r,n),t.linkProgram(r),t.deleteShader(n),!t.getProgramParameter(r,t.LINK_STATUS)){let e=t.getProgramInfoLog(r)??`unknown error`;throw t.deleteProgram(r),Error(`GLSL link error: ${e}`)}this.program&&t.deleteProgram(this.program),this.program=r,this.uResolution=t.getUniformLocation(r,`u_resolution`),this.uTime=t.getUniformLocation(r,`u_time`),this.animated=y(e)}draw(e){let{gl:t,canvas:n}=this;if(!this.program)return;let r=Math.min(window.devicePixelRatio||1,2),i=Math.max(1,Math.round(n.clientWidth*r));(n.width!==i||n.height!==i)&&(n.width=i,n.height=i),t.viewport(0,0,n.width,n.height),t.useProgram(this.program),t.uniform2f(this.uResolution,n.width,n.height),t.uniform1f(this.uTime,e),t.drawArrays(t.TRIANGLES,0,3)}},re=class{kind=`cpu`;animated=!1;current=null;size=96;canvas;ctx;constructor(e,t){this.canvas=e,this.ctx=t}show(e){if(!e.ast)throw Error(`Pasted GLSL needs WebGL 2, and this browser only has the CPU renderer. Paste GFL code instead.`);this.current=e,this.animated=y(e.glsl)}draw(e){if(!this.current?.ast)return;let n=performance.now(),{size:r}=this,i=t(this.current.ast,{width:r,time:e,budget:this.current.budget});this.canvas.width!==r&&(this.canvas.width=r,this.canvas.height=r),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(i.color),r,r),0,0);let a=performance.now()-n;a<40&&r<192?this.size=r+32:a>150&&r>64&&(this.size=r-32)}};function ie(e,t=!1){if(!t){let t=e.getContext(`webgl2`,{antialias:!1,preserveDrawingBuffer:!0});if(t)return new ne(e,t)}let n=e.getContext(`2d`);if(!n)throw Error(`This browser can draw neither WebGL 2 nor a 2D canvas.`);return new re(e,n)}var ae=`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;`;function b(e){return/\bvoid\s+main(Image)?\s*\(/.test(e)||/^\s*#version\b/m.test(e)}function x(e){let t=e.replace(/^\s*#version[^\n]*\n?/m,``);return/\bvoid\s+mainImage\s*\(/.test(t)&&!/\bvoid\s+main\s*\(/.test(t)?`${ae}
#define iResolution vec3(u_resolution, 1.0)
#define iTime u_time
#define iTimeDelta 0.016
#define iFrame int(u_time * 60.0)
#define iMouse vec4(0.0)

${t}

void main() { mainImage(fragColor, gl_FragCoord.xy); }`:`${[`#version 300 es`,/\bprecision\s+\w+\s+float\b/.test(t)?``:`precision highp float;`,/\buniform\s+vec2\s+u_resolution\b/.test(t)?``:`uniform vec2 u_resolution;`,/\buniform\s+float\s+u_time\b/.test(t)?``:`uniform float u_time;`,/\bout\s+vec4\s+\w+/.test(t)?``:`out vec4 fragColor;`].filter(Boolean).join(`
`)}\n${t}`}function oe(e){return e.replace(/^#version[^\n]*\n/m,``).replace(/^precision[^\n]*\n/m,``).replace(/^uniform vec2 u_resolution;\n/m,``).replace(/^uniform float u_time;\n/m,``).replace(/^out vec4 fragColor;\n/m,``).replace(/void main\(\)\s*\{/,`void mainImage(out vec4 fragColor, in vec2 fragCoord) {`).replace(/gl_FragCoord/g,`fragCoord`).replace(/u_resolution\.xy/g,`iResolution.xy`).replace(/u_resolution\.y/g,`iResolution.y`).replace(/\bu_resolution\b/g,`iResolution.xy`).replace(/\bu_time\b/g,`iTime`).replace(/^\n+/,`// Made with the GFL playground: https://suitzero.github.io/gfl/playground.html
`)}var S=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function se(e){return e.split(/\n\s*\n/).map(e=>`<p>${S(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``)}function C(e,t){let n=t.type===`vec3`?`[x y z]`:t.integer?`integer`:t.type,r=t.default===void 0?``:Array.isArray(t.default)?`[${t.default.join(` `)}]`:String(t.default);return`<li><code>:${S(e)}</code> <span class="dim">${S(n)}${r?` = ${S(r)}`:``}</span> ${S(t.doc)}</li>`}function ce(){let t={},r={primitive:`Primitives`,transform:`Transforms`,csg:`Combining`,modifier:`Modifiers`,scene:`Scene`,"scene-item":`Scene items`};for(let[e,n]of Object.entries(i)){if(n.inert)continue;let[r,i]=n.children,a=i===0?``:i===1?` child`:r===0?` item…`:` child…`,o=Object.entries(n.params).filter(([,e])=>!e.inert);(t[n.category]??=[]).push(`
      <div class="ref-node">
        <div><code>(${S(e)}${a})</code> <span class="dim">${S(n.doc)}</span></div>
        ${o.length?`<ul>${o.map(([e,t])=>C(e,t)).join(``)}</ul>`:``}
      </div>`)}let a=Object.entries(n).map(([e,t])=>`<li><code>${S(e)}</code> <span class="dim">${S(t.doc)}</span></li>`).join(``),o=e.map(({name:e,rgb:t})=>`<span class="swatch" title="${e}"><i style="background: rgb(${t.join(`,`)})"></i>${e}</span>`).join(``);return`
    ${Object.entries(t).map(([e,t])=>`<h3>${r[e]??e}</h3>${t.join(``)}`).join(``)}
    <h3>Level of detail</h3>
    <p class="dim">Any shape also takes these two, always together:</p>
    <ul>${Object.entries(d).map(([e,t])=>C(e,t)).join(``)}</ul>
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
    <p class="dim">Constants: ${Object.keys(m).map(e=>`<code>${e}</code>`).join(` `)}</p>
    <h3>Palette</h3>
    <div class="palette">${o}</div>`}var le=[...new Set(_.map(e=>e.chapter))],ue=0,de=le.map(e=>`
  <div class="chapter">${S(e)}</div>
  ${_.filter(t=>t.chapter===e).map(e=>`
    <a class="lesson-link" href="#${e.id}" data-id="${e.id}"><span class="num">${++ue}</span>${S(e.title)}</a>`).join(``)}
`).join(``);document.querySelector(`#app`).innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong> Playground <span class="dim">· learn the Geometric Function Language by editing it</span></div>
    <nav>
      <a href="./index.html">Photo → program</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <aside class="sidebar">${de}</aside>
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
      <div class="tab-body" id="tab-reference">${ce()}</div>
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
`;var w=e=>document.getElementById(e),T=w(`code`),E=w(`gutter`),D=w(`status`),O=w(`glsl-code`),k=w(`tab-glsl`),A=w(`budget`),j=w(`play`),M=new Map,N=_[0],P=-1,F,I=null,L=!0,R=performance.now(),z=0,B=()=>L?(performance.now()-R)/1e3:z;function V(){let e=Number(A.value);return e>=100?1/0:e}function H(e){let t=w(`view`),n=document.createElement(`canvas`);if(n.id=`view`,e&&n.classList.add(`cpu`),t.replaceWith(n),F=ie(n,e),w(`renderer`).textContent=F.kind===`webgl2`?`WebGL 2 · compiled GLSL`:`CPU · reference interpreter`,I)try{F.show(I)}catch(e){W(e.message,`error`)}}function U(){let e=T.value.split(`
`).length,t=``;for(let n=1;n<=e;n++)t+=`${n===P?`●`:``}${n}\n`;E.textContent=t,E.scrollTop=T.scrollTop}function W(e,t){D.textContent=e,D.className=`status ${t}`}var G=!1;function K(){F.kind===`cpu`&&!G&&(G=!0,setTimeout(()=>{G=!1,F.draw(B())},0))}function q(e,t){try{F.show(e)}catch(n){if(console.error(n),!t||F.kind===`cpu`)return W(n.message,`error`),!1;H(!0),F.show(e)}return I=e,!0}function J(){P=-1;try{if(b(T.value)){let e=x(T.value);q({ast:null,glsl:e,budget:V()},!1)&&(O.textContent=e,W(`OK · raw GLSL${F.animated?` · animated`:``}`,`ok`))}else{let e=o(T.value),t=V(),n=ee(e,t);q({ast:e,glsl:n,budget:t},!0)&&(O.textContent=n,W(F.animated?`OK · animated`:`OK`,`ok`),K())}}catch(e){e instanceof p&&e.line>0&&(P=e.line),W(e.message,`error`)}U()}async function Y(e,t){try{await navigator.clipboard.writeText(e),w(`copy-note`).textContent=`${t} copied`}catch{let e=document.createRange();e.selectNodeContents(O),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),w(`copy-note`).textContent=`Selected; press Ctrl+C or ⌘C`}setTimeout(()=>{w(`copy-note`).textContent=``},2500)}w(`copy-glsl`).addEventListener(`click`,()=>{Y(O.textContent??``,`GLSL`)}),w(`copy-shadertoy`).addEventListener(`click`,()=>{Y(b(T.value)&&/\bmainImage\s*\(/.test(T.value)?T.value:oe(O.textContent??``),`Shadertoy version`)});function X(e){T.value&&N&&M.set(N.id,T.value);let t=u(e);N=t===null?v(e)??_[0]:{id:e,chapter:``,title:`A program from a link`,text:`This program came from a link, for example the photo search on the research demo page. Edit it like any lesson.`,code:t},w(`lesson-title`).textContent=N.title,w(`lesson-text`).innerHTML=se(N.text),T.value=M.get(N.id)??N.code,T.scrollTop=0,document.querySelectorAll(`.lesson-link`).forEach(e=>{e.classList.toggle(`active`,e.dataset.id===N.id)});let n=_.indexOf(N);w(`prev`).disabled=n===0,w(`next`).disabled=n===_.length-1,document.title=`${N.title} · GFL Playground`,J()}var Z=0;T.addEventListener(`input`,()=>{U(),clearTimeout(Z),Z=window.setTimeout(J,200)}),T.addEventListener(`scroll`,()=>{E.scrollTop=T.scrollTop}),T.addEventListener(`keydown`,e=>{e.key===`Tab`&&!e.shiftKey&&(e.preventDefault(),T.setRangeText(`  `,T.selectionStart,T.selectionEnd,`end`),T.dispatchEvent(new Event(`input`)))}),w(`reset-code`).addEventListener(`click`,()=>{M.delete(N.id),T.value=N.code,J()}),w(`prev`).addEventListener(`click`,()=>{location.hash=_[Math.max(0,_.indexOf(N)-1)].id}),w(`next`).addEventListener(`click`,()=>{location.hash=_[Math.min(_.length-1,_.indexOf(N)+1)].id}),window.addEventListener(`hashchange`,()=>X(location.hash.slice(1))),j.addEventListener(`click`,()=>{L?(z=B(),L=!1):(R=performance.now()-z*1e3,L=!0),j.textContent=L?`Pause`:`Play`,K()}),w(`rewind`).addEventListener(`click`,()=>{R=performance.now(),z=0,K()}),A.addEventListener(`input`,()=>{w(`budget-value`).textContent=Number.isFinite(V())?String(V()):`∞`,J()}),w(`force-cpu`).addEventListener(`change`,e=>{H(e.target.checked),K()}),document.querySelectorAll(`.tab`).forEach(e=>{e.addEventListener(`click`,()=>{document.querySelectorAll(`.tab`).forEach(t=>t.classList.toggle(`active`,t===e)),w(`tab-reference`).hidden=e.dataset.tab!==`reference`,k.hidden=e.dataset.tab!==`glsl`})}),H(!1),X(location.hash.slice(1));var Q=0;function $(){w(`time`).textContent=`t = ${B().toFixed(1)} s`,I&&(F.kind===`webgl2`?F.draw(B()):L&&F.animated&&performance.now()-Q>120&&(Q=performance.now(),F.draw(B()))),requestAnimationFrame($)}requestAnimationFrame($);