import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answers, GAMES, gameById } from './games';
import { checkCart, checkPython, scoreAnswers } from './judge';

const bench = (dir: string, f: string) => readFileSync(`bench/rules-2026-12-29/day1/${dir}/${f}`, 'utf8');

describe('rule games', () => {
  it('works out the designer answers by brute force', () => {
    const a = answers(gameById('hanoi')!);
    expect(a.shortest).toBe(7);
    expect(a.reachable).toBe(27);
    expect(answers(gameById('slide')!).reachable).toBe(360);
    expect(answers(gameById('dial')!).canReach).toBe(false);
    expect(answers(gameById('nim')!).winningMoves).toEqual(['a2']);
  });

  it('every game has a win and every pair names real moves', () => {
    for (const g of GAMES) {
      expect(answers(g).shortest).toBeGreaterThan(0);
      for (const [u, v] of g.pairs) for (const m of [...u, ...v]) expect(g.moves).toContain(m);
    }
  });

  it('grades the day-one carts and Python modules', () => {
    for (const id of ['shell', 'hanoi', 'dial']) {
      const g = gameById(id)!;
      const sim = checkCart(g, bench(`${id}-gfl`, 'game.gfl'), JSON.parse(bench(`${id}-gfl`, 'moves.json')));
      expect(sim.ok).toBe(true);
      expect(checkPython(g, `bench/rules-2026-12-29/day1/${id}-py/game.py`).ok).toBe(true);
    }
  });

  it('catches a cart that gets a rule wrong, and scores answers', () => {
    const g = gameById('shell')!;
    const wrong = '(state p1 1 p2 2 p3 3 won 0)\n(step p1 (if L p2 p1) p2 (if L p1 p2))\n(sphere)';
    const r = checkCart(g, wrong, { a: ['L'], b: ['R'] });
    expect(r.ok).toBe(false);
    expect(r.first).toContain('after');
    const s = scoreAnswers(g, { shortest: 3, reachable: 5 });
    expect(s.marks.shortest).toBe(true);
    expect(s.marks.reachable).toBe(false);
    expect(s.marks.canReach).toBe(null);
  });
});
