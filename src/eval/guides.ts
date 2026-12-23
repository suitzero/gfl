/**
 * What an agent is told about GFL. Each spelling adds its own paragraph, and
 * that paragraph is part of the spelling's cost: the report counts its tokens.
 */
import type { Representation } from './scenes';

export const BASE_GUIDE = `GFL describes a 3D scene with shapes.
- (scene ...) holds one (camera :position [x y z] :fov degrees) and the shapes. The camera always looks at the origin [0 0 0].
- y is up. Distances are in world units.
- (sphere :radius r :center [x y z])
- (box :size [hx hy hz]) is a box centered at the origin; :size is HALF the width, height and depth.
- (translate :offset [x y z] child) moves a child. (union a b ...) joins shapes.
- (plane :offset o) is a floor at height y = -o.
- (material :color "name" child) colors a child. Each object here has its own color.`;

/** Added for tasks whose scenes have turned boxes or ask for a turn. */
export const ROTATE_GUIDE = `- (rotate :axis [x y z] :angle a child) turns a child by a radians about an axis through the origin, counter-clockwise seen from the tip of the axis looking back at the origin. To turn an object about its own center, put the rotate inside its translate.`;

export const REP_GUIDES: Record<Representation, string> = {
  decimal: '',
  'frame-decimal': `Frame decimals:
- (frame :size h body) sets a scale h for the body.
- Inside it, a literal ~d (a tilde and a number with a decimal point, like ~0.5 or ~-0.25) means d * h in world units.
- In a place [~x ~y ~z], each ~ literal is measured from the frame's center, which is [0 0 0] here.
- A plain number without ~ (like the camera's) is in world units as usual.`,
  tree: `Tree literals (frame-relative numbers):
- (frame :size h body) sets a cube of half size h around the origin; ~ and @ literals inside are measured in it.
- ~signs is a length in units of h, written as a path down a binary tree of numbers:
  ~ is 0, ~+ is 1, ~++ is 2, ~- is -1. After the first change of sign, each sign adds or takes away half of the previous step:
  ~+- is 1/2, ~+-+ is 3/4, ~+-- is 1/4, ~+--- is 1/8, ~-+ is -1/2, ~--+ is -3/2.
- A digit 0-7 in a ~ literal stands for three signs (bit 4 first, 1 = +, 0 = -): ~+-5 is ~+-+-+, ~+-0 is ~+----.
- @digits is a point: each octal digit picks one of the 8 sub-cubes of the current cube, then the next digit goes inside it.
  Digit bits: 1 = +x side, 2 = +y side, 4 = +z side (so 7 = +x +y +z, 0 = -x -y -z, 3 = +x +y -z). The point is the center of the last cube.
- A place can also be written per axis as [~x ~y ~z], each measured from the frame's center; [~ ~ ~] is the center.
- Dropping signs or digits from the end gives a coarser value; adding them refines it.`,
  relational: `Relations (the compiler solves them):
- (on support item ...) puts each item on top of the support: it moves each item straight up or down so that its lowest point touches the support's highest point (a table top, a crate top, a floor plane). The item's own y does not matter; x and z stay as written. It returns the support and the items together, so (on floor table) is the floor with the table standing on it, and ons can nest: (on floor (on table cup)).
- (fill fraction item) scales the item about its center so that its height takes that fraction of the picture height, seen from the camera. The camera must come before it in the scene. Example: (fill 0.5 (material :color "red" (sphere :radius 1 :center [0 0 0]))).`,
};

export type FeedbackMode = 'code' | 'render' | 'views' | 'sheet' | 'reasons';
export const FEEDBACK_MODES: FeedbackMode[] = ['code', 'render', 'views', 'sheet', 'reasons'];

export function feedbackText(mode: FeedbackMode, frameHalf: number): string {
  const render = 'render.png is the camera picture of scene.gfl with an 8 x 8 grid (columns and rows numbered 0 to 7).';
  const views = `views.png shows four pictures, each with an 8 x 8 grid (cells numbered 0 to 7): the top view (looking down; right is +x, `
    + `down the picture is +z), the front view (looking along -z; right is +x, up is +y), the side view (looking along +x; `
    + `right is +z, up is +y), all three straight-on without perspective and covering the cube from -${frameHalf} to ${frameHalf} on each axis, `
    + 'and the camera picture.';
  switch (mode) {
    case 'code':
      return 'You get no pictures of your scene: only the check result.';
    case 'render':
      return `${render} It is there now and is redrawn every time you run the check.`;
    case 'reasons':
      return `${render} It is there now and is redrawn every time you run the check. When the check says FAIL, it also `
        + 'lists what is still wrong, one line per unmet requirement, with what it measured.';
    case 'views':
      return `${views} It is there now and is redrawn every time you run the check.`;
    case 'sheet':
      return `${views} It is there now and is redrawn every time you run the check. You can also run the sheet command `
        + 'with a number n: it writes sheet.png with eight pictures labelled 0 to 7, the scene with the n-th ~ or @ literal '
        + '(counting from 0 in reading order) extended by that digit. Sheets do not use up checks.';
  }
}
