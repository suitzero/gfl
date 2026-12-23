# Task

target.png is a picture of how the scene should look. Change the scene so that its picture matches target.png. Only objects moved or changed size; colors and the camera are the same.

# How to work

- Edit only scene.gfl in this folder. Keep its spelling style (the way it writes numbers).
- To test, run: node /home/claude/gfl/dist-cli/gfl.js eval check /tmp/gfl-eval/run1/match-table.frame-decimal.render
  It prints PASS or FAIL, or the parse error if scene.gfl does not parse. It says nothing else about why.
- You have at most 5 checks. Stop as soon as one says PASS, or when no checks are left.
- Do not run any other command, write scripts, or render anything yourself, and do not open files outside this folder.
- render.png is the camera picture of scene.gfl with an 8 x 8 grid (columns and rows numbered 0 to 7). It is there now and is redrawn every time you run the check.
- target.png is the picture to match, with the same 8 x 8 grid.

# The language

GFL describes a 3D scene with shapes.
- (scene ...) holds one (camera :position [x y z] :fov degrees) and the shapes. The camera always looks at the origin [0 0 0].
- y is up. Distances are in world units.
- (sphere :radius r :center [x y z])
- (box :size [hx hy hz]) is a box centered at the origin; :size is HALF the width, height and depth.
- (translate :offset [x y z] child) moves a child. (union a b ...) joins shapes.
- (plane :offset o) is a floor at height y = -o.
- (material :color "name" child) colors a child. Each object here has its own color.

Frame decimals:
- (frame :size h body) sets a scale h for the body.
- Inside it, a literal ~d (a tilde and a number with a decimal point, like ~0.5 or ~-0.25) means d * h in world units.
- In a place [~x ~y ~z], each ~ literal is measured from the frame's center, which is [0 0 0] here.
- A plain number without ~ (like the camera's) is in world units as usual.
