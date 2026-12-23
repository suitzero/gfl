import { describe, it, expect } from 'vitest';
import { parseGFL, deserializeGFL, serializeGFL, ParseError } from './parser';
import { compileToGLSL } from './compiler';
import { NODE_SPECS, grammarSummary, clampParam, type ParamSpec } from './schema';
import { formatGFL, makeNode } from './format';
import type { ASTNode } from './types';

function errorOf(code: string): ParseError {
  try {
    parseGFL(code);
  } catch (e) {
    expect(e).toBeInstanceOf(ParseError);
    return e as ParseError;
  }
  throw new Error(`Expected a ParseError for: ${code}`);
}

describe('strict validation: roadmap 1-1 exit criteria', () => {
  it('rejects the unknown parameter :r and suggests the real ones', () => {
    const e = errorOf('(union\n  (sphere :r 0.5))');
    expect([e.line, e.column]).toEqual([2, 11]);
    expect(e.message).toContain(':r');
    expect(e.message).toContain(':radius');
  });

  it('rejects the misspelled node sphree and suggests sphere', () => {
    const e = errorOf('(union (sphree :radius 1))');
    expect([e.line, e.column]).toEqual([1, 9]);
    expect(e.message).toContain("'sphere'");
  });

  it('rejects unimplemented nodes', () => {
    expect(errorOf('(noise)').message).toContain('noise');
    expect(errorOf('(reflection)').message).toContain('reflection');
  });
});

describe('strict validation: everything else that used to pass silently', () => {
  // [description, code, line, column of the offending token]
  const cases: [string, string, number, number][] = [
    ['string for a number', '(sphere :radius "big")', 1, 17],
    ['vector for a number', '(sphere :radius [1 2 3])', 1, 17],
    ['number for a vector', '(box :size 1)', 1, 12],
    ['two-element vector', '(box :size [1 2])', 1, 12],
    ['symbol inside a vector', '(box :size [1 x 2])', 1, 15],
    ['parenthesised vector', '(box :size (1 2 3))', 1, 12],
    ['node for a number', '(sphere :radius (box))', 1, 17],
    ['number for a node', '(sphere :cost 1 :fallback 3)', 1, 27],
    ['positional argument', '(sphere 5)', 1, 9],
    ['duplicate parameter', '(sphere :radius 1 :radius 2)', 1, 19],
    ['bracketed node', '[sphere :radius 1]', 1, 1],
    ['mismatched brackets', '(sphere :radius 1]', 1, 18],
    ['Infinity is not a number literal', '(sphere :radius Infinity)', 1, 17],
    ['negative radius', '(sphere :radius -1)', 1, 17],
    ['zero scale factor', '(scale :factor 0 (sphere))', 1, 16],
    ['fractional count', '(repeat :count 2.5 (sphere))', 1, 16],
    ['zero axis', '(rotate :axis [0 0 0] (sphere))', 1, 15],
    ['unknown color name', '(material :color "rde" (sphere))', 1, 18],
    ['color channel out of range', '(material :color [255 0 0] (sphere))', 1, 18],
    ['primitive with a child', '(sphere (box))', 1, 10],
    ['transform without a child', '(translate :offset [1 0 0])', 1, 2],
    ['transform with two children', '(translate (sphere) (box))', 1, 22],
    ['empty union', '(union)', 1, 2],
    ['camera outside a scene', '(union (camera) (sphere))', 1, 9],
    ['nested scene', '(union (scene (sphere)))', 1, 9],
    ['two cameras', '(scene (camera) (camera) (sphere))', 1, 18],
    ['fallback without cost', '(refine :fallback (box) (sphere))', 1, 2],
    ['camera as a fallback', '(refine :cost 1 :fallback (camera) (sphere))', 1, 28],
    ['trailing input', '(sphere) (box)', 1, 10],
    ['missing close paren', '(union (sphere)', 1, 1],
    ['empty input', '', 1, 1],
    ['empty list', '(union ())', 1, 8],
  ];
  it.each(cases)('%s', (_name, code, line, column) => {
    const e = errorOf(code);
    expect([e.line, e.column]).toEqual([line, column]);
  });

  it('reports runaway nesting as a ParseError, not a stack overflow', () => {
    expect(errorOf('('.repeat(100_000)).message).toContain('nested');
  });

  it('accepts the radialRepeat alias under its canonical name', () => {
    expect(parseGFL('(radialRepeat :count 3 (sphere))').type).toBe('radial-repeat');
  });
});

describe('ASTs that do not come from source text', () => {
  const bad: ASTNode = { type: 'sphere', params: { r: 1 }, children: [], cost: 1 };

  it('are checked by the compiler, with the path of the bad node', () => {
    const tree: ASTNode = { type: 'union', params: {}, children: [bad], cost: 2 };
    expect(() => compileToGLSL(tree)).toThrow(/root\.0.*:r/);
    expect(() => compileToGLSL({ ...bad, type: 'noise', params: {} })).toThrow(/noise/);
  });

  it('are checked when deserialized', () => {
    expect(() => deserializeGFL(JSON.stringify(bad))).toThrow(/:r/);
    expect(() => deserializeGFL('[]')).toThrow();
    const ok = parseGFL('(sphere :radius 2)');
    expect(deserializeGFL(serializeGFL(ok))).toEqual(ok);
  });

  it('cannot be built wrong with makeNode', () => {
    expect(() => makeNode('sphere', { r: 1 })).toThrow(/:r/);
  });
});

describe('schema', () => {
  it('has defaults that satisfy its own constraints', () => {
    for (const [type, spec] of Object.entries(NODE_SPECS)) {
      const params: Record<string, unknown> = {};
      for (const [name, p] of Object.entries(spec.params) as [string, ParamSpec][]) {
        if (p.default !== undefined) params[name] = p.default;
      }
      const kids = Array.from({ length: spec.children[0] }, () => makeNode('sphere'));
      expect(() => makeNode(type, params, kids)).not.toThrow();
    }
  });

  it('generates a grammar summary that names every node and parameter that renders', () => {
    const text = grammarSummary();
    for (const [type, spec] of Object.entries(NODE_SPECS)) {
      if (spec.inert) continue;
      expect(text).toContain(`(${type}`);
      for (const [name, p] of Object.entries(spec.params)) {
        if (!p.inert) expect(text).toContain(`:${name}`);
      }
    }
    expect(text).not.toContain('noise');
    expect(text).not.toContain('light ');
  });

  it('prints source that parses back to the same AST', () => {
    const ast = parseGFL(`(scene (camera :position [0 2 5])
      (refine :cost 5 :fallback (box :size [1 0.1 1e-7])
        (material :color "red" (translate :offset [-1 0 0] (sphere)))))`);
    expect(parseGFL(formatGFL(ast))).toEqual(ast);
  });

  it('clamps mutated values back into range', () => {
    expect(clampParam('repeat', 'count', 2.7)).toBe(3);
    expect(clampParam('repeat', 'count', 0.2)).toBe(1);
    expect(clampParam('scale', 'factor', -0.1)).toBeGreaterThan(0);
    expect(clampParam('sphere', 'radius', -0.1)).toBeGreaterThan(0);
    expect(clampParam('sphere', 'nope', -0.1)).toBe(-0.1);
  });
});
