import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { depthGFL, depthPython, depthScore, whyNot } from './depth';

const HANOI = `(game hanoi
  (state p<k> 0 :for k 1 4)
  (let t<a> (min k :for k 1 4 :where (= p<k> a) :else 5) :for a 0 2)
  (won (all (= p<k> 2) :for k 1 4))
  (move m<a><b> :for a 0 2 b 0 2 :where (!= a b) :if (< t<a> t<b>) p<t<a>> b))`;

const HANOI_PY = `MOVES = ['m01', 'm02', 'm10', 'm12', 'm20', 'm21']
def start(): return (0, 0, 0, 0)
def move(p, m):
    a, b = int(m[1]), int(m[2])
    on = [k for k in range(4) if p[k] == a]
    if not on: return p
    k = min(on)
    if any(p[j] == b for j in range(k)): return p
    q = list(p); q[k] = b; return tuple(q)
def won(p): return p == (2, 2, 2, 2)
`;

describe('depth', () => {
  it('measures the tower of Hanoi', () => {
    const d = depthGFL(HANOI);
    expect(d.positions).toBe(81);
    expect(d.shortest).toBe(15);
    expect(d.unused).toEqual([]);
    expect(d.wrongTurns).toBeGreaterThan(0.5);
    expect(whyNot(d)).toBeNull();
    expect(depthScore(d)).toBeCloseTo(15 / d.tokens);
  });

  it('measures GFL and Python the same way', () => {
    const dir = mkdtempSync(join(tmpdir(), 'depth-'));
    writeFileSync(join(dir, 'game.py'), HANOI_PY);
    const p = depthPython(join(dir, 'game.py'));
    const g = depthGFL(HANOI);
    expect(p.error).toBeUndefined();
    expect([p.positions, p.shortest, p.randomWins, p.offPath, p.wrongTurns]).toEqual([g.positions, g.shortest, g.randomWins, g.offPath, g.wrongTurns]);
  });

  it('does not count a corridor, even with the start in its middle', () => {
    // a chain 0..9 that needs both moves, like a Gray code
    const chain = (start: number) => depthGFL(`(game c (state n ${start}) (move a n (+ n (if (= (mod n 2) 0) 1 -1))) (move b n (max 0 (min 9 (+ n (if (= (mod n 2) 1) 1 -1))))) (won (= n 9)))`);
    const whole = chain(0);
    expect(whole.shortest).toBe(9);
    expect(whole.unused).toEqual([]);
    expect(whyNot(whole)).toMatch(/wrong turns/);
    const middle = chain(4);
    expect(middle.offPath).toBeGreaterThan(1 / 3); // the round-two test passed it
    expect(whyNot(middle, 2)).toBeNull();
    expect(whyNot(middle)).toMatch(/behind the start/);
  });

  it('stops at won positions and flags a move no shortest win uses', () => {
    const d = depthGFL('(game c (state n 0) (move u n (+ n 1)) (move z n n) (won (= n 5)))');
    expect(d.positions).toBe(6);
    expect(d.unused).toEqual(['z']);
  });
});

describe('the rules\' own expressions (day 23)', () => {
  it('let the skill learner say a strategy written into the moves', async () => {
    const { depthGFL } = await import('./depth');
    const src = `(game t
 (state p<k> 3 :for k 1 5)
 (move hit<k> :for k 1 5
   p<k> (if (= p<k> (max p<j> :for j 1 5)) (- p<k> 1) (min 3 (+ p<k> 2))))
 (won (not (any p<k> :for k 1 5))))`;
    const d = depthGFL(src);
    expect(d.skill!.bits).toBe(0);
  }, 60_000);
});

describe('positions no player can tell apart (day 25)', () => {
  it('count once, so a memorised table does not carry over to the tested half', async () => {
    const { depthGFL } = await import('./depth');
    // a modular inverse safe padded with a clock hand nothing reads (red team, day 25)
    const src = `(game inv
  (state x 2 y 0)
  (move k<k> :for k 2 100 x (mod (* x k) 101) y (mod (+ y 1) 12))
  (won (= x 1)))`;
    expect(depthGFL(src).skill!.bits).toBe(0);
  }, 60_000);
});

describe('the member of a move family whose own condition holds (day 38)', () => {
  it('lets the learner point at the button whose guard names the dial', async () => {
    const { depthGFL } = await import('./depth');
    // a smaller copy of the day-38 red-team lock: on dial j, button k works when the dial shows
    // 37k mod 64 (without the family's conditions as features this scored 5.36 bits)
    const src = `(game lock (state t<j> 0 :for j 1 2)
  (move m<j>x<k> :for j 1 2 k 0 63 t<j> (if (= t<j> (mod (* k 37) 64)) (+ t<j> 1) (min t<j> (mod k 3))))
  (won (= t1 t2 64)))`;
    expect(depthGFL(src).skill!.bits).toBe(0);
  }, 60_000);
});

describe('the commonest mistakes (day 41)', () => {
  it('counts every wrong tested position once', async () => {
    const { depthGFL } = await import('./depth');
    const d = depthGFL(`(game r (state p<k> k :for k 1 5) (move s<k> :for k 1 4 p<k> p<k+1> p<k+1> p<k>) (move t p1 p5 p5 p1) (won (< p1 p2 p3 p4 p5)) )`.replace('(state p<k> k', '(state p<k> (mod (* k 3) 5)'));
    const mix = d.skill!.mix!;
    expect(mix.top.reduce((a, t) => a + t.n, 0)).toBeLessThanOrEqual(mix.wrong);
    expect(mix.wrong).toBeLessThanOrEqual(mix.tested);
    if (mix.wrong) expect(mix.top[0].n).toBeGreaterThanOrEqual(mix.top.at(-1)!.n);
  }, 60_000);
});

describe('one move ahead (day 43)', () => {
  it('finds the button whose arithmetic 0/1 test scores, which no comparison feature sees', async () => {
    const { depthGFL } = await import('./depth');
    // a smaller copy of the day-43 red-team cipher lock: button k matches when the dial shows 17k mod 61
    const src = `(game lock (state d 0) (state h 0)
  (move p<k> :for k 0 60 d (mod (+ d k) 61) h (* (+ h 1) (pow 0 (abs (- d (mod (* 18 k) 61))))))
  (won (= h 6)))`;
    expect(depthGFL(src).skill!.bits).toBe(0);
  }, 120_000);
});

describe('one cell read through another (day 46)', () => {
  it('plays the hand-sorting game with a pointer, not a table', async () => {
    const { depthGFL } = await import('./depth');
    // day 45's red-team game on six cells: take j swaps the hand (cell 1) with the cell holding j
    const src = `(game hand (state p<k> (- 7 k) :for k 1 6)
  (move take<j> :for j 1 6 p1 j (for i 2 6 p<i> (if (= p<i> j) p1 p<i>)))
  (won (= [p<k> :for k 1 6] [4 6 1 5 3 2])))`;
    const s = depthGFL(src).skill!;
    expect(s.steps[0].gain).toBeGreaterThan(0.6);
  }, 120_000);
});

describe('rows, values and families (day 48)', () => {
  it('plays a queue of cards, sorted by sending the next card in order to the back, with a pointer', async () => {
    const { depthGFL } = await import('./depth');
    const src = `(game queue (state p<k> [4 2 6 1 5 3] :for k 1 6)
  (move m<k> :for k 1 5 (for i k 5 p<i> p<i+1>) p6 p<k>)
  (won (all (= p<k> k) :for k 1 6)))`;
    expect(depthGFL(src).skill!.bits).toBe(0);
  }, 120_000);
});

describe('progress toward the won position, and two moves ahead (day 49)', () => {
  it('reads a dial set by one move and used by the next', async () => {
    const { depthGFL } = await import('./depth');
    // a smaller copy of the day-49 red-team dial: set d, then go flips the lamps whose bit is set in d
    const src = `(game dial (state c<j> 1 :for j 0 3) (state d 0)
  (move b<k> :for k 0 15 d k)
  (move go (for j 0 3 c<j> (xor c<j> (mod (floor (/ d (pow 2 j))) 2))))
  (won (all (= c<j> 0) :for j 0 3)))`;
    expect(depthGFL(src).skill!.bits).toBe(0);
  }, 120_000);
});

describe('day 50: start values are free, and % in expressions', () => {
  it('counts every start value as one token toward the design limit', async () => {
    const { gflDesignText, gflRuleText } = await import('./report');
    const { lengthOf } = await import('./measure');
    const listed = '(game g (state t<k> [3 1 4 1 5 9 2 6] :for k 1 8) (move a<k> :for k 1 7 t<k> t<k+1> t<k+1> t<k>) (won (<= t<k> :for k 1 8)))';
    const made = '(game g (state t<k> (- 9 k) :for k 1 8) (move a<k> :for k 1 7 t<k> t<k+1> t<k+1> t<k>) (won (<= t<k> :for k 1 8)))';
    expect(lengthOf(gflDesignText(listed)).tokens).toBe(lengthOf(gflDesignText(made)).tokens);
    expect(lengthOf(gflRuleText(listed)).tokens).toBeGreaterThan(lengthOf(gflDesignText(listed)).tokens);
    expect(gflDesignText('(game g (state p 1 q 2 :mod 5) (move a p q) (won (= p 0)))')).toContain(':mod 5');
  });
  it('reads % in an expression as mod', async () => {
    const { applyMove, parseRuleGame } = await import('./lang');
    const g = parseRuleGame('(game g (state p 1) (move a p (% (+ p 6) 4)) (move b p 0) (won (= p 0)))');
    expect(applyMove(g, g.start, 'a')).toEqual([3]);
  });
});

describe('day 50: the split, plain names in a family, and why no win is reachable', () => {
  const game = (start: string) => `(game g (state p<k> ${start} :for k 0 5) (move f<n> :for n 1 5 (for i 0 n p<i> p<n-i>)) (won (all (= p<k> k) :for k 0 5)))`;
  it('scores the same game the same from any start with the same reachable positions', async () => {
    const { depthGFL } = await import('./depth');
    const a = depthGFL(game('[5 3 1 0 2 4]')), b = depthGFL(game('[2 0 4 5 1 3]'));
    expect(a.positions).toBe(b.positions);
    expect(a.skillSeeds).toEqual(b.skillSeeds);
  }, 120_000);
  it('declares a name that no loop variable changes once', async () => {
    const { parseRuleGame } = await import('./lang');
    const g = parseRuleGame('(game g (state m 0 p<k> 0 :for k 1 3) (move a m 1) (move b p1 1) (won (= m 1)))');
    expect(g.names).toEqual(['m', 'p1', 'p2', 'p3']);
  });
  it('says what every reachable position keeps when no win can be reached', async () => {
    const { depthGFL, whyNot } = await import('./depth');
    const d = depthGFL('(game u (state p<k> [1 0 2 3 4] :for k 0 4) (move r p0 p1 p1 p2 p2 p0) (move q p2 p3 p3 p4 p4 p2) (won (all (= p<k> k) :for k 0 4)))');
    expect(whyNot(d, 9)).toContain('keeps the order odd');
  }, 60_000);
});

describe('one line per split (day 51)', () => {
  it('shows each split, its cut and which one is the score', async () => {
    const { splitLines } = await import('./depth');
    const steps = (g6: number) => [{ depth: 4, gain: 0.2, splits: 15 }, { depth: 6, gain: g6, splits: 50 }, { depth: 8, gain: 0.4, splits: 150 }];
    const lines = splitLines([{ bits: 7.2, steps: steps(0.3) }, { bits: 5.7, steps: steps(0.37) }, { bits: 7.1, steps: steps(0.35) }]);
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('cut at depth 6');
    expect(lines[2]).toContain('<- the score');
    expect(lines[0]).toContain('6: 75%');
  });
});

describe('runs of empty cells, and the parity of what a move fixes (day 52)', () => {
  it('points at the bead just after the widest empty stretch of a ring', async () => {
    const { depthGFL } = await import('./depth');
    const src = `(game sweep (state l<k> [1 0 1 0 0 1 0 0 0 1 0 0] :for k 0 11 :mod 4)
  (move b<k> :for k 0 11 l<k> 0 l<(k+1)%12> (+ l<k> l<(k+1)%12>))
  (won (not (any l<k> :for k 0 11))))`;
    expect(depthGFL(src).skill!.bits).toBeLessThanOrEqual(1);
  }, 120_000);
});

describe('--split shows another split in full (day 54)', () => {
  it('keeps every split\'s bits and puts the chosen one in skill', async () => {
    const { depthGFL, depthSettings, splitOrder } = await import('./depth');
    expect(splitOrder(5, 3)).toEqual([3, 1, 2, 4, 5]);
    const src = '(game g (state p<k> [3 1 4 0 2] :for k 0 4) (move f<n> :for n 1 4 (for i 0 n p<i> p<n-i>)) (won (all (= p<k> k) :for k 0 4)))';
    const was = { ...depthSettings };
    try {
      depthSettings.seeds = 3; depthSettings.split = 1;
      const a = depthGFL(src);
      depthSettings.split = 3;
      const b = depthGFL(src);
      expect(b.skillSeeds).toEqual(a.skillSeeds);
      expect(b.skill!.bits).toBe(a.skillSeeds![2]);
    } finally { Object.assign(depthSettings, was); }
  }, 120_000);
});

describe('day 57: the price of one expression', () => {
  it('counts an expression with layout removed, as the design limit does', async () => {
    const { exprText } = await import('./report');
    const { lengthOf } = await import('./measure');
    expect(exprText('(all  (not (in d<j> d<k> b))\n  :for j 1 (- k 1))')).toBe('(all(not(in d<j> d<k> b)):for j 1(- k 1))');
    expect(lengthOf(exprText('(+ a b)')).tokens).toBeLessThan(lengthOf(exprText('(+ a (* b c))')).tokens);
  });
});

describe('day 60: rules rule checks a strategy over every position', () => {
  it('a perfect rule passes everywhere, a wrong one is caught with its positions', async () => {
    const { checkRule } = await import('./rulecheck');
    // lamps on a line: button k flips lamps k and k+1; the rule "press the button of the first lit lamp" is perfect
    const game = '(game lamps (state l<k> [1 0 1 1 0] :for k 1 5) (move b<k> :for k 1 4 l<k> (- 1 l<k>) l<k+1> (- 1 l<k+1>)) (won (= 0 (sum l<k> :for k 1 4))))';
    const good = checkRule(game, '(- f 1)', ['(let f (min k :for k 1 4 :where (= l<k> 1) :else 1))']);
    expect(good.error).toBeUndefined();
    expect(good.positions).toBeGreaterThan(0);
    expect(good.right).toBe(good.positions);
    expect(good.order).toEqual(['b1', 'b2', 'b3', 'b4']);
    // a rule that cannot be evaluated somewhere is wrong there, with the reason, not an error for the whole check
    const empty = checkRule(game, '(- (min k :for k 1 4 :where (= l<k> 1)) 1)');
    expect(empty.error).toBeUndefined();
    expect(empty.right).toBe(empty.positions);
    const never = checkRule(game, '(min k :for k 1 4 :where (= l<k> 7))');
    expect(never.right).toBe(0);
    expect(never.wrong[0].chose).toContain('no value');
    const bad = checkRule(game, '0');
    expect(bad.right).toBeLessThan(bad.positions);
    expect(bad.wrong.length).toBeGreaterThan(0);
  });
});
