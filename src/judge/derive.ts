/**
 * Specs a judge can use without anyone writing them: read off a target
 * program, or built from the scene description an edit task already has.
 */
import type { ASTNode } from '../gfl/types';
import { sceneGeometry } from '../eval/geometry';
import type { SceneSpec } from '../eval/scenes';
import type { Clause, Spec } from './spec';

/** The object ids and colors of a benchmark scene, with no clauses yet. */
export function baseSpec(scene: SceneSpec, clauses: Clause[] = []): Spec {
  return {
    objects: Object.fromEntries(scene.objects.map((o) => [o.id, o.color])),
    floor: scene.floor.color,
    scale: scene.frameHalf,
    clauses,
  };
}

export interface FromTargetOptions {
  /** Length tolerances are measured in. */
  scale: number;
  floor: string;
  /** Add a looks-like clause at this overlap. */
  iou?: number;
  /** Leave out place and size for objects that changed: keep only supports and the picture. */
  loose?: boolean;
}

/**
 * A spec read off a target program: every object the target moved or resized
 * must end where the target has it, and everything else stays. Supports are
 * inferred: an object whose bottom meets the floor or another object's top,
 * above its footprint, gets a rests-on clause. Objects are named by color.
 */
export function specFromTarget(initial: ASTNode, target: ASTNode, opts: FromTargetOptions): Spec {
  const before = sceneGeometry(initial);
  const after = sceneGeometry(target);
  const tol = 0.02 * opts.scale;
  const objects: Record<string, string> = {};
  for (const color of before.objects.keys()) objects[color] = color;
  const clauses: Clause[] = [];
  for (const [color, o] of after.objects) {
    const b = before.objects.get(color);
    if (!b) continue;
    const moved = Math.hypot(...o.center.map((c, a) => c - b.center[a])) > tol;
    const resized = o.size.some((s, a) => Math.abs(s - b.size[a]) > 0.06 * b.size[a]);
    if (!moved && !resized) continue;
    if (!opts.loose) {
      clauses.push({ kind: 'place', item: color, at: o.center });
      clauses.push({ kind: 'size', item: color, size: o.size });
    }
    const floorY = after.floors.get(opts.floor);
    if (floorY !== undefined && Math.abs(o.bounds.min[1] - floorY) <= tol) {
      clauses.push({ kind: 'rests-on', item: color, support: 'floor' });
      continue;
    }
    for (const [other, s] of after.objects) {
      if (other === color) continue;
      const inside = [0, 2].every((a) => o.center[a] >= s.bounds.min[a] && o.center[a] <= s.bounds.max[a]);
      if (inside && Math.abs(o.bounds.min[1] - s.bounds.max[1]) <= tol) {
        clauses.push({ kind: 'rests-on', item: color, support: other }, { kind: 'over', item: color, support: other, within: 1 });
        break;
      }
    }
  }
  clauses.push({ kind: 'keep-rest' });
  if (opts.iou !== undefined) clauses.push({ kind: 'looks-like', iou: opts.iou });
  return { objects, floor: opts.floor, scale: opts.scale, clauses };
}
