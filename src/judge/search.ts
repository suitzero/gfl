/**
 * A non-model editor that only listens to the judge: coordinate search over
 * object positions and sizes, maximizing the judge's soft score, until the
 * judge says PASS or the budget runs out.
 *
 * It needs no target picture for edit tasks. The spec is the task, so any
 * task the generator writes can be attempted with nobody in the loop.
 */
import { parseGFL } from '../gfl/parser';
import type { Vec3 } from '../gfl/surreal';
import { makeRng } from '../gfl/generate';
import { clone, encodeScene, type SceneSpec } from '../eval/scenes';
import { judge, JUDGE_SIZE } from './judge';
import { clauseItems, type Spec } from './spec';

export interface SearchResult {
  pass: boolean;
  score: number;
  /** Times the judge was asked. */
  calls: number;
  /** Renders those calls cost. */
  renders: number;
  ms: number;
  final: SceneSpec;
}

export interface SearchOptions {
  maxCalls?: number;
  /** Picture size while searching; the final verdict is always at the judge's own size. */
  size?: number;
  cascade?: boolean;
  /** Search every object, not only the ones the spec names. */
  allObjects?: boolean;
  seed?: number;
}

function variant(scene: SceneSpec, ids: string[], offsets: Vec3[], factors: number[], turns?: number[]): SceneSpec {
  const s = clone(scene);
  ids.forEach((id, k) => {
    const o = s.objects.find((x) => x.id === id)!;
    const anchor = o.parts[0].center;
    for (const p of o.parts) {
      if (turns && turns[k] && p.shape === 'box') p.yaw = (p.yaw ?? 0) + turns[k];
      p.center = p.center.map((c, a) => anchor[a] + (c - anchor[a]) * factors[k] + offsets[k][a]) as Vec3;
      // Sizes are written with three decimals, and a zero size does not parse.
      const scaled = (x: number) => Math.max(0.005, x * factors[k]);
      p.size = typeof p.size === 'number' ? scaled(p.size) : (p.size.map(scaled) as Vec3);
    }
  });
  return s;
}

export function searchEdit(scene: SceneSpec, spec: Spec, target: SceneSpec | null, opts: SearchOptions = {}): SearchResult {
  const t0 = performance.now();
  const maxCalls = opts.maxCalls ?? 3000;
  const named = new Set(spec.clauses.flatMap(clauseItems));
  const ids = opts.allObjects ? scene.objects.map((o) => o.id) : scene.objects.map((o) => o.id).filter((id) => named.has(id));
  const initial = parseGFL(encodeScene(scene, 'decimal'));
  const targetAst = target ? parseGFL(encodeScene(target, 'decimal')) : undefined;
  const cache = new Map<string, Int8Array>();
  const ctx = { initial, target: targetAst, size: opts.size ?? 48, cascade: opts.cascade, cache };
  const S = scene.frameHalf;

  const offsets: Vec3[] = ids.map(() => [0, 0, 0]);
  const factors = ids.map(() => 1);
  // Headings are searched only when the spec asks for a turn, so earlier runs search exactly as before.
  const turning = spec.clauses.some((c) => c.kind === 'turn');
  const turns = ids.map(() => 0);
  const axes = turning ? 5 : 4;
  let calls = 0;
  let renders = 0;
  let passed = false;
  const score = (): number => {
    calls++;
    const v = judge(spec, parseGFL(encodeScene(variant(scene, ids, offsets, factors, turning ? turns : undefined), 'decimal')), ctx);
    renders += v.renders;
    if (v.pass && ctx.size !== JUDGE_SIZE) {
      // A small picture can pass what the full-size one does not: confirm, and keep searching at full size if it fails.
      const full = judge(spec, parseGFL(encodeScene(variant(scene, ids, offsets, factors, turning ? turns : undefined), 'decimal')), { ...ctx, size: JUDGE_SIZE, cascade: false });
      renders += full.renders;
      if (full.pass) passed = true;
      else ctx.size = JUDGE_SIZE;
      return full.pass ? v.score : full.score;
    }
    if (v.pass) passed = true;
    return v.score;
  };

  let seed = opts.seed ?? 1;
  const rng = makeRng(seed++);
  const descend = (): number => {
    let current = score();
    let step = S / 2;
    while (!passed && calls < maxCalls && step > S / 1024) {
      let improved = false;
      for (let k = 0; k < ids.length && !passed; k++) {
        for (let a = 0; a < axes && !passed; a++) {
          for (const sign of [1, -1]) {
            const before = a < 3 ? offsets[k][a] : a === 3 ? factors[k] : turns[k];
            const next = a < 3 ? before + sign * step : a === 3 ? Math.max(0.05, before * (1 + (sign * step) / S)) : before + (sign * step * Math.PI) / S;
            const set = (x: number) => { if (a < 3) offsets[k][a] = x; else if (a === 3) factors[k] = x; else turns[k] = x; };
            set(next);
            const s = score();
            if (s > current + 1e-9 || passed) { current = s; improved = true; break; }
            set(before);
          }
        }
      }
      if (!improved) step /= 2;
    }
    return current;
  };

  let best = ids.length ? descend() : score();
  while (!passed && calls < maxCalls && ids.length) {
    const saved = { o: offsets.map((x) => [...x] as Vec3), f: [...factors], t: [...turns] };
    const k = Math.floor(rng() * ids.length);
    offsets[k] = [0, 1, 2].map(() => (rng() * 2 - 1) * S) as Vec3;
    factors[k] = 0.5 + rng();
    if (turning) turns[k] = (rng() * 2 - 1) * Math.PI;
    const s = descend();
    if (s > best || passed) best = s;
    else {
      offsets.splice(0, offsets.length, ...saved.o);
      factors.splice(0, factors.length, ...saved.f);
      turns.splice(0, turns.length, ...saved.t);
    }
  }

  const final = variant(scene, ids, offsets, factors, turning ? turns : undefined);
  // The verdict that counts: full size, no cascade.
  const verdict = judge(spec, parseGFL(encodeScene(final, 'decimal')), { initial, target: targetAst, size: JUDGE_SIZE });
  return { pass: verdict.pass, score: verdict.score, calls, renders: renders + verdict.renders, ms: performance.now() - t0, final };
}
