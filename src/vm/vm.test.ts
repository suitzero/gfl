import { describe, expect, it } from 'vitest';
import { allPaths, children, finalRect, levelCount, parent, rendezvous, tileRect } from './address';
import { SceneCache, renderGrain } from './grain';
import { AnytimeVM, type VMEvent } from './vm';
import { localPort } from './ports';
import { Picture } from './picture';
import { run } from '@suitzero/anytime-vm';
import { gflKernel } from './grain';
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';

const SCENE = `(frame :size ~++
  (scene
    (camera :position [4 5 9] :fill 0.75)
    (material :color "red"    (sphere :radius ~+-- :center @0))
    (material :color "yellow" (sphere :radius ~+-- :center @1))
    (material :color "blue"   (sphere :radius ~+-- :center @4))
    (material :color "green"  (sphere :radius ~+-- :center @5))
    (material :color "dark-gray" (plane :offset ~+-+))))`;

describe('grain addresses', () => {
  it('turn a path into a square at twice the resolution per digit', () => {
    expect(tileRect('', 16)).toEqual({ resolution: 16, x: 0, y: 0, size: 16 });
    expect(tileRect('3', 16)).toEqual({ resolution: 32, x: 16, y: 16, size: 16 });
    expect(tileRect('12', 16)).toEqual({ resolution: 64, x: 32, y: 16, size: 16 });
    expect(finalRect('12', 64)).toEqual({ x: 32, y: 16, size: 16 });
    expect(children('1')).toEqual(['10', '11', '12', '13']);
    expect(parent('13')).toBe('1');
    expect(levelCount(256, 16)).toBe(5);
    expect(allPaths(2)).toHaveLength(1 + 4 + 16);
    expect(() => levelCount(100, 16)).toThrow();
  });

  it('place keys with rendezvous hashing so only a dead node’s keys move', () => {
    const keys = allPaths(2).filter((p) => p.length === 2);
    const before = keys.map((k) => rendezvous(k, [0, 1, 2, 3]));
    const after = keys.map((k) => rendezvous(k, [0, 1, 3]));
    keys.forEach((_, i) => {
      if (before[i] !== 2) expect(after[i]).toBe(before[i]);
      else expect(after[i]).not.toBe(2);
    });
    expect(new Set(before).size).toBe(4);
  });
});

describe('grains', () => {
  it('at the last level match renderFrame pixel for pixel', () => {
    const cache = new SceneCache(SCENE);
    const frame = renderFrame(parseGFL(SCENE), { width: 32 });
    for (const path of ['00', '13', '32']) {
      const pixels = renderGrain(cache, path, 8, 3);
      const r = tileRect(path, 8);
      for (let j = 0; j < 8; j++) {
        for (let i = 0; i < 8; i++) {
          const a = ((r.y + j) * 32 + r.x + i) * 4;
          expect([...pixels.subarray((j * 8 + i) * 4, (j * 8 + i) * 4 + 4)]).toEqual([...frame.color.subarray(a, a + 4)]);
        }
      }
    }
  });
});

function runVM(extra: Partial<ConstructorParameters<typeof AnytimeVM>[0]> = {}, onEvent?: (e: VMEvent, vm: AnytimeVM) => void) {
  const vm = new AnytimeVM({
    source: SCENE, finalSize: 64, tile: 16, workers: 3, spawn: () => localPort(),
    deadAfterMs: 5000, hedge: false, ...extra,
  });
  const picture = new Picture(64, 16);
  const events: VMEvent[] = [];
  vm.on((e) => {
    events.push(e);
    if (e.kind === 'grain') picture.paint(e.path, e.result);
    onEvent?.(e, vm);
  });
  return { vm, picture, events, done: vm.run() };
}

describe('the anytime VM', () => {
  it('draws the same picture as renderFrame, coarse levels first', async () => {
    const { picture, events, done } = runVM();
    const stats = await done;
    expect(stats.ok).toBe(true);
    expect(stats.grains).toBe(21);
    expect(picture.coverage(2)).toBe(1);
    expect([...picture.data]).toEqual([...renderFrame(parseGFL(SCENE), { width: 64 }).color]);
    const levels = events.filter((e) => e.kind === 'level').map((e) => (e as { level: number }).level);
    expect(levels).toEqual([0, 1, 2]);
  });

  it('survives a worker that crashes without a word', async () => {
    let crashed = -1;
    const { picture, done } = runVM({ deadAfterMs: 150, restart: false }, (e, vm) => {
      if (e.kind === 'level' && e.level === 0) {
        crashed = vm.liveWorkers()[0];
        vm.crash(crashed);
      }
    });
    const stats = await done;
    expect(stats.ok).toBe(true);
    expect(stats.deaths.map((d) => [d.worker, d.reason])).toEqual([[crashed, 'silent']]);
    expect([...picture.data]).toEqual([...renderFrame(parseGFL(SCENE), { width: 64 }).color]);
  });

  it('catches a worker that lies and restarts it', async () => {
    const { picture, events, done } = runVM({ spotChecks: 4, restartDelayMs: 0 }, (e, vm) => {
      if (e.kind === 'ready' && e.worker === 1) vm.setFault(1, 'lie', 1);
    });
    const stats = await done;
    expect(stats.ok).toBe(true);
    expect(stats.rejected).toBeGreaterThan(0);
    expect(stats.deaths.some((d) => d.worker === 1 && d.reason === 'failed-check')).toBe(true);
    expect(events.some((e) => e.kind === 'spawn' && e.worker === 3)).toBe(true);
    expect([...picture.data]).toEqual([...renderFrame(parseGFL(SCENE), { width: 64 }).color]);
  });

  it('can stop halfway and finish the same picture on one machine (StreetVM snapshot)', async () => {
    const spec = { source: SCENE, time: 0, tile: 16, levels: 3 };
    let half: ReturnType<AnytimeVM['snapshot']> | null = null;
    const { done } = runVM({}, (e, vm) => {
      if (e.kind === 'level' && e.level === 1 && !half) {
        half = vm.snapshot(gflKernel.load(spec));
        vm.stop();
      }
    });
    await Promise.race([done, new Promise((r) => setTimeout(r, 300))]);
    const rest = run(half!, Infinity).current();
    const picture = new Picture(64, 16);
    for (const [path, pixels] of [...rest].sort(([a], [b]) => a.length - b.length)) picture.paint(path, pixels);
    expect([...picture.data]).toEqual([...renderFrame(parseGFL(SCENE), { width: 64 }).color]);
  });
});
