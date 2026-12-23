# Task

target.png is a picture of how the scene should look. Change the scene so that its picture matches target.png. Only objects moved or changed size; colors and the camera are the same.

# How to work

- Edit only scene.gfl in this folder. Keep its spelling style (the way it writes numbers).
- To test, run: node /home/claude/gfl/dist-cli/gfl.js eval check /tmp/gfl-eval/run1/match-table.relational.render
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

Relations (the compiler solves them):
- (on support item ...) puts each item on top of the support: it moves each item straight up or down so that its lowest point touches the support's highest point (a table top, a crate top, a floor plane). The item's own y does not matter; x and z stay as written. It returns the support and the items together, so (on floor table) is the floor with the table standing on it, and ons can nest: (on floor (on table cup)).
- (fill fraction item) scales the item about its center so that its height takes that fraction of the picture height, seen from the camera. The camera must come before it in the scene. Example: (fill 0.5 (material :color "red" (sphere :radius 1 :center [0 0 0]))).
