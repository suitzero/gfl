import { describe, expect, test } from 'vitest';
import { compile, emptyState, type DiagramState } from './diagram';
import { DIAGRAM_LEVELS, type DiagramLevel } from './levels';
import { scene, sameScene } from './scene';
import { parseGFL } from '../gfl/parser';

const state = (lv: DiagramLevel, s: DiagramLevel['solution']): DiagramState => ({ ...emptyState(lv.spec), ...s });
const sceneL = (lv: DiagramLevel, shape: string) => scene(shape, lv.spec.camera);

describe('diagram levels', () => {
  DIAGRAM_LEVELS.forEach((lv, i) => {
    test(`level ${i + 1}: the solution draws the target and near misses do not`, () => {
      const target = sceneL(lv, lv.spec.target);
      parseGFL(target);
      expect(sameScene(sceneL(lv, compile(lv.spec, emptyState(lv.spec))), target)).toBe(false);
      expect(sameScene(sceneL(lv, compile(lv.spec, state(lv, lv.solution))), target)).toBe(true);
      for (const w of lv.wrong) expect(sameScene(sceneL(lv, compile(lv.spec, state(lv, w))), target), JSON.stringify(w)).toBe(false);
    });
  });
});

import { forced, idx, L9_OBS, lan, ran, randomStair, testsNeeded, N, answer, type Obs } from './kan';

describe('kan extensions', () => {
  test('Lan <= Ran, and both agree with the observations', () => {
    const l = lan(L9_OBS), r = ran(L9_OBS);
    l.forEach((v, i) => expect(!v || r[i]).toBe(true));
    for (const [i, v] of L9_OBS) { expect(l[i]).toBe(v); expect(r[i]).toBe(v); }
    const f = forced(L9_OBS);
    expect(f[idx(5, 5)]).toBe(true);
    expect(f[idx(0, 0)]).toBe(false);
    expect(f[idx(0, 5)]).toBe(null);
  });
  test('floor and ceiling are Lan and Ran of the integers', () => {
    // 1-D sanity: observe the integers 0..5 on a half-step line; Lan rounds down, Ran rounds up.
    const xs = [0, 0.5, 1, 1.5, 2];
    const lanv = (x: number) => Math.max(...[0, 1, 2].filter((n) => n <= x));
    const ranv = (x: number) => Math.min(...[0, 1, 2].filter((n) => n >= x));
    expect(xs.map(lanv)).toEqual(xs.map(Math.floor));
    expect(xs.map(ranv)).toEqual(xs.map(Math.ceil));
  });
  test('the planner solves every sampled staircase within the budget of 11 tests', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let worst = 0;
    for (let k = 0; k < 60; k++) {
      const s = randomStair(rand);
      for (let x = 1; x < N; x++) expect(s[x]).toBeLessThanOrEqual(s[x - 1]);
      worst = Math.max(worst, testsNeeded(s));
      const obs: Obs = new Map();
      for (let i = 0; i < N * N; i++) obs.set(i, answer(s, i));
      expect(forced(obs).every((v) => v !== null)).toBe(true);
    }
    expect(worst).toBeLessThanOrEqual(11);
  });
});

import { A_BOXES, B_BOXES, commutes, CORRECT, COMPOSITE, WORLD } from './functor';
import { TOP } from './scene';
import { compose, PHI, PSI, boardShape, BOARD_CAMERA } from './codesign';

describe('functor level', () => {
  test('exactly the intended map box commutes for each 3D box', () => {
    for (const a of A_BOXES) {
      const ok = B_BOXES.filter((b) => commutes(a, b)).map((b) => b.id);
      expect(ok, a.id).toEqual([CORRECT[a.id]]);
    }
  });
  test('the composite square commutes with the correct translation', () => {
    const wrapAll = (ids: string[], boxes: typeof A_BOXES, s: string) => ids.reduce((acc, id) => boxes.find((b) => b.id === id)!.wrap(acc), s);
    const top3d = scene(wrapAll(COMPOSITE, A_BOXES, WORLD), TOP);
    const viaMap = scene(wrapAll(COMPOSITE.map((id) => CORRECT[id]), B_BOXES, WORLD), TOP);
    expect(sameScene(top3d, viaMap)).toBe(true);
  });
});

describe('co-design level', () => {
  test('the composite is a staircase with three different rows', () => {
    expect(compose(PHI, PSI)).toEqual([[true, true, true], [false, true, true], [false, false, true]]);
  });
  test('board shapes parse', () => {
    for (const n of [3, 5, 7]) parseGFL(scene(boardShape(n), BOARD_CAMERA));
  });
});

describe('what the reveals claim', () => {
  const lv = DIAGRAM_LEVELS;
  test('level 1: the order of these three boxes does not matter', () => {
    const t = sceneL(lv[0], lv[0].spec.target);
    for (const order of [['up', 'red', 'right'], ['red', 'right', 'up']]) {
      expect(sameScene(sceneL(lv[0], compile(lv[0].spec, state(lv[0], { boxes: [[order, []]] }))), t)).toBe(true);
    }
  });
  test('level 2: the identity box changes nothing', () => {
    const t = sceneL(lv[1], lv[1].spec.target);
    expect(sameScene(sceneL(lv[1], compile(lv[1].spec, state(lv[1], { boxes: [[['id', 'right', 'id', 'grow', 'id'], []]] }))), t)).toBe(true);
  });
  test('level 4: a box slides through the crossing (naturality), and two crossings undo each other', () => {
    const t = sceneL(lv[3], lv[3].spec.target);
    expect(sameScene(sceneL(lv[3], compile(lv[3].spec, state(lv[3], { boxes: [[['up'], ['blue']], [[], []]], crossings: 1 }))), t)).toBe(true);
    expect(sameScene(sceneL(lv[3], compile(lv[3].spec, state(lv[3], { boxes: [[['up'], []], [['blue'], []]], crossings: 3 }))), t)).toBe(true);
  });
  test('level 5: the unrolled loop is GFL repeat', () => {
    const t = sceneL(lv[4], lv[4].spec.target);
    const rep = '(translate :offset [-1.2 -0.7 0] (repeat :count 4 :axis [0.6 0.45 0] :spacing 0.75 (sphere :radius 0.3)))';
    expect(sameScene(scene(rep), t)).toBe(true);
  });
});
