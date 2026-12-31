/** Test helper: draws generated shaders in headless Chrome. */
import { existsSync } from 'node:fs';
// Playwright is loaded only when a browser is launched: as a static import it cost every command, and every VM
// worker thread, about 300 ms to start (2026-12-31).
import type { Browser, Page } from 'playwright-core';

export class ShaderRunner {
  private browser: Browser;
  private page: Page;
  private constructor(browser: Browser, page: Page) {
    this.browser = browser;
    this.page = page;
  }

  static async launch(): Promise<ShaderRunner> {
    const path = process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium';
    const { chromium } = await import('playwright-core');
    const browser = await chromium.launch({
      ...(existsSync(path) ? { executablePath: path } : { channel: 'chrome' }),
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
    });
    const page = await browser.newPage();
    // One place compiles and links a full-screen fragment shader, for every kind of draw (day 40).
    await page.evaluate(() => {
      (window as unknown as { gflLink: unknown }).gflLink = (gl: WebGL2RenderingContext, fragment: string, label: string): WebGLProgram => {
        const program = gl.createProgram()!;
        const vertex = '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }';
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
          const shader = gl.createShader(type)!;
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${label}${gl.getShaderInfoLog(shader) ?? 'compile failed'}`);
          gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${label}${gl.getProgramInfoLog(program) ?? 'link failed'}`);
        return program;
      };
    });
    return new ShaderRunner(browser, page);
  }

  close(): Promise<void> {
    return this.browser.close();
  }

  /** Runs a compiled tensor program; see runTensorGL. */
  tensors(prog: import('../tensor/glsl').GLProgram, inputs: Record<string, Float32Array>): Promise<Record<string, Float32Array>> {
    return tensorsOn(this.page, prog, inputs);
  }

  /** Returns RGBA pixels, top row first. Throws the driver's message if the shader does not compile. */
  async draw(fragment: string, size: number, time = 0): Promise<Uint8Array> {
    const pixels = await this.page.evaluate(({ fragment, size, time }) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const gl = canvas.getContext('webgl2');
      if (!gl) throw new Error('This browser has no WebGL 2');
      const program = (window as unknown as { gflLink: (gl: WebGL2RenderingContext, f: string, label: string) => WebGLProgram }).gflLink(gl, fragment, '');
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

/**
 * Day 39: runs a compiled tensor program (src/tensor/glsl.ts) in the same browser: inputs go up as
 * R32F textures, each pass renders into an RGBA32F texture the later passes read, and the outputs
 * come back as float32 arrays.
 */
export async function runTensorGL(runner: ShaderRunner, prog: import('../tensor/glsl').GLProgram, inputs: Record<string, Float32Array>): Promise<Record<string, Float32Array>> {
  return runner.tensors(prog, inputs);
}

async function tensorsOn(page: Page, prog: import('../tensor/glsl').GLProgram, inputs: Record<string, Float32Array>): Promise<Record<string, Float32Array>> {
  const got = await page.evaluate(({ prog, inputs }) => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('This browser has no WebGL 2');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This browser cannot render to float textures');
    const tex = new Map<string, WebGLTexture>();
    const make = (w: number, h: number, data: Float32Array | null, internal: number, format: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.FLOAT, data);
      return t;
    };
    for (const i of prog.inputs) {
      const padded = new Float32Array(i.width * i.height);
      padded.set(inputs[i.name]);
      tex.set(i.name, make(i.width, i.height, padded, gl.R32F, gl.RED));
    }
    const out: Record<string, number[]> = {};
    for (const p of prog.passes) {
      const program = (window as unknown as { gflLink: (gl: WebGL2RenderingContext, f: string, label: string) => WebGLProgram }).gflLink(gl, p.fragment, `${p.name}: `);
      gl.useProgram(program);
      p.reads.forEach((name, k) => {
        gl.activeTexture(gl.TEXTURE0 + k);
        gl.bindTexture(gl.TEXTURE_2D, tex.get(name)!);
        gl.uniform1i(gl.getUniformLocation(program, `u${k}`), k);
      });
      // make the target on a unit no sampler uses: a texture bound to a sampler while it is rendered
      // into is a feedback loop, which WebGL refuses (INVALID_OPERATION)
      gl.activeTexture(gl.TEXTURE0 + p.reads.length);
      const target = make(p.width, p.height, null, gl.RGBA32F, gl.RGBA);
      gl.bindTexture(gl.TEXTURE_2D, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`${p.name}: framebuffer incomplete`);
      gl.viewport(0, 0, p.width, p.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (prog.outputs.includes(p.name)) {
        const px = new Float32Array(p.width * p.height * 4);
        gl.readPixels(0, 0, p.width, p.height, gl.RGBA, gl.FLOAT, px);
        const vals: number[] = [];
        for (let k = 0; k < p.size; k++) vals.push(px[k * 4]);
        out[p.name] = vals;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      tex.set(p.name, target);
      const error = gl.getError();
      if (error) throw new Error(`${p.name}: WebGL error ${error}`);
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return out;
  }, { prog, inputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, Array.from(v)])) as unknown as Record<string, Float32Array> });
  return Object.fromEntries(Object.entries(got).map(([k, v]) => [k, Float32Array.from(v as unknown as number[])]));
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
