import { describe, expect, it } from 'vitest';
import { parseGFL, ParseError } from './parser';
import { bounds } from './bounds';
import { renderFrame } from './cpuRender';
import { colorToPaletteIndex } from './palette';

const TABLE = '(material :color "brown" (translate :offset [0 -0.5 0] (box :size [1 0.1 0.6])))';

describe('bounds', () => {
  it('reads boxes, spheres, moves, scales and floors off their parameters', () => {
    const ast = parseGFL(`(union ${TABLE} (scale :factor 2 (sphere :radius 0.5 :center [1 0 0])))`);
    expect(bounds(ast)).toEqual({ min: [-1, -1, -1], max: [3, 1, 1] });
    expect(bounds(parseGFL('(plane :offset 2)'))!.max[1]).toBe(-2);
  });

  it('gives up on shapes whose extent is not a simple box', () => {
    expect(bounds(parseGFL('(rotate :axis [0 1 0] :angle 0.5 (box :size [1 1 1]))'))).toBeNull();
    expect(bounds(parseGFL('(sphere :radius (+ 1 (sin time)))'))).toBeNull();
  });
});

describe('on', () => {
  it('rests an item on the top of its support, whatever y it was written with', () => {
    const ast = parseGFL(`(on ${TABLE} (material :color "red" (sphere :radius 0.2 :center [0.3 5 0.1])))`);
    const ball = bounds(ast.children[1])!;
    expect(ball.min[1]).toBeCloseTo(-0.4, 9);
    expect(ball.min[0]).toBeCloseTo(0.1, 9);
  });

  it('nests: a cup on a table on the floor', () => {
    const ast = parseGFL(`(on (plane :offset 1) (on ${TABLE} (box :size [0.1 0.1 0.1])))`);
    const tableOnFloor = bounds(ast.children[1])!;
    expect(tableOnFloor.min[1]).toBeCloseTo(-1, 9);
    // The table is 0.2 tall, so the cup stands from -0.8 to -0.6.
    expect(tableOnFloor.max[1]).toBeCloseTo(-0.6, 9);
  });

  it('explains what it cannot place', () => {
    expect(() => parseGFL(`(on ${TABLE})`)).toThrow(/support item/);
    expect(() => parseGFL(`(on ${TABLE} (rotate :axis [0 1 0] :angle 1 (box :size [1 1 1])))`)).toThrow(ParseError);
    expect(() => parseGFL('(on (plane :normal [1 0 0]) (box :size [1 1 1]))')).toThrow(/needs the size|has a top/);
  });
});

describe('fill', () => {
  it('makes an item take that share of the picture height', () => {
    const ast = parseGFL(`(scene (camera :position [0 0 8] :fov 50)
      (fill 0.5 (material :color "red" (sphere :radius 0.3 :center [0.5 0 0]))))`);
    const size = 96;
    const { material } = renderFrame(ast, { width: size });
    const red = colorToPaletteIndex('red');
    const rows = new Set<number>();
    material.forEach((m, i) => { if (m === red) rows.add(Math.floor(i / size)); });
    expect(rows.size / size).toBeGreaterThan(0.47);
    expect(rows.size / size).toBeLessThan(0.53);
  });

  it('keeps the center where it was', () => {
    const ast = parseGFL(`(scene (camera :position [0 2 8]) (fill 0.25 (translate :offset [1 0.5 -1] (box :size [0.2 0.2 0.2]))))`);
    const b = bounds(ast.children[1])!;
    expect((b.min[0] + b.max[0]) / 2).toBeCloseTo(1, 9);
    expect((b.min[1] + b.max[1]) / 2).toBeCloseTo(0.5, 9);
  });

  it('needs a camera before it and a fraction in (0, 1]', () => {
    expect(() => parseGFL('(scene (fill 0.5 (sphere)) (camera :position [0 0 5]))')).toThrow(/camera/);
    expect(() => parseGFL('(scene (camera :position [0 0 5]) (fill 2 (sphere)))')).toThrow(/at most 1/);
  });
});

describe('frame decimals', () => {
  it('are decimals in frame halves, and places count from the frame center', () => {
    const ast = parseGFL('(frame :size 2 (sphere :radius ~0.25 :center [~0.5 ~-0.5 ~0.0]))');
    expect(ast.params.radius).toBe(0.5);
    expect(ast.params.center).toEqual([1, -1, 0]);
  });

  it('keep one digit per refinement level', () => {
    const ast = parseGFL('(frame :size 2 (sphere :radius ~0.375))', { depth: 1 });
    expect(ast.params.radius).toBeCloseTo(0.6, 9);
  });

  it('need the decimal point', () => {
    expect(() => parseGFL('(sphere :radius ~0.5.1)')).toThrow(/Frame decimal/);
  });
});
