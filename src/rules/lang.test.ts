import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyMove, parseRuleGame, valueOf, RuleError } from './lang';
import { checkLaws, explore, isWon, same, shortest, winningMoves } from './ask';
import { gameById } from './games';
import { checkRuleGame } from './judge';

const HANOI = `(game hanoi
  (state d1 1 d2 1 d3 1)
  (let top<p> (cond (= d1 p) 1 (= d2 p) 2 (= d3 p) 3 9) :for p 1 3)
  (move m<a><b> :for a 1 3 b 1 3 :where (!= a b)
     :if (< top<a> top<b>)
     (for d 1 3 d<d> (if (= top<a> d) b d<d>)))
  (won (= d1 d2 d3 3))
  (law undo (m12 m21) ())
  (law twice (m12 m12) (m12)))`;

describe('rule-game language', () => {
  it('expands families of moves and lets, and moves all at once', () => {
    const g = parseRuleGame(HANOI);
    expect(g.moves.map((m) => m.name)).toEqual(['m12', 'm13', 'm21', 'm23', 'm31', 'm32']);
    expect(g.lets).toEqual(['top1', 'top2', 'top3', 'won']);
    const swap = parseRuleGame('(game s (state a 1 b 2) (move x a b b a))');
    expect(applyMove(swap, swap.start, 'x')).toEqual([2, 1]);
  });

  it('answers the designer questions by brute force', () => {
    const g = parseRuleGame(HANOI);
    expect(shortest(g, isWon(g))!.length).toBe(7);
    expect(explore(g).states.length).toBe(27);
    const laws = checkLaws(g);
    expect(laws.map((l) => l.holds)).toEqual([false, true]);
    expect(laws[0].counter).toBeDefined();
    expect(same(g, ['m12', 'm23'], ['m13'], explore(g).states).same).toBe(false);
  });

  it('a guard that fails changes nothing, and won never lags', () => {
    const g = parseRuleGame(HANOI);
    let s = g.start;
    for (const m of 'm13 m12 m32 m13 m21 m23'.split(' ')) s = applyMove(g, s, m);
    expect(valueOf(g, s, 'won')).toBe(0);
    s = applyMove(g, s, 'm13');
    expect(valueOf(g, s, 'won')).toBe(1);
    expect(applyMove(g, g.start, 'm21')).toEqual(g.start);
  });

  it('finds a winning first move in nim', () => {
    const src = readFileSync('bench/rules-2026-12-29/day2/nim-gfl/game.gfl', 'utf8');
    expect(winningMoves(parseRuleGame(src))).toEqual(['a2']);
  });

  it('grades the day-two games against the references', () => {
    for (const id of ['shell', 'lights', 'hanoi', 'slide', 'nim', 'vend', 'robot', 'dial']) {
      const src = readFileSync(`bench/rules-2026-12-29/day2/${id}-gfl/game.gfl`, 'utf8');
      expect(checkRuleGame(gameById(id)!, src).ok).toBe(true);
    }
  });

  it('reductions, tuples, :each and computed names (day 3)', () => {
    const slide = parseRuleGame(`(game slide
      (state t1 4 t2 1 t3 3 t4 0 t5 2 t6 5)
      (let b (sum (* k (= t<k> 0)) :for k 1 6))
      (move <m> :each [m dk ok] [u -3 (> b 3)] [d 3 (<= b 3)] [l -1 (!= (mod b 3) 1)] [r 1 (!= (mod b 3) 0)]
         :if ok  t<b> t<b+dk>  t<b+dk> 0)
      (won (= [t1 t2 t3 t4 t5 t6] [1 2 3 4 5 0])))`);
    expect(checkRuleGame(gameById('slide')!, slide.source).ok).toBe(true);
    expect(shortest(slide, isWon(slide))!.moves).toEqual(['u', 'r', 'd', 'r']);
    const hanoi = parseRuleGame(`(game hanoi
      (state d<i> 1 :for i 1 3)
      (let top<p> (min i :for i 1 3 :where (= d<i> p) :else 4) :for p 1 3)
      (move m<a><b> :for a 1 3 b 1 3 :where (!= a b) :if (< top<a> top<b>) d<top<a>> b)
      (won (all (= d<i> 3) :for i 1 3)))`);
    expect(checkRuleGame(gameById('hanoi')!, hanoi.source).ok).toBe(true);
    const nim = parseRuleGame(`(game nim
      (state x 3 y 4 z 5 turn 1 winner 0)
      (move <h><k> :each [h s n] [a x 3] [b y 4] [c z 5] :for k 1 5 :where (<= k n)
         :if (and (= winner 0) (>= s k)) s (- s k) turn (- 3 turn) winner (if (= (+ x y z) k) turn 0))
      (won (!= winner 0)))`);
    expect(winningMoves(nim)).toEqual(['a2']);
    const t = parseRuleGame('(game t (state x 1 y 0) (let w (in [x y] [1 0] [3 1])) (let a (at x 10 20 30)) (move m x 3 y 1))');
    expect([valueOf(t, t.start, 'w'), valueOf(t, t.start, 'a')]).toEqual([1, 20]);
    expect(() => valueOf(t, applyMove(t, t.start, 'm'), 'a')).toThrow(/out of range/);
  });

  it('reports mistakes in the rules', () => {
    expect(() => parseRuleGame('(game g (state a 0) (move m b 1))')).toThrow(RuleError);
    expect(() => parseRuleGame('(game g (state a 0) (let x y) (let y x) (move m a x))')).toThrow(/depends on itself/);
    expect(() => parseRuleGame('(game g (state a 0) (move m a 1 a 2))')).toThrow(/twice/);
  });
});

describe('inner for bounds (day 20)', () => {
  it('may be expressions of the outer loop variables', () => {
    const g = parseRuleGame('(game g (state c<k> 0 :for k 1 4) (move a<k> :for k 1 4 (for j k (min 4 (+ k 1)) c<j> (+ c<j> 1))))');
    expect(applyMove(g, g.start, 'a2')).toEqual([0, 1, 1, 0]);
    expect(applyMove(g, g.start, 'a4')).toEqual([0, 0, 0, 1]);
  });
  it('say which bound is not a number', () => {
    expect(() => parseRuleGame('(game g (state c<k> 0 :for k 1 4) (move a<k> :for k 1 4 (for j k (+ q 1) c<j> 1)))')).toThrow(/the bound \(\+ q 1\) is not a number/);
  });
});
