/** Level 6: translate the 3D world's boxes into map boxes so that composition survives. */
import { move, paintBox, identity, type BoxDef } from './diagram';
import { scene, sameScene, TOP } from './scene';

export const VIEW3D = '(camera :position [2.5 2.2 6] :fov 26)';
/** The 3D view stands the world on a floor so up and toward-you moves show. */
export const withFloor = (s: string) => `(union ${s} (material :color "dark-blue" (plane :offset 0.36)))`;
export const WORLD = '(union (sphere :radius 0.35) (material :color "lavender" (translate :offset [-0.9 0 -0.5] (box :size [0.25 0.25 0.25]))))';

export const A_BOXES: BoxDef[] = [
  move('right', '오른쪽으로', 0.7, 0, 0),
  move('up', '위로 (하늘로)', 0, 0.7, 0),
  move('front', '앞으로 (나한테)', 0, 0, 0.7),
  paintBox('red', '빨갛게', 'red'),
];

export const B_BOXES: BoxDef[] = [
  { ...identity, label: '그대로' },
  move('mright', '지도 →', 0.7, 0, 0),
  move('mleft', '지도 ←', -0.7, 0, 0),
  move('mdown', '지도 ↓', 0, 0, 0.7),
  move('mup', '지도 ↑', 0, 0, -0.7),
  paintBox('mred', '지도 빨갛게', 'red'),
];

export const CORRECT: Record<string, string> = { right: 'mright', up: 'id', front: 'mdown', red: 'mred' };

/** Does mapping box `a` to `b` commute with taking the map view, on shape `s`? */
export function commutes(a: BoxDef, b: BoxDef, s = WORLD): boolean {
  return sameScene(scene(a.wrap(s), TOP), scene(b.wrap(s), TOP));
}

export const COMPOSITE = ['right', 'up', 'front', 'red'];
