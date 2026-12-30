import { describe, expect, it } from 'vitest';
import { depthBatch, localDepthPort } from './batch';
import { depthGFL, depthScore, depthSettings } from './depth';

const lamps = `(game lamps
  (state p<k> 1 :for k 1 6)
  (move t<k> :for k 1 5 p<k> (- 1 p<k>) p<k+1> (- 1 p<k+1>))
  (move t6 p6 (- 1 p6))
  (won (not (any p<k> :for k 1 6))))`;
const counter = `(game c (state x 0 :mod 12) (move up x (+ x 1)) (move down x (- x 1)) (won (= x 9)))`;

describe('depth of many games on StreetVM workers (day 27)', () => {
  it('gives the same measurements as one game at a time, in order', async () => {
    const { rows, stats } = await depthBatch({ games: [{ name: 'lamps', source: lamps }, { name: 'counter', source: counter }, { name: 'broken', source: '(game b (state x 0))' }], seeds: 3, learn: true, ruleDepth: 2 }, 2, () => localDepthPort());
    expect(stats.deaths).toEqual([]);
    expect(rows.map((r) => r.name)).toEqual(['lamps', 'counter', 'broken']);
    depthSettings.seeds = 3;
    const one = depthGFL(lamps);
    expect(rows[0].depth!.skillSeeds).toEqual(one.skillSeeds);
    expect(depthScore(rows[0].depth!, 9)).toBe(depthScore(one, 9));
    expect(rows[1].depth!.shortest).toBe(3); // down three times, round the dial
    expect(rows[2].failed ?? rows[2].depth?.error).toMatch(/move/);
  }, 60_000);
});
