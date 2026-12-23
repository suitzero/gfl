# Task

target.png is a picture of how the scene should look. Change the scene so that its picture matches target.png. Only objects moved or changed size; colors and the camera are the same.

# How to work

- Edit only scene.gfl in this folder. Keep its spelling style (the way it writes numbers).
- To test, run: node /home/claude/gfl/dist-cli/gfl.js eval check /tmp/gfl-eval/run1/match-table.tree.render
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

Tree literals (frame-relative numbers):
- (frame :size h body) sets a cube of half size h around the origin; ~ and @ literals inside are measured in it.
- ~signs is a length in units of h, written as a path down a binary tree of numbers:
  ~ is 0, ~+ is 1, ~++ is 2, ~- is -1. After the first change of sign, each sign adds or takes away half of the previous step:
  ~+- is 1/2, ~+-+ is 3/4, ~+-- is 1/4, ~+--- is 1/8, ~-+ is -1/2, ~--+ is -3/2.
- A digit 0-7 in a ~ literal stands for three signs (bit 4 first, 1 = +, 0 = -): ~+-5 is ~+-+-+, ~+-0 is ~+----.
- @digits is a point: each octal digit picks one of the 8 sub-cubes of the current cube, then the next digit goes inside it.
  Digit bits: 1 = +x side, 2 = +y side, 4 = +z side (so 7 = +x +y +z, 0 = -x -y -z, 3 = +x +y -z). The point is the center of the last cube.
- A place can also be written per axis as [~x ~y ~z], each measured from the frame's center; [~ ~ ~] is the center.
- Dropping signs or digits from the end gives a coarser value; adding them refines it.
