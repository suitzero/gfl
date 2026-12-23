import { describe, expect, it } from 'vitest';
import { parseGFL } from '../gfl/parser';
import { interpret } from '../gfl/interpreter';
import { sceneGeometry } from '../eval/geometry';
import { clone, encodeScene } from '../eval/scenes';
import { judge } from './judge';
import { generateSuite, HARD, HARD_OPS, selfCheck } from './generate';
import { searchEdit } from './search';
import type { Spec } from './spec';

const turned = (angle: number) => `(scene (camera :position [0 3 6] :fov 45)
  (material :color "light-gray" (plane :offset 1))
  (material :color "red" (translate :offset [1 -0.8 0] (rotate :axis [0 1 0] :angle ${angle} (box :size [0.5 0.2 0.1]))))
  (material :color "blue" (sphere :radius 0.2 :center [-1 -0.8 0])))`;

const spec = (clauses: Spec['clauses']): Spec => ({ objects: { box: 'red', ball: 'blue' }, floor: 'light-gray', scale: 2, clauses });

describe('turned objects', () => {
  it('reads a turned box: own size, heading, world bounds', () => {
    const g = sceneGeometry(parseGFL(turned(0.5))).objects.get('red')!;
    expect(g.known).toBe(true);
    expect(g.size.map((x) => +x.toFixed(6))).toEqual([1, 0.4, 0.2]);
    expect(g.yaw).toBeCloseTo(0.5);
    expect(g.tilt).toBeCloseTo(0);
    expect(g.center[0]).toBeCloseTo(1);
    const reach = 0.5 * Math.cos(0.5) + 0.1 * Math.sin(0.5);
    expect(g.bounds.max[0] - g.bounds.min[0]).toBeCloseTo(2 * reach);
  });

  it('measures heading the way the language turns: counter-clockwise seen from above', () => {
    // A positive quarter turn about +y puts the box's long side along -z...
    const ast = parseGFL('(material :color "red" (rotate :axis [0 1 0] :angle 1.5707963 (box :size [1 0.1 0.1])))');
    const field = interpret(ast).field!;
    expect(field.dist([0, 0, -0.9])).toBeLessThan(0);
    expect(field.dist([0.9, 0, 0])).toBeGreaterThan(0);
    // ...which is 90 degrees counter-clockwise of +x when looking down.
    expect(sceneGeometry(ast).objects.get('red')!.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('turn passes the asked turn, and a turn that looks the same, and fails the other way', () => {
    const initial = parseGFL(turned(0));
    const t = spec([{ kind: 'turn', item: 'box', by: 30 }]);
    expect(judge(t, parseGFL(turned(30 / 57.29578)), { initial }).pass).toBe(true);
    expect(judge(t, parseGFL(turned((30 + 180) / 57.29578)), { initial }).pass).toBe(true);
    expect(judge(t, parseGFL(turned(-30 / 57.29578)), { initial }).pass).toBe(false);
    expect(judge(spec([{ kind: 'keep', item: 'box' }]), parseGFL(turned(0.3)), { initial }).pass).toBe(false);
    expect(judge(spec([{ kind: 'keep', item: 'box', what: 'place' }]), parseGFL(turned(0.3)), { initial }).pass).toBe(true);
  });

  it('a tilted box fails turn', () => {
    const initial = parseGFL(turned(0));
    const tilted = turned(0).replace('(rotate :axis [0 1 0] :angle 0', '(rotate :axis [1 0 0] :angle 0.4');
    expect(judge(spec([{ kind: 'turn', item: 'box', by: 0 }]), parseGFL(tilted), { initial }).pass).toBe(false);
  });

  it('apart sees two objects passing through each other', () => {
    const initial = parseGFL(turned(0));
    const into = turned(0).replace('[-1 -0.8 0]', '[1.3 -0.8 0]');
    const beside = turned(0).replace('[-1 -0.8 0]', '[1.3 -0.8 0.4]');
    const a = spec([{ kind: 'apart', item: 'ball', other: 'box' }]);
    expect(judge(a, parseGFL(into), { initial }).pass).toBe(false);
    expect(judge(a, parseGFL(beside), { initial }).pass).toBe(true);
  });

  it('a ball past the corner of a turned box is apart, though its square would touch', () => {
    // Box half sides 0.5 x 0.1 turned 45 degrees at the origin; a ball of radius 0.2 just off its end, along the diagonal.
    const box = '(material :color "red" (translate :offset [0 -0.8 0] (rotate :axis [0 1 0] :angle 0.7853982 (box :size [0.5 0.2 0.1]))))';
    const at = (x: number) => `(scene (camera :position [0 3 6] :fov 45) (material :color "light-gray" (plane :offset 1)) ${box} (material :color "blue" (sphere :radius 0.2 :center [${x} -0.8 ${-x}])))`;
    const a = spec([{ kind: 'apart', item: 'ball', other: 'box' }]);
    const initial = parseGFL(at(2));
    // The box's end is 0.5 from its center along (1, -1)/sqrt2; the ball's edge clears it at 0.5 + 0.2 + a little.
    const clear = (0.72 / Math.SQRT2).toFixed(4);
    expect(judge(a, parseGFL(at(Number(clear))), { initial }).pass).toBe(true);
    expect(judge(a, parseGFL(at(0.6 / Math.SQRT2)), { initial }).pass).toBe(false);
  });
});

describe('harder generated tasks', () => {
  const suite = generateSuite(7, 12, HARD);

  it('every task leads with a harder edit and checks itself', () => {
    for (const t of suite.tasks) {
      expect(HARD_OPS as readonly string[]).toContain(t.ops[0]);
      expect(selfCheck(t)).toBe(true);
    }
  }, 60000);

  it('reproduces from its seed', () => {
    const again = generateSuite(7, 12, HARD);
    expect(again.tasks.map((t) => t.instruction)).toEqual(suite.tasks.map((t) => t.instruction));
  }, 60000);

  it('the reference answer of a turn passes and the opposite turn fails', () => {
    const t = generateSuite(3, 1, { ...HARD, edits: 1, ops: ['turn'] }).tasks[0];
    const initial = parseGFL(encodeScene(t.scene, 'decimal'));
    const wrong = clone(t.solved);
    const id = t.spec.clauses.find((c) => c.kind === 'turn')!.item;
    const part = wrong.objects.find((o) => o.id === id)!.parts[0];
    const start = t.scene.objects.find((o) => o.id === id)!.parts[0].yaw ?? 0;
    part.yaw = 2 * start - (part.yaw ?? 0);
    expect(judge(t.spec, parseGFL(encodeScene(wrong, 'decimal')), { initial }).pass).toBe(false);
  });

  it('the search editor can turn a box when the spec asks for it', () => {
    const t = generateSuite(3, 1, { ...HARD, edits: 1, ops: ['turn'] }).tasks[0];
    expect(searchEdit(t.scene, t.spec, null, { maxCalls: 2000 }).pass).toBe(true);
  }, 60000);
});
