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

describe('lets with arguments (day 32)', () => {
  const written = `(game g (state a 3 b 7 :mod 10)
  (move m a (+ a (abs (- a b))) b (+ b (abs (- b a))))
  (won (= a b)))`;
  const withFn = `(game g (state a 3 b 7 :mod 10)
  (let (gap x y) (abs (- x y)))
  (move m a (+ a (gap a b)) b (+ b (gap b a)))
  (won (= a b)))`;
  it('stand for their body with the arguments put in', () => {
    const g1 = parseRuleGame(written), g2 = parseRuleGame(withFn);
    let s1 = g1.start, s2 = g2.start;
    for (let k = 0; k < 6; k++) { s1 = applyMove(g1, s1, 'm'); s2 = applyMove(g2, s2, 'm'); expect(s2).toEqual(s1); }
  });
  it('work in families, call each other and say what is wrong', () => {
    const g = parseRuleGame(`(game h (state p<k> k :for k 1 3)
  (let (sq x) (* x x))
  (let (dsq x y) (sq (- x y)))
  (move s<k> :for k 1 2 p<k> (dsq p<k> p<k+1>))
  (won (= p1 0)))`);
    expect(applyMove(g, g.start, 's1')).toEqual([1, 2, 3].map((v, i) => (i === 0 ? 1 : v)));
    expect(() => parseRuleGame(`(game h (state x 0) (let (f a) a) (move m x (f 1 2)) (won (= x 1)))`)).toThrow(/takes 1 argument/);
    expect(() => parseRuleGame(`(game h (state x 0) (let (f a) (f a)) (move m x (f 1)) (won (= x 1)))`)).toThrow(/too deeply/);
    expect(() => parseRuleGame(`(game h (state x 0) (let (abs a) a) (move m x 1) (won (= x 1)))`)).toThrow(/taken/);
  });
});

describe('function arguments inside built names (day 34)', () => {
  it('stay indexes: (cell p) reads the cell p points at, (cell 2) is b2', () => {
    const g = parseRuleGame(`(game h (state b<k> (* 10 k) :for k 1 3) (state p 3)
  (let (cell i) b<i>)
  (move m b1 (cell p) b2 (cell 3))
  (won (= b1 0)))`);
    expect(applyMove(g, g.start, 'm').slice(0, 3)).toEqual([30, 30, 30]);
    expect(() => parseRuleGame(`(game h (state b<k> 0 :for k 1 3) (state p 1) (let (cell i) b<i>) (move m b1 (cell (max p 1))) (won (= b1 1)))`)).toThrow(/number, a name/);
  });
  it('a plain name in a family form is declared once (day 50)', () => {
    expect(parseRuleGame(`(game h (state p 0 c<k> 0 :for k 1 3) (move m p 1) (won (= p 1)))`).names).toEqual(['p', 'c1', 'c2', 'c3']);
    expect(() => parseRuleGame(`(game h (state p 0) (state p 1) (move m p 1) (won (= p 1)))`)).toThrow(/named twice/);
  });
});

describe('names built from any expression (day 39)', () => {
  it('reads a name whose <...> holds another built name', () => {
    const src = `(game hop
 (state x<k> (mod k 4) :for k 0 9)
 (move j<k> :for k 0 9 x<k> x<(k+x<k>+1)%10> x<(k+x<k>+1)%10> x<k>)
 (won (= x0 x3 x6)))`;
    const g = parseRuleGame(src);
    const viaLet = parseRuleGame(`(game hop
 (state x<k> (mod k 4) :for k 0 9)
 (let g<k> (mod (+ k x<k> 1) 10) :for k 0 9)
 (move j<k> :for k 0 9 x<k> x<g<k>> x<g<k>> x<k>)
 (won (= x0 x3 x6)))`);
    let a = g.start.slice(), b = viaLet.start.slice();
    for (const m of [3, 7, 1, 1, 5, 0, 9]) {
      a = applyMove(g, a, `j${m}`); b = applyMove(viaLet, b, `j${m}`);
      expect(a).toEqual(b);
    }
  });
  it('nests a name that reads the position inside one that does', () => {
    const g = parseRuleGame('(game n (state x<k> k :for k 0 3) (state y 0) (move go y x<x<x<1>>>) (won (= y 9)))');
    expect(applyMove(g, g.start, 'go')).toEqual([0, 1, 2, 3, 1]);
  });
  it('lets a function take an arithmetic argument inside a built name', () => {
    const g = parseRuleGame('(game f (state b<k> (* k 10) :for k 0 8) (state p 2) (let (cell i) b<i>) (move go p (cell (mod (+ p 7) 9))) (won (= p 0)))');
    expect(applyMove(g, g.start, 'go').at(-1)).toBe(0);
    expect(applyMove(g, applyMove(g, g.start, 'go'), 'go').at(-1)).toBe(70);
    expect(() => parseRuleGame('(game f (state b<k> k :for k 0 8) (state p 2) (let (cell i) b<i>) (move go p (cell (max p 1))) (won (= p 0)))')).toThrow(/or \+ - \* mod/);
  });
});

describe('day 39 families', () => {
  it('an :each name may start a built name', () => {
    const g = parseRuleGame('(game e (state x<k> 0 :for k 1 2) (state y<k> 5 :for k 1 2) (move up<a> :each [a] [x] [y] a<1> (+ a<1> 1)) (won (= x1 3)))');
    expect(applyMove(g, g.start, 'upx')).toEqual([1, 0, 5, 5]);
    expect(applyMove(g, g.start, 'upy')).toEqual([0, 0, 6, 5]);
  });
  it('a :for bound may use an earlier variable of the same :for', () => {
    const g = parseRuleGame('(game t (state p<k> k :for k 1 4) (move f<a><b> :for a 1 4 b a 4 (for i a b p<i> p<a+b-i>)) (won (= p1 4)))');
    expect(g.moves.map((m) => m.name)).toEqual(['f11', 'f12', 'f13', 'f14', 'f22', 'f23', 'f24', 'f33', 'f34', 'f44']);
    expect(applyMove(g, g.start, 'f24')).toEqual([1, 4, 3, 2]);
  });
});

describe('function arguments in nested built names (day 49)', () => {
  it('fills an argument in every <...> part, not only the innermost', () => {
    const g = parseRuleGame('(game f (state x<k> (mod (* k 3) 10) :for k 0 9) (state y 0) (let (land i) x<(i+x<i>)%10>) (move go y (land 4)) (won (= y 1)))');
    // x4 = 2, so it reads x<(4+2)%10> = x6 = 8
    expect(applyMove(g, g.start, 'go').at(-1)).toBe(8);
  });
});

describe('two built names on one cell (day 45)', () => {
  it('writes them in order, the later one winning, so a swap with itself works', () => {
    const g = parseRuleGame('(game s (state p<k> k :for k 1 4) (state b 4) (move go<j> :for j 1 4 p<b> p<j> p<j> 8 b j) (won (= p1 8)))');
    expect(applyMove(g, g.start, 'go4')).toEqual([1, 2, 3, 8, 4]);
    expect(applyMove(g, g.start, 'go2')).toEqual([1, 8, 3, 2, 2]);
  });
});

describe('day 66: :dirs', () => {
  it(':dirs d W is the four neighbours on a grid W wide', () => {
    const a = parseRuleGame('(game g (state p 8 c<k> 1 :for k 0 20) (move m<d> :dirs d 7 p (+ p d)) (won (= p 0)))');
    const b = parseRuleGame('(game g (state p 8 c<k> 1 :for k 0 20) (move m<d> :each [d] [1] [-1] [7] [-7] p (+ p d)) (won (= p 0)))');
    expect(a.moves.map((m) => m.name)).toEqual(b.moves.map((m) => m.name));
    expect(a.moves.map((m) => applyMove(a, a.start, m.name)[0])).toEqual([9, 7, 15, 1]);
    expect(() => parseRuleGame('(game g (state p 8) (move m<d> :dirs d p (+ p d)) (won (= p 0)))')).toThrow(/:dirs takes a name and a grid width/);
  });
});
