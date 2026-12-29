import { describe, expect, it } from 'vitest';
import { HIDDEN_GAMES, traces, TRAIN } from './hidden';
import { checkGFL, moveRuns } from './judge';
import { parseRuleGame } from './lang';
import { expandMoves, gaps, shortMoves } from './gaps';

// Rules the day-5 agents wrote from traces and probes alone (comments removed).
const AGENT_RULES: Record<string, string> = {
  'h-a': '(game a (state x 0 y 0 :mod 5) (move a x (+ x 1)) (move b y (+ y x)))',
  'h-b': '(game b (state floor 0 door 0) (move u :if (not door) floor (min 4 (+ floor 1))) (move d :if (not door) floor (max 0 (- floor 1))) (move o door (- 1 door)))',
  'h-c': '(game c (state b<k> [1 0 0 1 0] :for k 1 5) (move p<k> :for k 1 5 b<k> (not b<k>) b<k%5+1> (not b<k%5+1>)))',
  'h-d': '(game d (state q1 1 q2 2 q3 3 q4 4) (move s q2 q3 q3 q2) (move c q1 q2 q2 q3 q3 q4 q4 q1))',
  'h-e': '(game e (state v 0 :mod 27) (let d1 (mod v 3) d2 (mod (floor (/ v 3)) 3) d3 (floor (/ v 9))) (move i v (+ v 1)) (move j v (+ v 4)))',
  'h-f': '(game f (state pos 0 d 1) (move f pos (max 0 (min 4 (+ pos d)))) (move t d (- d)))',
  'h-g': '(game g (state level 0) (move u level (min 15 (+ level 1))) (move d level (max 0 (- level 1))))',
  'h-h': '(game h (state a 0 b 0 c 0 open 0 :mod 4) (move <m> :each [m k w] [x a 29] [y b 26] [z c 14] k (+ k 1) open (max open (= (+ a (* 4 b) (* 16 c)) w))))',
  'h-i': '(game i (state lamp 0 c 0 :mod 3) (move k lamp (xor lamp (< c 2)) c (+ c 1)) (move w c 0))',
  'h-j': '(game j (state x 0 y 0) (move n y (+ y (and (< y 5) (!= [x y] [4 2])))) (move s y (- y (and y (!= [x y] [4 4])))) (move e x (+ x (and (< x 5) (!= [x y] [3 3])))) (move w x (- x (and x (!= [x y] [5 3])))))',
  'h-k': '(game k (state n 0 :mod 12) (move i n (+ n 1)) (move r n 0))',
  'h-l': '(game l (state x 0 :mod 7) (state y 0 :mod 3) (move a x (+ x y) y (+ y 1)) (move b y (+ y 1)))',
};

describe('hidden games', () => {
  it('grades on 100 runs of 200 moves', () => {
    const runs = moveRuns(HIDDEN_GAMES[0]);
    expect(runs.length).toBe(100);
    expect(runs[0].length).toBe(200);
  });

  for (const g of HIDDEN_GAMES) {
    it(`${g.id}: the agents' rules match every held-out move`, () => {
      const r = checkGFL(g, AGENT_RULES[g.id], null);
      expect(r.error).toBeUndefined();
      expect(r.matched).toBe(r.steps);
    });
  }

  it('round two hides part of each game from the training traces', () => {
    const seen = (id: string) => new Set(traces(HIDDEN_GAMES.find((g) => g.id === id)!, TRAIN.runs, TRAIN.length, TRAIN.seed).flatMap((t) => t.observed.map((o) => o.join(','))));
    expect(seen('h-g').has('15')).toBe(false);
    expect(seen('h-h').has('2,3,1,0')).toBe(false);
    expect(seen('h-k').has('11')).toBe(false);
  });
});

describe('gaps', () => {
  it('reads repeats and groups in a probe', () => {
    expect(expandMoves('a^3,b', ['a', 'b']).join('')).toBe('aaab');
    expect(expandMoves('(a b)^2 a', ['a', 'b']).join('')).toBe('ababa');
    expect(() => expandMoves('c', ['a', 'b'])).toThrow(/Not a move/);
    expect(shortMoves(['a', 'a', 'a', 'b'])).toBe('a^3,b');
  });

  it('finds the pairs the traces never tried, and a probe that tries them', () => {
    const g = HIDDEN_GAMES.find((h) => h.id === 'h-g')!;
    const train = traces(g, TRAIN.runs, TRAIN.length, TRAIN.seed).map((t) => t.moves);
    const r = gaps(parseRuleGame(AGENT_RULES['h-g']), train);
    expect(r.positions).toBe(16);
    expect(r.tried).toBeLessThan(r.pairs);
    expect(r.untried.some((u) => u.position[0] === 15)).toBe(true);
    expect(r.probe.moves.length).toBeLessThanOrEqual(30);
    const after = gaps(parseRuleGame(AGENT_RULES['h-g']), [...train, r.probe.moves]);
    expect(after.tried).toBe(r.tried + r.probe.covers);
  });

  it('says when the rules set no bound', () => {
    const r = gaps(parseRuleGame('(game t (state n 0) (move u n (+ n 1)) (move d n (max 0 (- n 1))))'), [['u', 'd']], 50);
    expect(r.truncated).toBe(true);
  });
});
