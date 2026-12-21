import type { Frame } from './cpuRender';
import { nearestPaletteIndex } from './palette';

/** An image in the 16-color palette. Row 0 is the top. */
export interface PaletteImage {
  width: number;
  height: number;
  /** Palette index per pixel. The background is 0. */
  pixels: Uint8Array;
}

/** Replaces every shaded pixel by the closest palette color. */
export function toPalette({ width, height, color, material }: Frame): PaletteImage {
  const pixels = Uint8Array.from(material, (m, i) =>
    (m < 0 ? 0 : nearestPaletteIndex(color[i * 4], color[i * 4 + 1], color[i * 4 + 2])));
  return { width, height, pixels };
}

/** One hex digit per pixel, one line per row. */
export function paletteText({ width, height, pixels }: PaletteImage): string {
  let text = '';
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) text += pixels[y * width + x].toString(16).toUpperCase();
    text += '\n';
  }
  return text;
}
