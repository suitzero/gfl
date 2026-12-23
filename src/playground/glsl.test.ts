import { describe, it, expect } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { compileToGLSL } from '../gfl/compiler';
import { looksLikeGLSL, toPreviewShader, toShadertoy } from './glsl';
import { LESSONS } from './lessons';

const generated = compileToGLSL(parseGFL('(scene (camera :position [0 2 6]) (sphere :radius (+ 1 (* 0.1 (sin time)))))'));

describe('pasted GLSL', () => {
  it('is told apart from GFL', () => {
    expect(looksLikeGLSL(generated)).toBe(true);
    expect(looksLikeGLSL('void mainImage(out vec4 c, in vec2 f) { c = vec4(1.0); }')).toBe(true);
    for (const lesson of LESSONS) expect(looksLikeGLSL(lesson.code)).toBe(false);
  });

  it('runs the generated shader unchanged', () => {
    expect(toPreviewShader(generated)).toBe(generated);
  });

  it('adds the header to a bare shader', () => {
    const out = toPreviewShader('void main() { fragColor = vec4(gl_FragCoord.xy / u_resolution, 0.0, 1.0); }');
    expect(out.startsWith('#version 300 es\n')).toBe(true);
    expect(out).toContain('uniform vec2 u_resolution;');
    expect(out).toContain('out vec4 fragColor;');
  });

  it('wraps a Shadertoy mainImage', () => {
    const out = toPreviewShader('void mainImage(out vec4 fragColor, in vec2 fragCoord) { fragColor = vec4(fragCoord / iResolution.xy, 0.5 + 0.5 * sin(iTime), 1.0); }');
    expect(out.startsWith('#version 300 es\n')).toBe(true);
    expect(out).toContain('#define iTime u_time');
    expect(out).toContain('void main() { mainImage(fragColor, gl_FragCoord.xy); }');
  });
});

describe('Shadertoy export', () => {
  it('uses mainImage and Shadertoy uniforms only', () => {
    const out = toShadertoy(generated);
    expect(out).toContain('void mainImage(out vec4 fragColor, in vec2 fragCoord) {');
    expect(out).not.toMatch(/#version|u_resolution|u_time|gl_FragCoord|uniform |out vec4 fragColor;/);
    expect(out).toContain('iResolution.xy');
    expect(out).toContain('iTime');
  });

  it('round-trips through the preview wrapper', () => {
    const wrapped = toPreviewShader(toShadertoy(generated));
    expect(wrapped).toContain('void main() { mainImage(fragColor, gl_FragCoord.xy); }');
  });
});
