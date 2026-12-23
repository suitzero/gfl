/** Browser helpers that turn a picture into the search's target: a centered square, downscaled. */

/** Draws the centered square of a picture into a new canvas of `size` pixels. */
export function squareCanvas(source: CanvasImageSource, width: number, height: number, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const side = Math.min(width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size);
  return canvas;
}

/** Halves a canvas until it reaches `size`, which keeps detail better than one big step. */
export function downscale(canvas: HTMLCanvasElement, size: number): HTMLCanvasElement {
  let current = canvas;
  while (current.width > size) {
    const next = document.createElement('canvas');
    next.width = next.height = Math.max(size, Math.floor(current.width / 2));
    const ctx = next.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(current, 0, 0, next.width, next.height);
    current = next;
  }
  return current;
}

/** RGB values (0..255), 3 per pixel, from a square canvas. Transparent pixels count as black. */
export function canvasRGB(canvas: HTMLCanvasElement): Float32Array {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const out = new Float32Array(canvas.width * canvas.height * 3);
  for (let i = 0; i < canvas.width * canvas.height; i++) {
    const a = data[i * 4 + 3] / 255;
    out[i * 3] = data[i * 4] * a;
    out[i * 3 + 1] = data[i * 4 + 1] * a;
    out[i * 3 + 2] = data[i * 4 + 2] * a;
  }
  return out;
}

/** Loads an image file the visitor picked. */
export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file couldn't be read as an image"));
    };
    img.src = url;
  });
}
