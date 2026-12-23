/**
 * The playground's step-by-step examples. Each one teaches one idea and runs
 * as is; `lessons.test.ts` parses, compiles and renders all of them.
 */
export interface Lesson {
  id: string;
  chapter: string;
  title: string;
  /** Short explanation shown above the editor. Plain text; blank lines start a new paragraph, `code` is marked with backticks. */
  text: string;
  code: string;
}

export const LESSONS: Lesson[] = [
  {
    id: 'hello-sphere',
    chapter: 'Basics',
    title: 'Hello, sphere',
    text: `A GFL program describes a shape as a signed distance field. The smallest program is one node in parentheses.

Parameters start with a colon, like \`:radius\`. Change the number and the picture updates as you type. Lines that start with \`;\` are comments.`,
    code: `; One node. Try :radius 0.5 or 1.5.
(sphere :radius 1)`,
  },
  {
    id: 'primitives',
    chapter: 'Basics',
    title: 'Primitives and the scene',
    text: `There are three primitives: \`sphere\`, \`box\` and \`plane\`. A \`scene\` holds a camera and any number of shapes, which are drawn together.

\`box :size\` is half the width, height and depth. A plane is an endless floor; a floor at height y needs \`:offset\` -y.`,
    code: `(scene
  (camera :position [0 2 6])
  (sphere :radius 0.6 :center [-1.6 0 0])
  (box :size [0.6 0.6 0.6])        ; centered at the origin
  (sphere :radius 0.4 :center [1.6 -0.2 0])
  (plane :offset 0.6))             ; floor at y = -0.6`,
  },
  {
    id: 'camera',
    chapter: 'Basics',
    title: 'Camera',
    text: `The camera always looks at the origin. Move it with \`:position\` and zoom with \`:fov\`, the field of view in degrees.

A scene takes at most one camera. Without one, the camera sits at [0 0 2.5] with a 45 degree view.`,
    code: `(scene
  ; Try [8 1 0], [0 8 0.1] or :fov 30.
  (camera :position [3 2.5 3] :fov 60)
  (box :size [1 0.4 0.4])
  (plane :offset 0.4))`,
  },
  {
    id: 'colors',
    chapter: 'Basics',
    title: 'Colors',
    text: `Wrap a shape in \`material\` to color it. A color is a palette name in quotes or [r g b] between 0 and 1; RGB snaps to the nearest of the 16 palette colors.

When materials are nested, the innermost one wins. The full palette is under Reference.`,
    code: `(scene
  (camera :position [0 1.25 6])
  (material :color "red" (sphere :radius 0.6 :center [-1.5 0 0]))
  (material :color "yellow" (sphere :radius 0.6))
  (material :color [0.2 0.6 1] (sphere :radius 0.6 :center [1.5 0 0]))
  (material :color "dark-green" (plane :offset 0.6)))`,
  },
  {
    id: 'transforms',
    chapter: 'Transforms',
    title: 'Translate, rotate, scale',
    text: `Transforms change the one shape inside them. \`translate\` moves it, \`rotate\` turns it about an axis through the origin (angles in radians), and \`scale\` resizes it.

Each transform takes exactly one child. To move several shapes at once, wrap them in \`union\`.`,
    code: `(scene
  (camera :position [0 2 7])
  (translate :offset [-2 0 0]
    (box :size [0.5 0.5 0.5]))
  (rotate :axis [0 1 0] :angle 0.8
    (box :size [0.5 0.5 0.5]))
  (translate :offset [2 0.25 0]
    (scale :factor 1.5 (box :size [0.5 0.5 0.5])))
  (material :color "dark-blue" (plane :offset 0.5)))`,
  },
  {
    id: 'nesting',
    chapter: 'Transforms',
    title: 'Order matters',
    text: `Transforms apply from the inside out. Move a box and then turn it, and it swings around the origin. Turn it and then move it, and it spins in place.

Change both angles to the same value and compare the two boxes.`,
    code: `(scene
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
  (material :color "dark-blue" (plane :offset 0.4)))`,
  },
  {
    id: 'csg',
    chapter: 'Combining',
    title: 'Union, intersect, subtract',
    text: `Combine shapes like sets. \`union\` keeps both, \`intersect\` keeps only the overlap, and \`subtract\` cuts every later child out of the first one.

These three cover most modeling: a die is a box minus spheres, a lens is two spheres intersected.`,
    code: `(scene
  (camera :position [0 2 7])
  (translate :offset [-1.9 0 0]
    (union (box :size [0.6 0.6 0.6]) (sphere :radius 0.8)))
  (intersect (box :size [0.6 0.6 0.6]) (sphere :radius 0.8))
  (translate :offset [1.9 0 0]
    (subtract (box :size [0.6 0.6 0.6]) (sphere :radius 0.8)))
  (material :color "dark-blue" (plane :offset 0.8)))`,
  },
  {
    id: 'smooth-union',
    chapter: 'Combining',
    title: 'Smooth union',
    text: `\`smooth-union\` melts its children together. \`:k\` sets how wide the blend is; try 0.1 and then 0.8.

This is where distance fields shine: the blend costs one line, and there is no mesh to stitch.`,
    code: `(scene
  (camera :position [0 0.75 3])
  (material :color "pink"
    (smooth-union :k 0.4
      (sphere :radius 0.7 :center [-0.6 0 0])
      (sphere :radius 0.5 :center [0.5 0.3 0])
      (sphere :radius 0.4 :center [0.2 -0.5 0.4])))
  (material :color "dark-blue" (plane :offset 1)))`,
  },
  {
    id: 'repeat',
    chapter: 'Repetition',
    title: 'Repeat',
    text: `\`repeat\` makes copies in a row, starting at the origin and going along \`:axis\`. The copies are free: the shape is evaluated once, however large \`:count\` is.`,
    code: `(scene
  (camera :position [0 2 7])
  (translate :offset [-2.4 0 0]
    (repeat :count 5 :axis [1 0 0] :spacing 1.2
      (material :color "lavender" (sphere :radius 0.45))))
  (material :color "dark-blue" (plane :offset 0.45)))`,
  },
  {
    id: 'grid',
    chapter: 'Repetition',
    title: 'Grids',
    text: `Put a \`repeat\` inside another \`repeat\` to fill a grid. Twenty-five boxes, one box in the code.`,
    code: `(scene
  (camera :position [2.5 2.5 3.5])
  (translate :offset [-2 0 -2]
    (repeat :count 5 :axis [1 0 0] :spacing 1
      (repeat :count 5 :axis [0 0 1] :spacing 1
        (material :color "blue" (box :size [0.3 0.3 0.3])))))
  (material :color "light-gray" (plane :offset 0.3)))`,
  },
  {
    id: 'radial-mirror',
    chapter: 'Repetition',
    title: 'Radial repeat and mirror',
    text: `\`radial-repeat\` places copies around an axis. Put the child off the axis: along +x for a y axis.

\`mirror\` copies the half of its child on the +axis side onto the other side, so you only model one half of a symmetric object.`,
    code: `(scene
  (camera :position [0 4 4.5])
  (radial-repeat :count 8 :axis [0 1 0]
    (translate :offset [2 0 0]
      (material :color "brown" (box :size [0.3 0.3 0.3]))))
  (mirror :axis [1 0 0]
    (translate :offset [0.6 0 0]
      (material :color "blue" (sphere :radius 0.4))))
  (material :color "dark-green" (plane :offset 0.3)))`,
  },
  {
    id: 'expressions',
    chapter: 'Code',
    title: 'Expressions',
    text: `Any number can be an expression in prefix form: \`(+ 1 2)\`, \`(* 2 pi)\`, \`(sin x)\`. \`pi\` and \`tau\` (2 pi) are built in.

Constant expressions are folded away before the shader is generated; open the GLSL tab to check.`,
    code: `(scene
  (camera :position [0 1 3])
  (rotate :axis [0 0 1] :angle (/ pi 4)
    (box :size [(* 2 0.5) 0.15 0.15]))
  (rotate :axis [0 0 1] :angle (/ pi -4)
    (box :size [1 0.15 0.15]))
  (sphere :radius (sqrt 0.1) :center [0 0 0.2])
  (material :color "dark-blue" (plane :offset 1)))`,
  },
  {
    id: 'define-let',
    chapter: 'Code',
    title: 'define and let',
    text: `\`define\` names a value at the top of the program, before the scene. \`let\` names values inside one expression.

A name can hold a number, a vector, a color or a whole shape. Change \`r\` and everything that depends on it follows.`,
    code: `(define r 0.4)
(define gap (* 3 r))
(define ball (material :color "orange" (sphere :radius r)))

(scene
  (camera :position [0 1.5 5.5])
  (let ((step (+ r gap)))
    (union
      (translate :offset [(- step) 0 0] ball)
      ball
      (translate :offset [step 0 0] ball)))
  (material :color "dark-blue" (plane :offset r)))`,
  },
  {
    id: 'functions',
    chapter: 'Code',
    title: 'Functions',
    text: `\`(define (name arg ...) body)\` makes a function. Call it like a node: \`(pillar 2 "yellow")\`.

Functions are expanded when the program is read, so the shader has no calls in it. Recursion is not allowed.`,
    code: `; A pillar standing on the floor at y = -1.
(define (pillar height color)
  (material :color color
    (translate :offset [0 (+ -1 (/ height 2)) 0]
      (box :size [0.3 (/ height 2) 0.3]))))

(scene
  (camera :position [0 1.25 5.5])
  (translate :offset [-1.5 0 0] (pillar 1 "red"))
  (pillar 2 "yellow")
  (translate :offset [1.5 0 0] (pillar 3 "blue"))
  (material :color "light-gray" (plane :offset 1)))`,
  },
  {
    id: 'time',
    chapter: 'Animation',
    title: 'Time',
    text: `\`time\` is the number of seconds since the page started. Use it in any expression and the scene moves.

The pause button under the picture stops the clock; the reset button sets it back to 0.`,
    code: `(scene
  (camera :position [0 1 3])
  (translate :offset [0 (abs (sin (* 3 time))) 0]
    (material :color "orange" (sphere :radius 0.5)))
  (material :color "dark-blue" (plane :offset 0.5)))`,
  },
  {
    id: 'spin',
    chapter: 'Animation',
    title: 'Spin and pulse',
    text: `Any parameter that is not a count or a color can depend on \`time\`. Here the angle turns steadily and the size breathes.

Counts and colors must stay constant, because the shader's structure depends on them.`,
    code: `(scene
  (camera :position [1.5 1.5 2.5])
  (rotate :axis [0 1 0] :angle time
    (scale :factor (+ 1 (* 0.15 (sin (* 2 time))))
      (material :color "blue"
        (subtract (box :size [0.8 0.8 0.8]) (sphere :radius 1)))))
  (material :color "light-gray" (plane :offset 1.2)))`,
  },
  {
    id: 'windmill',
    chapter: 'Animation',
    title: 'Windmill',
    text: `Functions and time together: one \`blade\` function, called three times with different angles and colors, all turning with \`time\`.`,
    code: `(define turn (* 0.5 time))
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
  (material :color "dark-green" (plane :offset 2.2)))`,
  },
  {
    id: 'budget',
    chapter: 'Budget',
    title: 'Level of detail',
    text: `GFL is budget-aware. Any shape can carry \`:cost\` and \`:fallback\`: when the render budget is below the cost, the cheaper fallback is drawn instead.

Drag the Budget slider under the picture down past 70 and then past 30.`,
    code: `(define flower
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
  (material :color "dark-blue" (plane :offset 1)))`,
  },
  {
    id: 'robot',
    chapter: 'Putting it together',
    title: 'Little robot',
    text: `Everything at once: functions for the eyes, \`mirror\` for the legs, nested transforms for an arm that waves from the shoulder, and \`time\` for the motion.

Try giving the robot a hat, or make the other arm wave.`,
    code: `(define wave (* 0.6 (sin (* 3 time))))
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
  (material :color "dark-green" (plane :offset 1.2)))`,
  },
  {
    id: 'primitives-gallery',
    chapter: 'Putting it together',
    title: 'Primitives gallery',
    text: `A tribute to Inigo Quilez's Shadertoy "Raymarching - Primitives": rows of shapes on a checkered floor, with the camera circling slowly. Only the layout is borrowed; the program is written from scratch.

GFL has three primitives, so the other shapes come from combining them: \`intersect\` a box and a ball for a rounded box, \`subtract\` for hollow and cut shapes, \`smooth-union\` for a capsule. The checkered floor is two \`repeat\`s of a thin tile, and the sky is the inside of a hollow ball.`,
    code: `; After "Raymarching - Primitives" by Inigo Quilez (iq),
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
                            (translate :offset [0 -0.16 0] (box :size [0.2 0.05 0.2])))))`,
  },
  {
    id: 'frame-numbers',
    chapter: 'Precision',
    title: 'Numbers with a frame',
    text: `A plain number like \`:radius 1\` means nothing until you know how big the scene is and where the camera is. A \`frame\` gives numbers that reference: \`(frame :size 2 ...)\` is a cube of half size 2, and every \`~\` number inside it counts in those halves.

\`~signs\` is a surreal number, a path down a binary tree: \`~+\` is 1, \`~+-\` is 1/2, \`~+--\` is 1/4, \`~+-+\` is 3/4, \`~\` is 0. The first sign says which side, and each later sign halves the step, so the most important decision comes first and every extra sign adds one bit of precision. Delete signs from the end and you get the same scene, coarser.

\`camera :fill 0.6\` moves the camera until the frame fills 60% of the picture, so even the camera distance is said relative to the frame. Try \`:size ~+++\` on the frame: everything grows together.`,
    code: `; A snowman written with frame-relative literals instead of plain numbers.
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
    (material :color "dark-green" (plane :offset ~+))))  ; floor at y = -2`,
  },
  {
    id: 'octree-places',
    chapter: 'Precision',
    title: 'Places in an octree',
    text: `\`@digits\` names a place: each octal digit picks one of the eight half-size cubes of the current cell, and the place is the center of the last one. Bit 0 of a digit is x, bit 1 is y, bit 2 is z, and a set bit means +. So \`@7\` is the upper right front cell, and \`@70\` is the lower left back corner of that. One digit refines all three axes at once.

A \`frame\` can sit on a place: \`(frame :at @5 :size ~+- ...)\` zooms into the cell \`@5\`, and literals inside count from there. That is how you add detail: go one level deeper where it matters.

Turn on Anytime under the picture: the program is drawn first with every literal cut to 0 digits, then 1, 2, 3, while the picture gets twice as sharp each step. Each step is a valid program, so you can stop at any moment. Grid numbers each column 0 to 7.`,
    code: `; Four balls on the floor at octree places, and one stacked in a zoomed frame.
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
    (material :color "dark-gray" (plane :offset ~+-+))))`,
  },
  {
    id: 'relations',
    chapter: 'Precision',
    title: 'Say where, not how much',
    text: `Some numbers are only there to make a relation true: a cup's y so that it touches the table, a radius so that a ball looks a third of the picture tall. \`on\` and \`fill\` let you write the relation and leave the number to the compiler.

\`(on table cup)\` moves the cup up or down until its lowest point rests on the table's top, and ons nest. \`(fill 0.33 ball)\` scales the ball about its center until it takes a third of the picture height, measured from the camera, so the camera must come first.

In the edit benchmark (docs/edit-benchmark.md), "make it a third of the picture" took a model one check with \`fill\` and three to five, or a fail, when it had to work out the radius itself. Try changing \`0.33\` or moving the table: the cup and the ball follow.`,
    code: `; The cup's y and the ball's radius are left to the compiler.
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
    (fill 0.33 (material :color "red" (sphere :radius 1 :center [1.2 0 -3])))))`,
  },
];

export function findLesson(id: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}
