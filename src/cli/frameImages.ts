/** Converts rendered frames to PNG files. */
import { MAX_DISTANCE, type Frame } from '../gfl/cpuRender';
import { PALETTE } from '../gfl/palette';
import { encodePng } from './png';

export function colorPng({ width, height, color }: Frame): Buffer {
  return encodePng({ width, height, bitDepth: 8, colorType: 6, data: color });
}

/** 16-bit gray, linear: distance = value / 65535 * 100. The background is 65535. */
export function depthPng({ width, height, depth }: Frame): Buffer {
  const data = Uint16Array.from(depth, (d) => Math.round(Math.min(d / MAX_DISTANCE, 1) * 65535));
  return encodePng({ width, height, bitDepth: 16, colorType: 0, data });
}

/** RGB = normal * 0.5 + 0.5 in camera space. The background is black. */
export function normalPng({ width, height, normal, material }: Frame): Buffer {
  const data = Uint8Array.from(normal, (n, i) => (material[Math.floor(i / 3)] < 0 ? 0 : Math.round((n * 0.5 + 0.5) * 255)));
  return encodePng({ width, height, bitDepth: 8, colorType: 2, data });
}

/** Indexed: 0 is the (transparent) background, i + 1 is palette color i. */
export function materialPng({ width, height, material }: Frame): Buffer {
  return encodePng({
    width, height, bitDepth: 8, colorType: 3,
    data: Uint8Array.from(material, (m) => m + 1),
    palette: [[0, 0, 0], ...PALETTE.map((c) => c.rgb)],
    transparentIndex0: true,
  });
}
