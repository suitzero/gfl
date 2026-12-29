/** Level 8: feasibility relations (Bool-valued profunctors) and their composition. */

export const WAVES = ['무릎 파도', '어깨 파도', '머리 위 파도'];
export const BOARDS = [
  { name: '숏보드', len: 3 },
  { name: '펀보드', len: 5 },
  { name: '롱보드', len: 7 },
];
export const BUDGETS = ['30만 원', '60만 원', '100만 원'];

/** Which board you can ride on which wave (this spot's surfers say). */
export const PHI: boolean[][] = [
  [false, true, true],
  [true, true, false],
  [true, false, false],
];
/** Which board each budget buys: short 100, fun 60, a used long 30. More money still buys it. */
export const PSI: boolean[][] = [
  [false, false, true],
  [false, true, true],
  [true, true, true],
];

/** (Φ;Ψ)(w, m) = there is a board b with Φ(w, b) and Ψ(b, m): a matrix product with "or" and "and". */
export function compose(a: boolean[][], b: boolean[][]): boolean[][] {
  return a.map((row) => b[0].map((_, j) => row.some((v, k) => v && b[k][j])));
}

/** Boards that make (w, m) possible. */
export function witnesses(w: number, m: number): number[] {
  return BOARDS.map((_, k) => k).filter((k) => PHI[w][k] && PSI[k][m]);
}

/** A surfboard as GFL: spheres in a row melted together. */
export function boardShape(len: number, color = 'orange'): string {
  const sp = 0.22;
  return `(material :color "${color}" (translate :offset [${(-(len - 1) * sp / 2).toFixed(3)} 0 0] (smooth-union :k 0.15 (repeat :count ${len} :axis [1 0 0] :spacing ${sp} (sphere :radius 0.15)))))`;
}
export const BOARD_CAMERA = '(camera :position [0 0.5 30] :fov 1.1)';
