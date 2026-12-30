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

import { boardValue, bracket, CATALAN, L11_ROUNDS, L12_TARGETS, L13_ROUNDS, leading, outcome, residual, stalkValue, trueRoot, refine, mirror, frac, bestMove, wins } from './games';

describe('hackenbush and surreal levels', () => {
  test('stalk values follow the sign expansion', () => {
    expect(stalkValue('BB')).toBe(2);
    expect(stalkValue('BR')).toBe(0.5);
    expect(stalkValue('RRB')).toBe(-1.5);
    expect(stalkValue('B' + 'R'.repeat(9))).toBe(1 / 512);
    expect(bracket('BRB')).toEqual({ value: 0.75, left: 0.5, right: 1 });
    expect(frac(-1.25)).toBe('−5/4');
  });
  test('the sign of the value decides who wins, and zero means the second player wins', () => {
    const stalks = ['', 'B', 'R', 'BR', 'RB', 'BB', 'RR', 'BRB', 'RBR', 'BRR', 'RBB', 'BBR'];
    for (const a of stalks) for (const b of stalks) for (const c of ['', 'R', 'B', 'RB']) {
      const board = [a, b, c];
      const v = boardValue(board);
      expect(outcome(board), board.join(',')).toBe(v > 0 ? 'blue' : v < 0 ? 'red' : 'second');
    }
  });
  test('each round has exactly one fair answer, the mirror', () => {
    for (const r of [...L11_ROUNDS, ...L13_ROUNDS]) {
      const fair = r.options.filter((o) => outcome([...r.blue, o]) === 'second');
      expect(fair).toEqual([r.answer]);
    }
    expect(L13_ROUNDS[0].answer).toBe(mirror(L13_ROUNDS[0].blue[0]));
  });
  test('level 12 targets are built by their stalks', () => {
    for (const t of L12_TARGETS) expect(stalkValue(t.stalk)).toBe(t.value);
  });
  test('the computer never misses a win', () => {
    const b = ['B', 'BR', 'RB'];
    const m = bestMove(b, 'R')!;
    expect(wins(b, 'R')).toBe(!wins(m.board, 'B'));
  });
});

describe('perturbation level', () => {
  test('the Catalan coefficients kill the residual order by order', () => {
    expect(leading([1, 1, 2, 5])).toEqual({ a: 14, k: 4 });
    expect(leading([1, 1, 2, 4])).toEqual({ a: 1, k: 3 });
    expect(leading([1, 0, 0, 0]).k).toBe(1);
    expect(Math.abs(residual(CATALAN.slice(0, 4), 0.01))).toBeLessThan(2e-7);
  });
  test('iterating from below and from above brackets the root', () => {
    const e = 0.2, r = trueRoot(e);
    let lo = 1, hi = 2;
    for (let i = 0; i < 30; i++) { lo = refine(lo, e); hi = refine(hi, e); expect(lo).toBeLessThanOrEqual(r + 1e-12); expect(hi).toBeGreaterThanOrEqual(r - 1e-12); }
    expect(hi - lo).toBeLessThan(1e-4);
  });
});

import { orderRows } from './games';
describe('order-by-order guide', () => {
  test('the rows agree exactly at the Catalan coefficients and show the first mismatch otherwise', () => {
    expect(orderRows([1, 1, 2, 5]).every((o) => o.left === o.right)).toBe(true);
    expect(orderRows([1, 0, 0, 0])).toEqual([{ k: 1, left: 0, right: 1 }, { k: 2, left: 0, right: 0 }, { k: 3, left: 0, right: 0 }]);
    expect(orderRows([1, 1, 2, 4])[2]).toEqual({ k: 3, left: 4, right: 5 });
  });
});
