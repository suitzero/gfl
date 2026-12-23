import { describe, it, expect } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { compileToGLSL } from '../gfl/compiler';
import { renderFrame } from '../gfl/cpuRender';
import { LESSONS, findLesson } from './lessons';
import { usesTime } from './preview';

describe('playground lessons', () => {
  it('have unique ids', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    expect(findLesson('time')?.title).toBe('Time');
  });

  for (const lesson of LESSONS) {
    it(`${lesson.id} parses, compiles and draws something`, () => {
      const ast = parseGFL(lesson.code);
      const glsl = compileToGLSL(ast);
      expect(glsl).toContain('void main()');
      const frame = renderFrame(ast, { width: 24, time: 0.5 });
      const hits = frame.material.filter((m) => m >= 0).length;
      expect(hits).toBeGreaterThan(24 * 24 * 0.05);
    });
  }

  it('animation lessons depend on time and the others do not', () => {
    const animated = LESSONS.filter((l) => usesTime(compileToGLSL(parseGFL(l.code)))).map((l) => l.id);
    expect(animated).toEqual(['time', 'spin', 'windmill', 'robot', 'primitives-gallery']);
  });

  it('the budget lesson draws a different shape at each budget level', () => {
    const ast = parseGFL(findLesson('budget')!.code);
    const shaders = [Infinity, 50, 10].map((b) => compileToGLSL(ast, b));
    expect(new Set(shaders).size).toBe(3);
  });
});
