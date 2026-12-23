import{C as e,S as t,a as n,b as r,c as i,d as a,f as o,g as s,h as c,l,m as u,o as d,s as f,t as p,u as m,v as h,w as ee,x as te,y as g}from"./share-CU8dyb-A.js";function _(e){if(typeof e!=`number`)return e.op===`time`?`u_time`:t[e.op].glsl(e.args.map(_));if(e<0)return`(-${_(-e)})`;let n=e.toFixed(5);if(Number(n)===e)return n;let r=String(e);return/[.e]/.test(r)?r:`${r}.0`}function v(e){return`vec3(${e.map(_).join(`, `)})`}function ne(e,t=1/0){c(e);let{camera:n,geometry:a}=i(e),o=0,s=e=>`${e}${o++}`;function l(e,n,i){let a=f(e,t),o=e=>u(a,e),c=(e,t=``)=>{let n=s(`p`),r=l(a.children[0],n,i);if(!t)return{...r,code:e(n)+r.code};let o=s(`d`);return{code:`${e(n)}${r.code}    float ${o} = ${r.dist}${t};\n`,dist:o,mat:r.mat}},d=e=>{let t=s(`d`);return{code:`    float ${t} = ${e};\n`,dist:t,mat:_(i)}};switch(a.type){case`sphere`:return d(`sdSphere(${n}${a.params.center?` - ${v(o(`center`))}`:``}, ${_(o(`radius`))})`);case`box`:return d(`sdBox(${n}, ${v(o(`size`))})`);case`plane`:return d(`sdPlane(${n}, ${v(o(`normal`))}, ${_(o(`offset`))})`);case`translate`:return c(e=>`    vec3 ${e} = ${n} - ${v(o(`offset`))};\n`);case`scale`:{let e=_(o(`factor`));return c(t=>`    vec3 ${t} = ${n} / ${e};\n`,` * ${e}`)}case`rotate`:return c(e=>`    vec3 ${e} = rotateAxis(${n}, ${v(o(`axis`))}, -(${_(o(`angle`))}));\n`);case`repeat`:{let e=_(o(`spacing`));return c(t=>`    vec3 ${t} = ${n};
    {
        vec3 ax = normalize(${v(o(`axis`))});
        float cellIndex = floor(dot(${t}, ax) / ${e} + 0.5);
        cellIndex = clamp(cellIndex, 0.0, ${_(o(`count`)-1)});
        ${t} -= ax * (cellIndex * ${e});
    }
`)}case`mirror`:return c(e=>`    vec3 ${e} = ${n};
    {
        vec3 ax = normalize(${v(o(`axis`))});
        float d = dot(${e}, ax);
        if (d < 0.0) ${e} -= 2.0 * d * ax;
    }
`);case`radial-repeat`:return c(e=>`    vec3 ${e} = ${n};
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
`);case`material`:return l(a.children[0],n,r(o(`color`)));case`union`:case`subtract`:case`intersect`:case`smooth-union`:{let e=l(a.children[0],n,i);for(let t of a.children.slice(1)){let r=l(t,n,i),c=s(`d`),[u,d]=[e.dist,r.dist],[f,p]={union:[`opUnion(${u}, ${d})`,`${d} < ${u}`],subtract:[`opSubtract(${d}, ${u})`,`-${d} > ${u}`],intersect:[`opIntersect(${u}, ${d})`,`${d} > ${u}`],"smooth-union":[`opSmoothUnion(${u}, ${d}, ${_(o(`k`)??1)})`,`${d} < ${u}`]}[a.type],m=`${e.code}${r.code}    float ${c} = ${f};\n`,h=e.mat;r.mat!==e.mat&&(h=s(`m`),m+=`    float ${h} = ${p} ? ${r.mat} : ${e.mat};\n`),e={code:m,dist:c,mat:h}}return e}default:throw Error(`No GLSL for node '${a.type}'`)}}let d=a&&l(a,`p`,h);return`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;

const vec3 PALETTE[16] = vec3[16](
    ${g.map(({rgb:e})=>`vec3(${e.map(e=>`${e}.0`).join(`, `)}) / 255.0`).join(`,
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
${d?`${d.code}    return vec2(${d.dist}, ${d.mat});`:`    return vec2(9999.0, 0.0);`}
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

    vec3 ro = ${v(u(n,`position`))};
    vec3 cw = normalize(-ro);
    vec3 up = abs(cw.y) < 0.9999 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, -1.0);
    vec3 cu = normalize(cross(cw, up));
    vec3 cv = normalize(cross(cu, cw));

    float fov = ${_(u(n,`fov`))};
    vec3 rd = normalize(uv.x * cu + uv.y * cv + cw * ${m(`fov`)});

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
}`}var y=[{id:`hello-sphere`,chapter:`Basics`,title:`Hello, sphere`,text:"A GFL program describes a shape as a signed distance field. The smallest program is one node in parentheses.\n\nParameters start with a colon, like `:radius`. Change the number and the picture updates as you type. Lines that start with `;` are comments.",code:`; One node. Try :radius 0.5 or 1.5.
(sphere :radius 1)`},{id:`primitives`,chapter:`Basics`,title:`Primitives and the scene`,text:"There are three primitives: `sphere`, `box` and `plane`. A `scene` holds a camera and any number of shapes, which are drawn together.\n\n`box :size` is half the width, height and depth. A plane is an endless floor; a floor at height y needs `:offset` -y.",code:`(scene
  (camera :position [0 2 6])
  (sphere :radius 0.6 :center [-1.6 0 0])
  (box :size [0.6 0.6 0.6])        ; centered at the origin
  (sphere :radius 0.4 :center [1.6 -0.2 0])
  (plane :offset 0.6))             ; floor at y = -0.6`},{id:`camera`,chapter:`Basics`,title:`Camera`,text:"The camera always looks at the origin. Move it with `:position` and zoom with `:fov`, the field of view in degrees.\n\nA scene takes at most one camera. Without one, the camera sits at [0 0 2.5] with a 45 degree view.",code:`(scene
  ; Try [8 1 0], [0 8 0.1] or :fov 30.
  (camera :position [3 2.5 3] :fov 60)
  (box :size [1 0.4 0.4])
  (plane :offset 0.4))`},{id:`colors`,chapter:`Basics`,title:`Colors`,text:`Wrap a shape in \`material\` to color it. A color is a palette name in quotes or [r g b] between 0 and 1; RGB snaps to the nearest of the 16 palette colors.

When materials are nested, the innermost one wins. The full palette is under Reference.`,code:`(scene
  (camera :position [0 1.25 6])
  (material :color "red" (sphere :radius 0.6 :center [-1.5 0 0]))
  (material :color "yellow" (sphere :radius 0.6))
  (material :color [0.2 0.6 1] (sphere :radius 0.6 :center [1.5 0 0]))
  (material :color "dark-green" (plane :offset 0.6)))`},{id:`transforms`,chapter:`Transforms`,title:`Translate, rotate, scale`,text:"Transforms change the one shape inside them. `translate` moves it, `rotate` turns it about an axis through the origin (angles in radians), and `scale` resizes it.\n\nEach transform takes exactly one child. To move several shapes at once, wrap them in `union`.",code:`(scene
  (camera :position [0 2 7])
  (translate :offset [-2 0 0]
    (box :size [0.5 0.5 0.5]))
  (rotate :axis [0 1 0] :angle 0.8
    (box :size [0.5 0.5 0.5]))
  (translate :offset [2 0.25 0]
    (scale :factor 1.5 (box :size [0.5 0.5 0.5])))
  (material :color "dark-blue" (plane :offset 0.5)))`},{id:`nesting`,chapter:`Transforms`,title:`Order matters`,text:`Transforms apply from the inside out. Move a box and then turn it, and it swings around the origin. Turn it and then move it, and it spins in place.

Change both angles to the same value and compare the two boxes.`,code:`(scene
  (camera :position [0 4.5 5.5])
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
  (camera :position [0 2 7])
  (translate :offset [-1.9 0 0]
    (union (box :size [0.6 0.6 0.6]) (sphere :radius 0.8)))
  (intersect (box :size [0.6 0.6 0.6]) (sphere :radius 0.8))
  (translate :offset [1.9 0 0]
    (subtract (box :size [0.6 0.6 0.6]) (sphere :radius 0.8)))
  (material :color "dark-blue" (plane :offset 0.8)))`},{id:`smooth-union`,chapter:`Combining`,title:`Smooth union`,text:"`smooth-union` melts its children together. `:k` sets how wide the blend is; try 0.1 and then 0.8.\n\nThis is where distance fields shine: the blend costs one line, and there is no mesh to stitch.",code:`(scene
  (camera :position [0 0.75 3])
  (material :color "pink"
    (smooth-union :k 0.4
      (sphere :radius 0.7 :center [-0.6 0 0])
      (sphere :radius 0.5 :center [0.5 0.3 0])
      (sphere :radius 0.4 :center [0.2 -0.5 0.4])))
  (material :color "dark-blue" (plane :offset 1)))`},{id:`repeat`,chapter:`Repetition`,title:`Repeat`,text:"`repeat` makes copies in a row, starting at the origin and going along `:axis`. The copies are free: the shape is evaluated once, however large `:count` is.",code:`(scene
  (camera :position [0 2 7])
  (translate :offset [-2.4 0 0]
    (repeat :count 5 :axis [1 0 0] :spacing 1.2
      (material :color "lavender" (sphere :radius 0.45))))
  (material :color "dark-blue" (plane :offset 0.45)))`},{id:`grid`,chapter:`Repetition`,title:`Grids`,text:"Put a `repeat` inside another `repeat` to fill a grid. Twenty-five boxes, one box in the code.",code:`(scene
  (camera :position [2.5 2.5 3.5])
  (translate :offset [-2 0 -2]
    (repeat :count 5 :axis [1 0 0] :spacing 1
      (repeat :count 5 :axis [0 0 1] :spacing 1
        (material :color "blue" (box :size [0.3 0.3 0.3])))))
  (material :color "light-gray" (plane :offset 0.3)))`},{id:`radial-mirror`,chapter:`Repetition`,title:`Radial repeat and mirror`,text:"`radial-repeat` places copies around an axis. Put the child off the axis: along +x for a y axis.\n\n`mirror` copies the half of its child on the +axis side onto the other side, so you only model one half of a symmetric object.",code:`(scene
  (camera :position [0 4 4.5])
  (radial-repeat :count 8 :axis [0 1 0]
    (translate :offset [2 0 0]
      (material :color "brown" (box :size [0.3 0.3 0.3]))))
  (mirror :axis [1 0 0]
    (translate :offset [0.6 0 0]
      (material :color "blue" (sphere :radius 0.4))))
  (material :color "dark-green" (plane :offset 0.3)))`},{id:`expressions`,chapter:`Code`,title:`Expressions`,text:"Any number can be an expression in prefix form: `(+ 1 2)`, `(* 2 pi)`, `(sin x)`. `pi` and `tau` (2 pi) are built in.\n\nConstant expressions are folded away before the shader is generated; open the GLSL tab to check.",code:`(scene
  (camera :position [0 1 3])
  (rotate :axis [0 0 1] :angle (/ pi 4)
    (box :size [(* 2 0.5) 0.15 0.15]))
  (rotate :axis [0 0 1] :angle (/ pi -4)
    (box :size [1 0.15 0.15]))
  (sphere :radius (sqrt 0.1) :center [0 0 0.2])
  (material :color "dark-blue" (plane :offset 1)))`},{id:`define-let`,chapter:`Code`,title:`define and let`,text:"`define` names a value at the top of the program, before the scene. `let` names values inside one expression.\n\nA name can hold a number, a vector, a color or a whole shape. Change `r` and everything that depends on it follows.",code:`(define r 0.4)
(define gap (* 3 r))
(define ball (material :color "orange" (sphere :radius r)))

(scene
  (camera :position [0 1.5 5.5])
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
  (camera :position [0 1.25 5.5])
  (translate :offset [-1.5 0 0] (pillar 1 "red"))
  (pillar 2 "yellow")
  (translate :offset [1.5 0 0] (pillar 3 "blue"))
  (material :color "light-gray" (plane :offset 1)))`},{id:`time`,chapter:`Animation`,title:`Time`,text:`\`time\` is the number of seconds since the page started. Use it in any expression and the scene moves.

The pause button under the picture stops the clock; the reset button sets it back to 0.`,code:`(scene
  (camera :position [0 1 3])
  (translate :offset [0 (abs (sin (* 3 time))) 0]
    (material :color "orange" (sphere :radius 0.5)))
  (material :color "dark-blue" (plane :offset 0.5)))`},{id:`spin`,chapter:`Animation`,title:`Spin and pulse`,text:`Any parameter that is not a count or a color can depend on \`time\`. Here the angle turns steadily and the size breathes.

Counts and colors must stay constant, because the shader's structure depends on them.`,code:`(scene
  (camera :position [1.5 1.5 2.5])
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
  (camera :position [1.25 0.75 6])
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
  (camera :position [0 1.5 3.5])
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
  (camera :position [1.5 1 4.25])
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
  (camera :position [(* 6 (cos (* 0.1 time))) 1.8 (* 6 (sin (* 0.1 time)))] :fov 26)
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
                            (translate :offset [0 -0.16 0] (box :size [0.2 0.05 0.2])))))`},{id:`frame-numbers`,chapter:`Precision`,title:`Numbers with a frame`,text:"A plain number like `:radius 1` means nothing until you know how big the scene is and where the camera is. A `frame` gives numbers that reference: `(frame :size 2 ...)` is a cube of half size 2, and every `~` number inside it counts in those halves.\n\n`~signs` is a surreal number, a path down a binary tree: `~+` is 1, `~+-` is 1/2, `~+--` is 1/4, `~+-+` is 3/4, `~` is 0. The first sign says which side, and each later sign halves the step, so the most important decision comes first and every extra sign adds one bit of precision. Delete signs from the end and you get the same scene, coarser.\n\n`camera :fill 0.6` moves the camera until the frame fills 60% of the picture, so even the camera distance is said relative to the frame. Try `:size ~+++` on the frame: everything grows together.",code:`; A snowman written with frame-relative literals instead of plain numbers.
; ~signs is a length in frame halves, read as a surreal number:
;   ~+ = 1, ~+- = 1/2, ~+-- = 1/4, ~- = -1, ~ = 0. Each sign halves the step.
; In a place [x y z], ~ is measured from the frame's center.
; Drop signs from the end and you get the same scene, coarser.
(frame :size ~++                                   ; the frame is a cube of half size 2
  (scene
    (camera :position [2 3 8] :fill 0.6)          ; the frame fills 60% of the picture height
    (material :color "white"
      (union
        (sphere :radius ~+-+- :center [~ ~-+ ~])   ; 1.25 at y = -1
        (sphere :radius ~+--+ :center [~ ~+-- ~])  ; 0.75 at y = 0.5
        (sphere :radius ~+-- :center [~ ~+-+- ~]))); 0.5 at y = 1.25
    (material :color "orange"
      (sphere :radius ~+---- :center [~ ~+-+- ~+--]))  ; the nose
    (material :color "dark-green" (plane :offset ~+))))  ; floor at y = -2`},{id:`octree-places`,chapter:`Precision`,title:`Places in an octree`,text:"`@digits` names a place: each octal digit picks one of the eight half-size cubes of the current cell, and the place is the center of the last one. Bit 0 of a digit is x, bit 1 is y, bit 2 is z, and a set bit means +. So `@7` is the upper right front cell, and `@70` is the lower left back corner of that. One digit refines all three axes at once.\n\nA `frame` can sit on a place: `(frame :at @5 :size ~+- ...)` zooms into the cell `@5`, and literals inside count from there. That is how you add detail: go one level deeper where it matters.\n\nTurn on Anytime under the picture: the program is drawn first with every literal cut to 0 digits, then 1, 2, 3, while the picture gets twice as sharp each step. Each step is a valid program, so you can stop at any moment. Grid numbers each column 0 to 7.",code:`; Four balls on the floor at octree places, and one stacked in a zoomed frame.
(frame :size ~++
  (scene
    (camera :position [4 5 9] :fill 0.75)
    (material :color "red"    (sphere :radius ~+-- :center @0))
    (material :color "yellow" (sphere :radius ~+-- :center @1))
    (material :color "blue"   (sphere :radius ~+-- :center @4))
    (material :color "green"  (sphere :radius ~+-- :center @5))
    ; zoom into the cell of the green ball and set a small ball on top of it
    (frame :at @5 :size ~+-
      (material :color "white" (sphere :radius ~+-- :center [~ ~+-+ ~])))
    (material :color "dark-gray" (plane :offset ~+-+))))`},{id:`relations`,chapter:`Precision`,title:`Say where, not how much`,text:"Some numbers are only there to make a relation true: a cup's y so that it touches the table, a radius so that a ball looks a third of the picture tall. `on` and `fill` let you write the relation and leave the number to the compiler.\n\n`(on table cup)` moves the cup up or down until its lowest point rests on the table's top, and ons nest. `(fill 0.33 ball)` scales the ball about its center until it takes a third of the picture height, measured from the camera, so the camera must come first.\n\nIn the edit benchmark (docs/edit-benchmark.md), \"make it a third of the picture\" took a model one check with `fill` and three to five, or a fail, when it had to work out the radius itself. Try changing `0.33` or moving the table: the cup and the ball follow.",code:`; The cup's y and the ball's radius are left to the compiler.
(scene
  (camera :position [0 1.3 4.25] :fov 50)
  (on (material :color "dark-green" (plane :offset 1))
    (on (material :color "brown"
          (union
            (translate :offset [0 0.92 0] (box :size [1.2 0.08 0.7]))
            (translate :offset [-1.05 0.46 -0.6] (box :size [0.06 0.46 0.06]))
            (translate :offset [1.05 0.46 -0.6] (box :size [0.06 0.46 0.06]))
            (translate :offset [-1.05 0.46 0.6] (box :size [0.06 0.46 0.06]))
            (translate :offset [1.05 0.46 0.6] (box :size [0.06 0.46 0.06]))))
      (material :color "white" (translate :offset [0.3 0 0] (box :size [0.15 0.2 0.15]))))
    (fill 0.33 (material :color "red" (sphere :radius 1 :center [1.2 0 -3])))))`}];function re(e){return y.find(t=>t.id===e)}var ie=`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;function b(e){return e.split(`u_time`).length>2}var ae=class{kind=`webgl2`;animated=!1;program=null;uResolution=null;uTime=null;canvas;gl;vertex;constructor(e,t){this.canvas=e,this.gl=t,this.vertex=this.compile(t.VERTEX_SHADER,ie),t.bindVertexArray(t.createVertexArray())}compile(e,t){let{gl:n}=this,r=n.createShader(e);if(n.shaderSource(r,t),n.compileShader(r),!n.getShaderParameter(r,n.COMPILE_STATUS)){let e=n.getShaderInfoLog(r)??`unknown error`;throw n.deleteShader(r),Error(`GLSL compile error: ${e}`)}return r}show({glsl:e}){let{gl:t}=this,n=this.compile(t.FRAGMENT_SHADER,e),r=t.createProgram();if(t.attachShader(r,this.vertex),t.attachShader(r,n),t.linkProgram(r),t.deleteShader(n),!t.getProgramParameter(r,t.LINK_STATUS)){let e=t.getProgramInfoLog(r)??`unknown error`;throw t.deleteProgram(r),Error(`GLSL link error: ${e}`)}this.program&&t.deleteProgram(this.program),this.program=r,this.uResolution=t.getUniformLocation(r,`u_resolution`),this.uTime=t.getUniformLocation(r,`u_time`),this.animated=b(e)}draw(e){let{gl:t,canvas:n}=this;if(!this.program)return;let r=Math.min(window.devicePixelRatio||1,2),i=Math.max(1,Math.round(n.clientWidth*r));(n.width!==i||n.height!==i)&&(n.width=i,n.height=i),t.viewport(0,0,n.width,n.height),t.useProgram(this.program),t.uniform2f(this.uResolution,n.width,n.height),t.uniform1f(this.uTime,e),t.drawArrays(t.TRIANGLES,0,3)}},oe=class{kind=`cpu`;animated=!1;current=null;size=96;canvas;ctx;constructor(e,t){this.canvas=e,this.ctx=t}show(e){if(!e.ast)throw Error(`Pasted GLSL needs WebGL 2, and this browser only has the CPU renderer. Paste GFL code instead.`);this.current=e,this.animated=b(e.glsl)}showImage({width:e,height:t,data:n}){(this.canvas.width!==e||this.canvas.height!==t)&&(this.canvas.width=e,this.canvas.height=t),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(n),e,t),0,0)}draw(e){if(!this.current?.ast)return;let t=performance.now(),{size:r}=this,i=n(this.current.ast,{width:r,time:e,budget:this.current.budget});this.canvas.width!==r&&(this.canvas.width=r,this.canvas.height=r),this.ctx.putImageData(new ImageData(new Uint8ClampedArray(i.color),r,r),0,0);let a=performance.now()-t;a<40&&r<192?this.size=r+32:a>150&&r>64&&(this.size=r-32)}};function se(e,t=!1){if(!t){let t=e.getContext(`webgl2`,{antialias:!1,preserveDrawingBuffer:!0});if(t)return new ae(e,t)}let n=e.getContext(`2d`);if(!n)throw Error(`This browser can draw neither WebGL 2 nor a 2D canvas.`);return new oe(e,n)}var ce=`#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;`;function x(e){return/\bvoid\s+main(Image)?\s*\(/.test(e)||/^\s*#version\b/m.test(e)}function le(e){let t=e.replace(/^\s*#version[^\n]*\n?/m,``);return/\bvoid\s+mainImage\s*\(/.test(t)&&!/\bvoid\s+main\s*\(/.test(t)?`${ce}
#define iResolution vec3(u_resolution, 1.0)
#define iTime u_time
#define iTimeDelta 0.016
#define iFrame int(u_time * 60.0)
#define iMouse vec4(0.0)

${t}

void main() { mainImage(fragColor, gl_FragCoord.xy); }`:`${[`#version 300 es`,/\bprecision\s+\w+\s+float\b/.test(t)?``:`precision highp float;`,/\buniform\s+vec2\s+u_resolution\b/.test(t)?``:`uniform vec2 u_resolution;`,/\buniform\s+float\s+u_time\b/.test(t)?``:`uniform float u_time;`,/\bout\s+vec4\s+\w+/.test(t)?``:`out vec4 fragColor;`].filter(Boolean).join(`
`)}\n${t}`}function ue(e){return e.replace(/^#version[^\n]*\n/m,``).replace(/^precision[^\n]*\n/m,``).replace(/^uniform vec2 u_resolution;\n/m,``).replace(/^uniform float u_time;\n/m,``).replace(/^out vec4 fragColor;\n/m,``).replace(/void main\(\)\s*\{/,`void mainImage(out vec4 fragColor, in vec2 fragCoord) {`).replace(/gl_FragCoord/g,`fragCoord`).replace(/u_resolution\.xy/g,`iResolution.xy`).replace(/u_resolution\.y/g,`iResolution.y`).replace(/\bu_resolution\b/g,`iResolution.xy`).replace(/\bu_time\b/g,`iTime`).replace(/^\n+/,`// Made with the GFL playground: https://suitzero.github.io/gfl/playground.html
`)}function de(e,t,n=8){let r=Math.max(0,Math.ceil(Math.log2(t/Math.min(n,t)))),i=Math.max(e,r),a=[];for(let r=0;r<=i;r++)a.push({depth:Math.min(r,e),size:Math.min(n*2**r,t)});return a}function fe(e,t,r={}){let i=l(e,{depth:t.depth}),a=n(i,{width:t.size,...r});return{width:a.width,height:a.height,data:a.color}}d([1,2,1]);function pe(e){let t=0;for(let n of ee(e))n.type===`SYMBOL`&&(n.value.startsWith(`@`)&&(t=Math.max(t,n.value.length-1)),n.value.startsWith(`~`)&&(t=Math.max(t,s(n.value.slice(1)).length)));return t}var S=e=>e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]);function me(e){return e.split(/\n\s*\n/).map(e=>`<p>${S(e.trim()).replace(/`([^`]+)`/g,`<code>$1</code>`)}</p>`).join(``)}function C(e,t){let n=t.type===`vec3`?`[x y z]`:t.integer?`integer`:t.type,r=t.default===void 0?``:Array.isArray(t.default)?`[${t.default.join(` `)}]`:String(t.default);return`<li><code>:${S(e)}</code> <span class="dim">${S(n)}${r?` = ${S(r)}`:``}</span> ${S(t.doc)}</li>`}function he(){let e={},n={primitive:`Primitives`,transform:`Transforms`,csg:`Combining`,modifier:`Modifiers`,scene:`Scene`,"scene-item":`Scene items`};for(let[t,n]of Object.entries(o)){if(n.inert)continue;let[r,i]=n.children,a=i===0?``:i===1?` child`:r===0?` item…`:` child…`,o=Object.entries(n.params).filter(([,e])=>!e.inert);(e[n.category]??=[]).push(`
      <div class="ref-node">
        <div><code>(${S(t)}${a})</code> <span class="dim">${S(n.doc)}</span></div>
        ${o.length?`<ul>${o.map(([e,t])=>C(e,t)).join(``)}</ul>`:``}
      </div>`)}let r=Object.entries(t).map(([e,t])=>`<li><code>${S(e)}</code> <span class="dim">${S(t.doc)}</span></li>`).join(``),i=g.map(({name:e,rgb:t})=>`<span class="swatch" title="${e}"><i style="background: rgb(${t.join(`,`)})"></i>${e}</span>`).join(``);return`
    ${Object.entries(e).map(([e,t])=>`<h3>${n[e]??e}</h3>${t.join(``)}`).join(``)}
    <h3>Level of detail</h3>
    <p class="dim">Any shape also takes these two, always together:</p>
    <ul>${Object.entries(a).map(([e,t])=>C(e,t)).join(``)}</ul>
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
    <p class="dim">Constants: ${Object.keys(te).map(e=>`<code>${e}</code>`).join(` `)}</p>
    <h3>Palette</h3>
    <div class="palette">${i}</div>`}var ge=[...new Set(y.map(e=>e.chapter))],_e=0,ve=ge.map(e=>`
  <div class="chapter">${S(e)}</div>
  ${y.filter(t=>t.chapter===e).map(e=>`
    <a class="lesson-link" href="#${e.id}" data-id="${e.id}"><span class="num">${++_e}</span>${S(e.title)}</a>`).join(``)}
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
`;var w=e=>document.getElementById(e),T=w(`code`),E=w(`gutter`),D=w(`status`),O=w(`glsl-code`),ye=w(`tab-glsl`),k=w(`budget`),A=w(`play`),j=new Map,M=y[0],N=-1,P,F=null,I=!0,L=performance.now(),R=0,z=()=>I?(performance.now()-L)/1e3:R;function B(){let e=Number(k.value);return e>=100?1/0:e}function V(e){let t=w(`view`),n=document.createElement(`canvas`);if(n.id=`view`,e&&n.classList.add(`cpu`),t.replaceWith(n),P=se(n,e),w(`renderer`).textContent=P.kind===`webgl2`?`WebGL 2 · compiled GLSL`:`CPU · reference interpreter`,F)try{P.show(F)}catch(e){U(e.message,`error`)}}function H(){let e=T.value.split(`
`).length,t=``;for(let n=1;n<=e;n++)t+=`${n===N?`●`:``}${n}\n`;E.textContent=t,E.scrollTop=T.scrollTop}function U(e,t){D.textContent=e,D.className=`status ${t}`}var W=!1;function G(){P.kind===`cpu`&&!W&&(W=!0,setTimeout(()=>{W=!1,P.draw(z())},0))}function K(e,t){try{P.show(e)}catch(n){if(console.error(n),!t||P.kind===`cpu`)return U(n.message,`error`),!1;V(!0),P.show(e)}return F=e,!0}function q(){N=-1;try{if(x(T.value)){let e=le(T.value);K({ast:null,glsl:e,budget:B()},!1)&&(O.textContent=e,U(`OK · raw GLSL${P.animated?` · animated`:``}`,`ok`))}else{let e=l(T.value),t=B(),n=ne(e,t);K({ast:e,glsl:n,budget:t},!0)&&(O.textContent=n,U(P.animated?`OK · animated`:`OK`,`ok`),Q()?Se(T.value):G())}}catch(t){t instanceof e&&t.line>0&&(N=t.line),U(t.message,`error`)}H()}async function J(e,t){try{await navigator.clipboard.writeText(e),w(`copy-note`).textContent=`${t} copied`}catch{let e=document.createRange();e.selectNodeContents(O),getSelection()?.removeAllRanges(),getSelection()?.addRange(e),w(`copy-note`).textContent=`Selected; press Ctrl+C or ⌘C`}setTimeout(()=>{w(`copy-note`).textContent=``},2500)}w(`copy-glsl`).addEventListener(`click`,()=>{J(O.textContent??``,`GLSL`)}),w(`copy-shadertoy`).addEventListener(`click`,()=>{J(x(T.value)&&/\bmainImage\s*\(/.test(T.value)?T.value:ue(O.textContent??``),`Shadertoy version`)});function Y(e){T.value&&M&&j.set(M.id,T.value);let t=p(e);M=t===null?re(e)??y[0]:{id:e,chapter:``,title:`A program from a link`,text:`This program came from a link, for example the photo search on the research demo page. Edit it like any lesson.`,code:t},w(`lesson-title`).textContent=M.title,w(`lesson-text`).innerHTML=me(M.text),T.value=j.get(M.id)??M.code,T.scrollTop=0,document.querySelectorAll(`.lesson-link`).forEach(e=>{e.classList.toggle(`active`,e.dataset.id===M.id)});let n=y.indexOf(M);w(`prev`).disabled=n===0,w(`next`).disabled=n===y.length-1,document.title=`${M.title} · GFL Playground`,q()}var X=0;T.addEventListener(`input`,()=>{H(),clearTimeout(X),X=window.setTimeout(q,200)}),T.addEventListener(`scroll`,()=>{E.scrollTop=T.scrollTop}),T.addEventListener(`keydown`,e=>{e.key===`Tab`&&!e.shiftKey&&(e.preventDefault(),T.setRangeText(`  `,T.selectionStart,T.selectionEnd,`end`),T.dispatchEvent(new Event(`input`)))}),w(`reset-code`).addEventListener(`click`,()=>{j.delete(M.id),T.value=M.code,q()}),w(`prev`).addEventListener(`click`,()=>{location.hash=y[Math.max(0,y.indexOf(M)-1)].id}),w(`next`).addEventListener(`click`,()=>{location.hash=y[Math.min(y.length-1,y.indexOf(M)+1)].id}),window.addEventListener(`hashchange`,()=>Y(location.hash.slice(1))),A.addEventListener(`click`,()=>{I?(R=z(),I=!1):(L=performance.now()-R*1e3,I=!0),A.textContent=I?`Pause`:`Play`,G()}),w(`rewind`).addEventListener(`click`,()=>{L=performance.now(),R=0,G()}),k.addEventListener(`input`,()=>{w(`budget-value`).textContent=Number.isFinite(B())?String(B()):`∞`,q()}),w(`force-cpu`).addEventListener(`change`,e=>{let t=e.target.checked;!t&&Q()&&(Z.checked=!1,w(`anytime-status`).textContent=``),V(t),G()}),document.querySelectorAll(`.tab`).forEach(e=>{e.addEventListener(`click`,()=>{document.querySelectorAll(`.tab`).forEach(t=>t.classList.toggle(`active`,t===e)),w(`tab-reference`).hidden=e.dataset.tab!==`reference`,ye.hidden=e.dataset.tab!==`glsl`})});var Z=w(`anytime`),be=w(`grid`),xe=0,Q=()=>Z.checked;function Se(e){let t=++xe,n=de(pe(e),128),r=z(),i=B(),a=0,o=()=>{if(t!==xe||!Q()||!P.showImage)return;let s=n[a];try{P.showImage(fe(e,s,{time:r,budget:i}))}catch(e){U(e.message,`error`);return}let c=s.depth===0?`literals at the frame center`:`literals ${s.depth} level${s.depth>1?`s`:``} deep`;w(`anytime-status`).textContent=`step ${a+1}/${n.length} · ${c} · ${s.size}×${s.size}`,++a<n.length&&setTimeout(o,120)};o()}function Ce(){let e=w(`canvas-box`),t=document.getElementById(`grid-overlay`);if(!be.checked){t?.remove();return}t||(t=document.createElement(`canvas`),t.id=`grid-overlay`,e.appendChild(t)),t.width=512,t.height=512;let n=t.getContext(`2d`);n.clearRect(0,0,512,512),n.strokeStyle=`rgba(255, 255, 255, 0.45)`,n.fillStyle=`rgba(255, 255, 255, 0.85)`,n.font=`13px ui-monospace, monospace`;for(let e=0;e<=8;e++)n.beginPath(),n.moveTo(e*64,0),n.lineTo(e*64,512),n.moveTo(0,e*64),n.lineTo(512,e*64),n.stroke();for(let e=0;e<8;e++)n.fillText(String(e),e*64+4,14),e>0&&n.fillText(String(e),4,e*64+14)}Z.addEventListener(`change`,()=>{w(`anytime-status`).textContent=``,Q()?(w(`force-cpu`).checked=!0,V(!0),w(`view`).classList.add(`anytime`)):w(`view`).classList.remove(`anytime`),q(),Ce()}),be.addEventListener(`change`,Ce),V(!1),Y(location.hash.slice(1));var we=0;function $(){w(`time`).textContent=`t = ${z().toFixed(1)} s`,F&&(P.kind===`webgl2`?P.draw(z()):I&&P.animated&&!Q()&&performance.now()-we>120&&(we=performance.now(),P.draw(z()))),requestAnimationFrame($)}requestAnimationFrame($);