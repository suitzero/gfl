/** Level 7: cover a bar with whole blocks, and fit whole blocks inside it. */

export interface Round { length: number; block: number }
export const ROUNDS: Round[] = [
  { length: 2.35, block: 1 },
  { length: 3.1, block: 0.7 },
  { length: 2, block: 0.5 },
];

const EPS = 1e-9;
/** Fewest blocks that cover the bar: the least n with length <= n * block. */
export const cover = (r: Round) => Math.ceil(r.length / r.block - EPS);
/** Most blocks that fit inside: the greatest n with n * block <= length. */
export const fit = (r: Round) => Math.floor(r.length / r.block + EPS);

const X0 = -2.3;
const row = (n: number, block: number, y: number, color: string) =>
  n <= 0 ? '' : `(material :color "${color}" (translate :offset [${(X0 + block / 2).toFixed(3)} ${y} 0] (repeat :count ${n} :axis [1 0 0] :spacing ${block} (box :size [${(block * 0.45).toFixed(3)} 0.13 0.13]))))`;

/** The bar on top, the covering row in the middle, the fitting row below. */
export function galoisShape(r: Round, up: number, down: number): string {
  const bar = `(material :color "orange" (translate :offset [${(X0 + r.length / 2).toFixed(3)} 0.55 0] (box :size [${(r.length / 2).toFixed(3)} 0.16 0.16])))`;
  const ticks = `(material :color "dark-gray" (translate :offset [${X0} 0 -0.3] (box :size [0.02 0.9 0.02])))`;
  return `(union ${bar} ${ticks} ${row(up, r.block, 0, 'blue')} ${row(down, r.block, -0.55, 'green')})`;
}
