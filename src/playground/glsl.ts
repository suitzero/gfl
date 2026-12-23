/**
 * Helpers for GLSL that the visitor pastes into the editor, and for exporting
 * the generated shader to Shadertoy.
 */

/** Uniforms and output that the playground's WebGL preview provides. */
const HEADER = `#version 300 es
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
out vec4 fragColor;`;

/** True when the editor holds a GLSL fragment shader rather than a GFL program. */
export function looksLikeGLSL(source: string): boolean {
  return /\bvoid\s+main(Image)?\s*\(/.test(source) || /^\s*#version\b/m.test(source);
}

/**
 * Turns pasted GLSL into a WebGL 2 fragment shader the preview can run. Accepts:
 * - a full shader as `compileToGLSL` writes it (`#version 300 es`, `u_resolution`, `u_time`, `fragColor`);
 * - the same without the header lines;
 * - a Shadertoy shader with `mainImage(out vec4 fragColor, in vec2 fragCoord)`, `iResolution`, `iTime`.
 */
export function toPreviewShader(source: string): string {
  const body = source.replace(/^\s*#version[^\n]*\n?/m, '');
  if (/\bvoid\s+mainImage\s*\(/.test(body) && !/\bvoid\s+main\s*\(/.test(body)) {
    return `${HEADER}
#define iResolution vec3(u_resolution, 1.0)
#define iTime u_time
#define iTimeDelta 0.016
#define iFrame int(u_time * 60.0)
#define iMouse vec4(0.0)

${body}

void main() { mainImage(fragColor, gl_FragCoord.xy); }`;
  }
  const lines = [
    '#version 300 es',
    /\bprecision\s+\w+\s+float\b/.test(body) ? '' : 'precision highp float;',
    /\buniform\s+vec2\s+u_resolution\b/.test(body) ? '' : 'uniform vec2 u_resolution;',
    /\buniform\s+float\s+u_time\b/.test(body) ? '' : 'uniform float u_time;',
    /\bout\s+vec4\s+\w+/.test(body) ? '' : 'out vec4 fragColor;',
  ].filter(Boolean);
  return `${lines.join('\n')}\n${body}`;
}

/** Rewrites a shader from `compileToGLSL` so it can be pasted into a new Shadertoy shader. */
export function toShadertoy(glsl: string): string {
  return glsl
    .replace(/^#version[^\n]*\n/m, '')
    .replace(/^precision[^\n]*\n/m, '')
    .replace(/^uniform vec2 u_resolution;\n/m, '')
    .replace(/^uniform float u_time;\n/m, '')
    .replace(/^out vec4 fragColor;\n/m, '')
    .replace(/void main\(\)\s*\{/, 'void mainImage(out vec4 fragColor, in vec2 fragCoord) {')
    .replace(/gl_FragCoord/g, 'fragCoord')
    .replace(/u_resolution\.xy/g, 'iResolution.xy')
    .replace(/u_resolution\.y/g, 'iResolution.y')
    .replace(/\bu_resolution\b/g, 'iResolution.xy')
    .replace(/\bu_time\b/g, 'iTime')
    .replace(/^\n+/, '// Made with the GFL playground: https://suitzero.github.io/gfl/playground.html\n');
}
