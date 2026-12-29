import { describe, expect, it } from 'vitest';
import { bruteAnswers as answers } from './games';
import { BIG_GAMES, cupsGame, lightsGame, ringLock, slideGame } from './big';

const w = (s: string) => (s.trim() ? s.trim().split(/\s+/) : []);

describe('structural answers agree with brute force on small sizes', () => {
  it('lights out over two values', () => {
    for (const n of [3, 4]) {
      const g = lightsGame(n, 'l', w('t12 t23 t22'), [[w('t11 t11'), []], [w('t11 t12'), w('t12 t11')], [w('t11'), w('t22')], [w('t11 t13 t31 t33'), []]], Array.from({ length: n * n }, (_, k) => (k === 0 ? 1 : 0)));
      expect(g.solve()).toEqual(answers(g));
    }
  });
  it('sliding puzzle: parity, shortest and moves that only depend on the blank', () => {
    const g = slideGame(3, 2, 's', 5, 14, [[w('u d'), []], [w('l l l'), w('l l')], [w('r l r l'), w('r l')], [w('u u'), w('u')]], [2, 1, 3, 4, 5, 0]);
    expect(g.solve()).toEqual(answers(g));
    const g2 = slideGame(3, 3, 's9', 9, 30, [[w('u d'), []], [w('l l l'), w('l l')]], [1, 2, 3, 4, 5, 6, 8, 7, 0]);
    expect(g2.solve()).toEqual(answers(g2));
  });
  it('ring lock: one free count per solution', () => {
    for (const [n, m] of [[4, 6], [5, 6], [6, 4]]) {
      const g = ringLock(n, m, 'r', [1, 2, 3, ...Array(n - 3).fill(0)], [[w('a1 a2'), w('a2 a1')], [w('a1 a3'), w('a2 a4')], [w('a1 a1'), w('a2')]], [1, ...Array(n - 1).fill(0)]);
      expect(g.solve()).toEqual(answers(g));
    }
  });
  it('cups: search from both ends and permutations compared', () => {
    const g = cupsGame(5, 'c', 4, 9, [[w('s s'), []], [w('r q'), []], [w('s r'), w('r s')], [w('s r s r s r s r s r'), []]], { target: [5, 4, 3, 2, 1], moves: ['r', 'q'] });
    expect(g.solve()).toEqual(answers(g));
    const g2 = cupsGame(5, 'c', 4, 9, [[w('s s'), []]], { target: [2, 1, 3, 4, 5], moves: ['s'] });
    expect(g2.solve().canReach).toBe(answers(g2).canReach);
  });
  it('the big games have far too many positions to search', () => {
    for (const g of BIG_GAMES) expect(g.solve().reachable).toBeGreaterThan(3e7);
  });
});
