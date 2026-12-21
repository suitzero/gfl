/** Test helper: draws generated shaders in headless Chrome. */
import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';

export class ShaderRunner {
  private browser: Browser;
  private page: Page;
  private constructor(browser: Browser, page: Page) {
    this.browser = browser;
    this.page = page;
  }

  static async launch(): Promise<ShaderRunner> {
    const path = process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium';
    const browser = await chromium.launch({
      ...(existsSync(path) ? { executablePath: path } : { channel: 'chrome' }),
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
    });
    return new ShaderRunner(browser, await browser.newPage());
  }

  close(): Promise<void> {
    return this.browser.close();
  }

  /** Returns RGBA pixels, top row first. Throws the driver's message if the shader does not compile. */
  async draw(fragment: string, size: number, time = 0): Promise<Uint8Array> {
    const pixels = await this.page.evaluate(({ fragment, size, time }) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const gl = canvas.getContext('webgl2');
      if (!gl) throw new Error('This browser has no WebGL 2');
      const program = gl.createProgram();
      const vertex = '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }';
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'compile failed');
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link failed');
      gl.useProgram(program);
      gl.viewport(0, 0, size, size);
      gl.uniform2f(gl.getUniformLocation(program, 'u_resolution'), size, size);
      gl.uniform1f(gl.getUniformLocation(program, 'u_time'), time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const data = new Uint8Array(size * size * 4);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data);
      const error = gl.getError();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (error) throw new Error(`WebGL error ${error}`);
      return Array.from(data);
    }, { fragment, size, time });
    const out = new Uint8Array(pixels.length);
    const row = size * 4;
    for (let y = 0; y < size; y++) out.set(pixels.slice((size - 1 - y) * row, (size - y) * row), y * row);
    return out;
  }
}

/** Allowed difference between the shader and the interpreter. */
export const TOLERANCE = {
  /** A pixel is off when a channel differs by more than this many levels out of 255. */
  level: 8,
  /** Share of pixels that may be off: silhouettes, where float32 and float64 rays part ways. */
  offPixels: 0.01,
  /** Mean absolute difference over all channels, in levels. */
  mean: 0.5,
};

export function compareImages(a: ArrayLike<number>, b: ArrayLike<number>): { offPixels: number; mean: number } {
  if (a.length !== b.length) throw new Error('Images differ in size');
  let off = 0;
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    let worst = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c]);
      sum += d;
      worst = Math.max(worst, d);
    }
    if (worst > TOLERANCE.level) off++;
  }
  return { offPixels: off / (a.length / 4), mean: sum / ((a.length / 4) * 3) };
}
