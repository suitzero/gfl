import { describe, it, expect } from 'vitest';
import { parseGFL, ParseError } from './parser';
import { formatGFL } from './format';
import { validateAST } from './schema';
import { optimizeAST } from './optimizer';
import { interpret } from './interpreter';
import { compileToGLSL } from './compiler';
import { FIXTURES } from './fixtures';

const same = (a: string, b: string) => expect(parseGFL(a)).toEqual(parseGFL(b));

function errorOf(code: string): ParseError {
  try {
    parseGFL(code);
  } catch (e) {
    expect(e).toBeInstanceOf(ParseError);
    return e as ParseError;
  }
  throw new Error(`Expected a ParseError for: ${code}`);
}

describe('expressions', () => {
  it('folds constants', () => {
    const r = (e: string) => parseGFL(`(plane :offset ${e})`).params.offset;
    expect(r('(+ 1 2 3)')).toBe(6);
    expect(r('(- 5)')).toBe(-5);
    expect(r('(- 5 1 1)')).toBe(3);
    expect(r('(/ 6 4)')).toBe(1.5);
    expect(r('(mod -1 3)')).toBe(2);
    expect(r('(min 3 1 2)')).toBe(1);
    expect(r('(max (abs -4) (sqrt 9) (floor 2.7))')).toBe(4);
    expect(r('(sin (/ pi 2))')).toBe(1);
    expect(r('(cos tau)')).toBe(1);
  });

  it('keeps what depends on time, prints it back, and evaluates it', () => {
    const ast = parseGFL('(sphere :radius (+ 1 (* 0.5 time)) :center [time 0 (* 2 3)])');
    expect(ast.params.center[2]).toBe(6);
    expect(parseGFL(formatGFL(ast))).toEqual(ast);
    expect(() => validateAST(JSON.parse(JSON.stringify(ast)))).not.toThrow();
    expect(interpret(ast, { time: 2 }).field!.dist([10, 0, 6])).toBe(6);
    expect(compileToGLSL(ast)).toContain('(1.00000 + (0.50000 * u_time))');
  });

  it('clamps time-dependent values into range in both backends', () => {
    const ast = parseGFL('(sphere :radius (- 1 time))');
    expect(interpret(ast, { time: 5 }).field!.dist([1, 0, 0])).toBeCloseTo(1 - 1e-3, 10);
    expect(compileToGLSL(ast)).toContain('max((1.00000 - u_time), 0.00100)');
  });

  it('survives optimizeAST', () => {
    const ast = optimizeAST(parseGFL('(translate :offset [time 0 0] (translate :offset [1 0 0] (sphere)))'))!;
    expect(interpret(ast, { time: 2 }).field!.dist([3, 0, 0])).toBe(-1);
  });
});

describe('let and define', () => {
  it('let names numbers, vectors, colors and nodes, each seeing the earlier ones', () => {
    same(
      `(let ((r 0.5) [d (* 2 r)] (at [d 0 0]) (paint "red") (ball (sphere :radius r)))
         (union ball (material :color paint (translate :offset at ball))))`,
      '(union (sphere :radius 0.5) (material :color "red" (translate :offset [1 0 0] (sphere :radius 0.5))))',
    );
  });

  it('functions take numbers and nodes, and can return either', () => {
    same(
      `(define gap 2)
       (define (half x) (/ x 2))
       (define (pair thing x) (union thing (translate :offset [x 0 0] thing)))
       (pair (sphere :radius (half gap)) gap)`,
      '(union (sphere :radius 1) (translate :offset [2 0 0] (sphere :radius 1)))',
    );
  });

  it('uses lexical scope', () => {
    same(
      `(define r 1)
       (define (ball) (sphere :radius r))
       (let ((r 5)) (union (ball) (sphere :radius r)))`,
      '(union (sphere :radius 1) (sphere :radius 5))',
    );
  });
});

describe('language errors', () => {
  const cases: [string, string, number, string][] = [
    ['unknown name', '(sphere :radius r)', 17, "Unknown name 'r'"],
    ['near miss of a name', '(sphere :radius tme)', 17, "'time'"],
    ['wrong argument count for an operator', '(sphere :radius (sin 1 2))', 18, 'takes 1'],
    ['division by zero', '(sphere :radius (/ 1 0))', 17, 'finite'],
    ['folded value out of range', '(sphere :radius (- 1 3))', 17, 'greater than 0'],
    ['time in a count', '(repeat :count (+ 1 time) (sphere))', 16, 'time'],
    ['time in a color', '(material :color [time 0 0] (sphere))', 18, 'constant'],
    ['time in a cost', '(refine :cost time :fallback (box) (sphere))', 15, 'time'],
    ['node in arithmetic', '(sphere :radius (+ 1 (box)))', 22, 'number'],
    ['number where a node goes', '(let ((r 1)) (union r))', 21, 'node'],
    ['wrong argument count for a function', '(define (f a) (sphere :radius a)) (f)', 36, 'takes 1'],
    ['recursion', '(define (f a) (union (f a))) (f 1)', 23, 'cannot call itself'],
    ['calling a value', '(define r 1) (sphere :radius (r))', 31, 'not a function'],
    ['using a function as a value', '(define (f) 1) (sphere :radius f)', 32, 'is a function'],
    ['redefinition', '(define r 1) (define r 2) (sphere :radius r)', 22, 'already defined'],
    ['redefining a built-in', '(define sphere 1) (box)', 9, 'built-in'],
    ['unused function', '(define (f) (sphree)) (box)', 10, 'never used'],
    ['nested define', '(union (define r 1) (box))', 9, 'top level'],
    ['definition after the scene', '(box) (define r 1)', 7, 'after root'],
    ['malformed let', '(let (r 1) (box))', 7, 'pair'],
  ];
  it.each(cases)('%s', (_name, code, column, text) => {
    const e = errorOf(code);
    expect(e.message).toContain(text);
    expect([e.line, e.column]).toEqual([1, column]);
  });

  it('only defines: no scene', () => {
    expect(errorOf('(define r 1)').message).toContain('Expected a scene');
  });

  it('stops programs that blow up when expanded', () => {
    const chain = (first: string, step: (prev: string) => string, last: string) => {
      const defs = Array.from({ length: 60 }, (_, i) => `(define v${i} ${i ? step(`v${i - 1}`) : first})`);
      return `${defs.join('\n')}\n${last}`;
    };
    expect(errorOf(chain('(+ time 1)', (p) => `(+ ${p} ${p})`, '(sphere :radius v59)')).message).toContain('expands');
    expect(errorOf(chain('(sphere)', (p) => `(union ${p} ${p})`, 'v59')).message).toContain('expands');
    const calls = Array.from({ length: 30 }, (_, i) => `(define (f${i} x) ${i ? `(+ (f${i - 1} x) (f${i - 1} x))` : 'x'})`);
    expect(errorOf(`${calls.join('\n')}\n(sphere :radius (f29 1))`).message).toContain('too long');
    const deep = Array.from({ length: 500 }, (_, i) => `(define v${i} ${i ? `(rotate v${i - 1})` : '(sphere)'})`);
    expect(errorOf(`${deep.join('\n')}\nv499`).message).toContain('deeper');
  });
});

it('every fixture survives printing and parsing', () => {
  for (const source of Object.values(FIXTURES)) {
    const ast = parseGFL(source);
    expect(parseGFL(formatGFL(ast))).toEqual(ast);
  }
});
