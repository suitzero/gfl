import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileRelational, encodeRelational, RelationError, toPicture } from './rgfl';
import { gradeRelational } from './bench';
import type { BenchFile } from '../bench/suite';

const bench = JSON.parse(readFileSync('bench/spatial-v1/tasks.public.json', 'utf8')) as BenchFile;

const CAM = '(camera :position [0 2 6] :fov 50)\n  (floor peach :y -1)';
const errorOf = (src: string): string => {
  try {
    compileRelational(src);
  } catch (e) {
    if (e instanceof RelationError) return e.message;
    throw e;
  }
  return 'no error';
};

describe('relational GFL', () => {
  it('writes every benchmark scene relationally and solves it back to within a few thousandths', () => {
    for (const t of bench.tasks) {
      for (const scene of [t.scene, t.solved]) {
        const back = compileRelational(encodeRelational(scene), scene.id, scene.frameHalf).scene;
        for (const o of scene.objects) {
          const b = back.objects.find((x) => x.id === o.id)!;
          expect(b, `${t.id} ${o.id}`).toBeTruthy();
          const err = Math.max(...o.parts[0].center.map((c, a) => Math.abs(c - b.parts[0].center[a])));
          expect(err, `${t.id} ${o.id}`).toBeLessThan(0.006 * scene.frameHalf);
        }
      }
    }
  });

  it('grades the reference answer, written relationally, as a pass on every task, and the start as a fail', { timeout: 60000 }, () => {
    for (const t of bench.tasks) {
      expect(gradeRelational(t, encodeRelational(t.solved)).pass, t.id).toBe(true);
      expect(gradeRelational(t, encodeRelational(t.scene)).pass, t.id).toBe(false);
    }
  });

  it('solves on, beside and behind', () => {
    const { scene } = compileRelational(`(scene
  ${CAM}
  (box orange :size [0.5 0.3 0.5] :on floor :at [4 6])
  (ball green :radius 0.2 :on orange)
  (ball red :radius 0.2 :on floor :left-of orange)
  (ball blue :radius 0.2 :on floor :behind orange))`);
    const [box, green, red, blue] = scene.objects.map((o) => o.parts[0].center);
    expect(green[1]).toBeCloseTo(box[1] + 0.3 + 0.2, 3);
    expect(green[0]).toBeCloseTo(box[0], 3);
    expect(red[1]).toBeCloseTo(-0.8, 3);
    expect(toPicture({ position: [0, 2, 6], fov: 50 }, red)[0]).toBeLessThan(toPicture({ position: [0, 2, 6], fov: 50 }, box)[0]);
    expect(blue[2]).toBeLessThan(box[2] - 0.6);
  });

  it('names the line and the way to fix it', () => {
    expect(errorOf(`(scene\n  ${CAM}\n  (ball green :radius 0.2 :on floor :at [4 1]))`)).toMatch(/line 4: :at \[4 1\] is above the horizon.*Move it down/);
    expect(errorOf(`(scene\n  ${CAM}\n  (ball green :radius 0.2 :on floor :at [4 6])\n  (ball red :radius 0.1 :on green))`)).toMatch(/line 5: .*round, so nothing can rest on it/);
    expect(errorOf(`(scene\n  ${CAM}\n  (box orange :size [0.3 0.3 0.3] :on floor :at [4 6])\n  (ball red :radius 0.1 :on orange :at [2 6]))`)).toMatch(/line 5: .*not over its top: move it about [\d.]+ right/);
    expect(errorOf(`(scene\n  ${CAM}\n  (ball red :radius 0.1 :on floor :left-of teal))`)).toMatch(/line 4: :left-of teal: no object is teal/);
    expect(errorOf(`(scene\n  ${CAM}\n  (ball red :radius 0.1 :on floor))`)).toMatch(/line 4: .*needs a place/);
  });

  it('warns about overlaps with a direction', () => {
    const { warnings } = compileRelational(`(scene
  ${CAM}
  (box orange :size [0.5 0.3 0.5] :on floor :at [4 6])
  (ball green :radius 0.3 :on floor :at [4.3 6]))`);
    expect(warnings[0].line).toBe(5);
    expect(warnings[0].message).toMatch(/runs into the orange box \(line 4\).*right/);
  });
});

describe('refining a relational answer', () => {
  it('turns a slightly wrong picture answer into a pass with a few judge calls', { timeout: 60000 }, async () => {
    const { refineRelational } = await import('./refine');
    const t = bench.tasks.find((x) => x.tier === 't3')!;
    // The reference answer with every picture point pushed a quarter of a cell right.
    const off = encodeRelational(t.solved).replace(/:at \[([\d.-]+) ([\d.-]+)\]/g, (_m, x, y) => `:at [${(+x + 0.25).toFixed(2)} ${y}]`);
    expect(gradeRelational(t, off).pass).toBe(false);
    const r = refineRelational(t, off, 300);
    expect(r.pass).toBe(true);
    expect(r.calls).toBeLessThan(300);
  });
});

describe('refinement as a StreetVM value', () => {
  it('never loses quality across refine() steps, and spends one judge call per step', { timeout: 60000 }, async () => {
    const { RefinedScene } = await import('./refine');
    const t = bench.tasks.find((x) => x.tier === 't3')!;
    const off = encodeRelational(t.solved).replace(/:at \[([\d.-]+) ([\d.-]+)\]/g, (_m, x, y) => `:at [${(+x + 0.25).toFixed(2)} ${y}]`);
    let v = RefinedScene.start(t, off)!;
    for (let i = 0; i < 40 && !v.passed(); i++) {
      const before = v.quality();
      const calls = v.calls();
      const { value, cost } = v.refine();
      v = value as typeof v;
      expect(v.quality()).toBeGreaterThanOrEqual(before);
      expect(v.calls() - calls).toBe(cost);
    }
  });
});
