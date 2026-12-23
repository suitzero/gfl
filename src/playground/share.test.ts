import { describe, it, expect } from 'vitest';
import { decodeShared, encodeShared } from './share';

describe('playground share links', () => {
  it('round-trips a program, including non-ASCII comments', () => {
    const code = '; 사진에서 찾은 프로그램\n(scene (material :color "red" (sphere :radius 0.5)))';
    const hash = encodeShared(code);
    expect(hash).toMatch(/^code=[A-Za-z0-9_-]+$/);
    expect(decodeShared(hash)).toBe(code);
  });

  it('ignores lesson ids and broken hashes', () => {
    expect(decodeShared('hello-sphere')).toBeNull();
    expect(decodeShared('code=%%%')).toBeNull();
  });
});
