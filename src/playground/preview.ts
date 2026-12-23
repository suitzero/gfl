/**
 * Draws a parsed GFL program into a canvas: the generated GLSL through WebGL 2
 * when the browser has it, the reference CPU interpreter otherwise.
 */
import type { ASTNode } from '../gfl/types';
import { renderFrame } from '../gfl/cpuRender';

// One triangle that covers the viewport, built from gl_VertexID so no vertex buffer is needed.
// Same vertex shader as the headless-Chrome test in src/gfl/browserGL.ts.
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

/** True when the shader reads `u_time` somewhere other than its declaration. */
export function usesTime(glsl: string): boolean {
  return glsl.split('u_time').length > 2;
}

export interface Program {
  /** Null for GLSL pasted into the editor, which only the WebGL preview can draw. */
  ast: ASTNode | null;
  glsl: string;
  budget: number;
}

export interface Preview {
  readonly kind: 'webgl2' | 'cpu';
  /** Shows a new program. Throws the driver's message if WebGL cannot compile it. */
  show(program: Program): void;
  /** Draws the current program at `time` seconds. */
  draw(time: number): void;
  /** Whether the current program changes over time. */
  readonly animated: boolean;
  /** Shows a finished RGBA picture as is (CPU preview only), for anytime refinement. */
  showImage?(image: { width: number; height: number; data: Uint8ClampedArray }): void;
}

class GLPreview implements Preview {
  readonly kind = 'webgl2';
  animated = false;
  private program: WebGLProgram | null = null;
  private uResolution: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly vertex: WebGLShader;

  constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    this.vertex = this.compile(gl.VERTEX_SHADER, VERTEX);
    gl.bindVertexArray(gl.createVertexArray());
  }

  private compile(type: number, source: string): WebGLShader {
    const { gl } = this;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) ?? 'unknown error';
      gl.deleteShader(shader);
      throw new Error(`GLSL compile error: ${log}`);
    }
    return shader;
  }

  show({ glsl }: Program): void {
    const { gl } = this;
    const fragment = this.compile(gl.FRAGMENT_SHADER, glsl);
    const program = gl.createProgram()!;
    gl.attachShader(program, this.vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) ?? 'unknown error';
      gl.deleteProgram(program);
      throw new Error(`GLSL link error: ${log}`);
    }
    if (this.program) gl.deleteProgram(this.program);
    this.program = program;
    this.uResolution = gl.getUniformLocation(program, 'u_resolution');
    this.uTime = gl.getUniformLocation(program, 'u_time');
    this.animated = usesTime(glsl);
  }

  draw(time: number): void {
    const { gl, canvas } = this;
    if (!this.program) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.max(1, Math.round(canvas.clientWidth * dpr));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(this.program);
    gl.uniform2f(this.uResolution, canvas.width, canvas.height);
    gl.uniform1f(this.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Slow but works everywhere. Picks its resolution from how long the last frame took. */
class CPUPreview implements Preview {
  readonly kind = 'cpu';
  animated = false;
  private current: Program | null = null;
  private size = 96;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
    this.canvas = canvas;
    this.ctx = ctx;
  }

  show(program: Program): void {
    if (!program.ast) throw new Error('Pasted GLSL needs WebGL 2, and this browser only has the CPU renderer. Paste GFL code instead.');
    this.current = program;
    this.animated = usesTime(program.glsl);
  }

  showImage({ width, height, data }: { width: number; height: number; data: Uint8ClampedArray }): void {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  }

  draw(time: number): void {
    if (!this.current?.ast) return;
    const start = performance.now();
    const { size } = this;
    const frame = renderFrame(this.current.ast, { width: size, time, budget: this.current.budget });
    if (this.canvas.width !== size) {
      this.canvas.width = size;
      this.canvas.height = size;
    }
    this.ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.color), size, size), 0, 0);
    const elapsed = performance.now() - start;
    if (elapsed < 40 && size < 192) this.size = size + 32;
    else if (elapsed > 150 && size > 64) this.size = size - 32;
  }
}

/** WebGL 2 if the browser has it, or the CPU renderer when `forceCPU` is set or WebGL 2 is missing. */
export function createPreview(canvas: HTMLCanvasElement, forceCPU = false): Preview {
  if (!forceCPU) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (gl) return new GLPreview(canvas, gl);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser can draw neither WebGL 2 nor a 2D canvas.');
  return new CPUPreview(canvas, ctx);
}
