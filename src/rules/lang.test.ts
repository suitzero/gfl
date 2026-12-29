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

  it('reports mistakes in the rules', () => {
    expect(() => parseRuleGame('(game g (state a 0) (move m b 1))')).toThrow(RuleError);
    expect(() => parseRuleGame('(game g (state a 0) (let x y) (let y x) (move m a x))')).toThrow(/depends on itself/);
    expect(() => parseRuleGame('(game g (state a 0) (move m a 1 a 2))')).toThrow(/twice/);
  });
});
