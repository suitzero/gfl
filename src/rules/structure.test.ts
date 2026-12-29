import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyMove, parseRuleGame } from './lang';
import { analyzeLabels, analyzeShifts, labelAnswers, shiftAnswers, wonPosition } from './structure';
import { askReach, askSame, askShortest, winningMoves } from './ask';
import { findGame } from './catalog';
import { toolScore } from './report';
import { explore, same } from './ask';

const day = (d: number, id: string) => readFileSync(`bench/rules-2026-12-29/day${d}/${id}-gfl/game.gfl`, 'utf8');

describe('structure of moves', () => {
  it('proves the big games\' answers from the agents\' own rules', () => {
    for (const id of ['lights9', 'ring8', 'cups12']) {
      const s = toolScore(findGame(id)!, day(3, id), id === 'cups12' ? 300_000 : 20_000);
      expect(s.proved).toBe(s.asked);
    }
    const slide = toolScore(findGame('slide15')!, day(3, 'slide15'), 20_000);
    expect(slide.proved).toBe(slide.asked - 1); // shortest needs a guide
  }, 60_000);

  it('agrees with brute force on every small game', () => {
    for (const id of ['shell', 'lights', 'hanoi', 'slide', 'vend', 'robot', 'dial']) {
      const s = toolScore(findGame(id)!, day(2, id));
      expect(s.right).toBe(s.asked);
    }
  }, 60_000);

  it('finds the parity of the sliding puzzle and the lock\'s alternating sum', () => {
    const slide = parseRuleGame(day(3, 'slide15'));
    const target = 't1=1 t2=2 t3=3 t4=4 t5=5 t6=6 t7=7 t8=8 t9=9 t10=10 t11=11 t12=12 t13=13 t14=15 t15=14 t16=0';
    const r = askReach(slide, target, undefined, 1000);
    expect(r.value).toBe(false);
    expect(r.how).toMatch(/parity/);
    const ring = parseRuleGame(day(3, 'ring8'));
    const q = askReach(ring, 'w1=1 w2=0 w3=0 w4=0 w5=0 w6=0 w7=0 w8=0', undefined, 1000);
    expect(q.value).toBe(false);
    expect(q.how).toMatch(/mod 12 is kept by every move/);
    expect(askShortest(ring, 1000).value!.length).toBe(28);
  });

  it('label answers match search on a small groupoid, where moves are not bijections', () => {
    const g = parseRuleGame(day(2, 'slide'));
    const a = analyzeLabels(g);
    expect(a.kind).toBe('labels');
    if (a.kind !== 'labels') return;
    expect(a.returns).toBe(true);
    expect(labelAnswers(g, a).reachable).toBe(360n);
    const states = explore(g).states;
    for (const [u, v] of [[['u', 'd'], []], [['l', 'l', 'l'], ['l', 'l']], [['u', 'l', 'd', 'r'], ['l', 'u', 'r', 'd']]] as [string[], string[]][]) {
      expect(askSame(g, [[u, v]], 10)[0].value).toBe(same(g, u, v, states).same);
    }
  });

  it('day 4 verification: start lists, neighbours by :each, positions as expressions, winning without recursion', () => {
    const g = parseRuleGame(`(game l
      (state c<r><k> [1 0 0 1  0 1 1 0  0 0 0 0  1 0 0 1] :for r 1 4 k 1 4)
      (move t<r><k> :for r 1 4 k 1 4
        (for :each [i j] [r k] [(+ r 1) k] [(- r 1) k] [r (+ k 1)] [r (- k 1)] :where (and (>= i 1) (<= i 4) (>= j 1) (<= j 4)) c<i><j> (- 1 c<i><j>)))
      (won (all (= c<r><k> 0) :for r 1 4 k 1 4)))`);
    expect(g.start).toEqual([1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
    expect(applyMove(g, g.start, 't11').slice(0, 5)).toEqual([0, 1, 0, 1, 1]);
    expect(analyzeShifts(g).kind).toBe('shifts');
    const cups = parseRuleGame(day(4, 'cups12'));
    expect(askReach(cups, '(= [p<k> :for k 1 12] [12 11 10 9 8 7 6 5 4 3 2 1])', ['r', 'q'], 1000).value).toBe(false);
    expect(askReach(cups, '(= [p<k> :for k 1 12] [12 11 10 9 8 7 6 5 4 3 2 1])', undefined, 1000).value).toBe(true);
    expect(winningMoves(parseRuleGame(day(4, 'topspin')), 1000)).toBe(null);
  });

  it('refuses structure it cannot prove', () => {
    const ordered = parseRuleGame('(game g (state a 1 b 2) (move m :if (< a b) a b b a))');
    expect(analyzeLabels(ordered).kind).toBe('none');
    const guarded = parseRuleGame('(game g (state a 0) (move m :if (< a 3) a (mod (+ a 1) 6)))');
    expect(analyzeShifts(guarded).kind).toBe('none');
    const mixed = parseRuleGame('(game g (state a 0) (move m a (mod (+ a 1) 6)) (move n a (mod (+ a 1) 4)))');
    expect(analyzeShifts(mixed).kind).toBe('none');
  });

  it('shift answers agree with brute force on random small locks', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const n = 3 + (seed % 2), m = 4 + (seed % 3);
      const moves = Array.from({ length: n }, (_, i) => `(move a${i} ${[i, (i + seed) % n].filter((x, k, arr) => arr.indexOf(x) === k).map((j) => `w${j} (mod (+ w${j} ${1 + ((i + j) % 2)}) ${m})`).join(' ')})`).join(' ');
      const src = `(game r (state w<k> 0 :for k 0 ${n - 1}) ${moves} (won (= [${Array.from({ length: n }, (_, k) => `w${k}`).join(' ')}] [${Array.from({ length: n }, (_, k) => (k * seed) % m).join(' ')}])))`;
      const g = parseRuleGame(src);
      const a = analyzeShifts(g);
      expect(a.kind).toBe('shifts');
      if (a.kind !== 'shifts') continue;
      const states = explore(g).states;
      const sa = shiftAnswers(g, a);
      expect(sa.reachable).toBe(BigInt(states.length));
      const goal = wonPosition(g)!;
      const sh = sa.shortest(goal);
      const reach = states.some((s) => s.join() === goal.join());
      if (!reach) expect(sh).toBe('unreachable');
      else expect(sh !== 'unreachable' && sh !== null && sh.length).toBe(bfsDepth(g, goal));
    }
  });
});

function bfsDepth(g: ReturnType<typeof parseRuleGame>, goal: number[]): number {
  const seen = new Map([[g.start.join(), 0]]);
  const q = [g.start];
  for (let i = 0; i < q.length; i++) {
    const d = seen.get(q[i].join())!;
    if (q[i].join() === goal.join()) return d;
    for (const m of g.moves) {
      const t = applyMove(g, q[i], m.name);
      if (!seen.has(t.join())) { seen.set(t.join(), d + 1); q.push(t); }
    }
  }
  return -1;
}
