# Task

Stack three objects: put the brown box on top of the light gray box, and the dark green ball on top of the brown box, each resting on the one below (touching, not floating or sunk into it) near the middle of its top. Change the size of the orange ball so that it fills about a fifth of the picture height, keeping its center where it is. Turn the blue box about its own center so that one of its long sides faces the camera squarely: its long side should run straight across the picture. Leave it where it stands. Keep the sizes of objects and the way they face unless asked, and leave everything else as it is.

# How to work

- Edit only scene.gfl in this folder. Keep its spelling style (the way it writes numbers).
- To test, run: node /home/claude/gfl/runs/cli/gfl.js eval check /home/claude/gfl/runs/agents-hard/gen-63-24.decimal.reasons
  It prints PASS, FAIL with a list of what is still wrong, or the parse error if scene.gfl does not parse.
- You have at most 5 checks. Stop as soon as one says PASS, or when no checks are left.
- Do not run any other command, write scripts, or render anything yourself, and do not open files outside this folder.
- render.png is the camera picture of scene.gfl with an 8 x 8 grid (columns and rows numbered 0 to 7). It is there now and is redrawn every time you run the check. When the check says FAIL, it also lists what is still wrong, one line per unmet requirement, with what it measured.

# The language

GFL describes a 3D scene with shapes.
- (scene ...) holds one (camera :position [x y z] :fov degrees) and the shapes. The camera always looks at the origin [0 0 0].
- y is up. Distances are in world units.
- (sphere :radius r :center [x y z])
- (box :size [hx hy hz]) is a box centered at the origin; :size is HALF the width, height and depth.
- (translate :offset [x y z] child) moves a child. (union a b ...) joins shapes.
- (plane :offset o) is a floor at height y = -o.
- (material :color "name" child) colors a child. Each object here has its own color.
- (rotate :axis [x y z] :angle a child) turns a child by a radians about an axis through the origin, counter-clockwise seen from the tip of the axis looking back at the origin. To turn an object about its own center, put the rotate inside its translate.
