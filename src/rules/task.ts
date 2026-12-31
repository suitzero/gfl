/** The task sheet an agent gets for one game, in GFL or in Python. */
import type { Game } from './games';
import { RULE_OPERATORS, RULE_REDUCTIONS } from './lang';

export function questions(g: Game): string {
  const lines = [
    `1. shortest: the fewest moves that take the start position to a won position${g.winningMove ? ' (here: to the end of the game, whoever wins)' : ''}.`,
    `2. reachable: how many different positions (different observed values) can be reached from the start, the start included (an exact whole number; write it as a JSON string if it is too big for a JSON number to hold exactly).`,
    `3. same: for each pair below, true if the two move sequences always end in the same position from every position reachable from the start, else false. ("-" is the empty sequence.)`,
    ...g.pairs.map(([u, v], i) => `   ${i + 1}. ${u.join(' ') || '-'}   vs   ${v.join(' ') || '-'}`),
    `4. canReach: can the position ${g.observe.map((n, k) => `${n}=${g.reach.target[k]}`).join(' ')} be reached from the start${g.reach.moves ? ` using only the moves ${g.reach.moves.join(' ')}` : ''}? true or false.`,
  ];
  if (g.winningMove) lines.push(`5. winningMove: a first move for player 1 after which player 1 wins whatever player 2 does (one move name).`);
  return lines.join('\n');
}

const answerShape = (g: Game) =>
  `{"shortest": 0, "reachable": 0, "same": [${g.pairs.map(() => 'false').join(', ')}], "canReach": false${g.winningMove ? ', "winningMove": "..."' : ''}}`;

export function taskSheet(g: Game, lang: 'gfl' | 'py' | 'game', cli: string): string {
  const common = `# ${g.title}

${g.text}

Moves: ${g.moves.join(' ')}
Observed: ${g.observe.join(' ')}

## Questions a game designer asks

${questions(g)}

Write your answers to answers.json in this folder, in this shape (replace the values):
${answerShape(g)}
Leave out (or set to null) any answer you could not work out; a wrong answer and a missing one both score zero, so do not guess blindly.

Also write friction.md: a short list of every place where the language got in the way, where you repeated yourself, or where you wanted something the language does not have. One line each, concrete (what you were trying to say, what you had to write instead).`;
  if (lang === 'game') return `${common}\n\n${gameGuide(g, cli)}`;
  if (lang === 'py') {
    return `${common}

## Write the game in Python

Write game.py in this folder with four functions:
  start()            -> a state (any Python value you like)
  move(state, name)  -> the next state; name is one of the moves above
  observe(state)     -> a dict from each observed name to a number
  won(state)         -> True or False
Keep game.py to the rules of the game; put any code you use to answer the questions in other files.
Check it with: python3 -c "import game; s = game.start(); print(game.observe(game.move(s, '${g.moves[0]}')))"
You may use Python freely to work out the answers.`;
  }
  return `${common}

## Write the game in GFL

Write it as a GFL cart, game.gfl in this folder. A cart is a GFL program with two forms in front:

  (state x 0 v .03)                          ; names and starting values
  (step x (+ x v)                            ; each name's next value, from the current values
        v (if (> (abs (+ x v)) .9) (- v) v))
  (sphere :radius .1 :center [x 0 0])        ; then any picture in plain GFL (the state names read as numbers)

- Each frame, step computes all next values from the current ones at the same time (the order of rules never matters); a name without a rule keeps its value.
- Inside step: the buttons L R U D A are 1 while held, 0 otherwise; f is the frame number; numbers; pi; the operators + - * / mod min max sin cos tan abs sqrt floor, and (if c a b) (< a b) (> a b) (<= a b) (>= a b) (= a b) (and ...) (or ...) (not a). Comparisons give 1 or 0; if takes a when c is not 0.
- The picture is required but is not graded; a single (sphere) will do.

A move is one frame with some buttons held. Write moves.json in this folder giving, for every move, the list of buttons held during that frame, for example {"${g.moves[0]}": ["L"]}. Every move needs a different, non-empty set of buttons.
The cart must have a state named for each observed value (${g.observe.join(' ')}) and a state named won that is 1 when the game is won and 0 otherwise. After each move, these names must hold the right values.

Try your cart with:
  node ${cli} rules run game.gfl --table moves.json --moves ${g.moves.slice(0, 3).join(',')}
which prints every state name after each move, and grade the simulation (not the answers) with:
  node ${cli} rules sim ${g.id} game.gfl --table moves.json

Work the way a GFL user would: use GFL and the gfl command only. Do not write or run Python, JavaScript or any other language, and do not compute the answers with another tool. Where GFL cannot do what you need, work out what you can by reasoning, say so in friction.md, and leave out answers you cannot get.`;
}

/** How to write a (game ...) form, for agents. */
function gameGuide(g: Game, cli: string): string {
  return `## Write the game in GFL

Write it as a GFL rule game, game.gfl in this folder: one (game name ...) form.

  (game coins
    (state c<k> 0 :for k 1 5)                       ; a family of state names c1 ... c5, all 0
    (let heads (+ c1 c2 c3 c4 c5))                  ; a derived name
    (move flip<k> :for k 1 4                        ; a family of four moves flip1 ... flip4
       c<k> (- 1 c<k>) c<k+1> (- 1 c<k+1>))         ; assignments, all at once
    (move shift :if (= c1 0)                        ; guard: if it is 0 the move does nothing
       (for k 1 4 c<k> c<k+1>) c5 0)                ; repeated assignments
    (won (= heads 4))                               ; won is a let
    (law undo (flip1 flip1) ()))                    ; a claim: these always end the same

- (state name value ...) declares the position. (let name expr ...) names a value computed from the current position whenever it is read; lets can use other lets. (won expr) is (let won expr). (let (name a b) expr) defines a function: (name x y) anywhere stands for expr with x and y put in for a and b, as in (let (gap a b) (abs (- a b))). Inside a built name an argument is an index: with (let (cell i) b<i>), (cell p) is the cell p points at.
- (move name [:if guard] name expr ...) is a named move. Its assignments are all computed from the position before the move and happen at once, so (move a p1 p2 p2 p1) swaps two values. A name it does not assign keeps its value. If the guard is 0 the move does nothing.
- Families: :for v low high ... (inclusive, several variables allowed; a bound may be an expression of numbers, like (* 2 9), or of the variables before it: :for a 1 6 b a 6) repeats a state, let, move or law for every value; :where cond keeps only the members where cond is not 0. A name with <...> is built from loop variables, with + - * allowed inside: c<r><c>, t<k+3>. Inside a move, (for v low high ... [:where cond] name expr ...) repeats assignments. Loop variables read as numbers anywhere in the form.
- Operators: ${RULE_OPERATORS.filter((o) => !/^[<>=!]|^(not|xor)$/.test(o)).join(' ')} (as in (pow 2 k)), (if c a b), (cond c1 v1 c2 v2 ... otherwise), (= a b ...) (!= a b) (< a b ...) (> a b ...) (<= a b ...) (>= a b ...), (and ...) (or ...) (not a) (xor ...). Comparisons give 1 or 0.
- Reductions over a family inside an expression: (sum e :for k 1 9), and likewise ${RULE_REDUCTIONS.filter((r) => r !== 'sum').join(' ')}; :where c keeps the members where c is not 0 and may read the position; :else v is the value of an empty min or max. Example: (min i :for i 1 3 :where (= d<i> p) :else 4).
- (in x a b c) is 1 if x equals one of them; (at i v0 v1 v2) picks the value at index i, from 0. Tuples in brackets compare whole: (= [t1 t2 t3] [1 2 3]), (in [x y] [1 0] [3 1]).
- :each [v w] [1 x] [2 y] ... repeats over listed rows; a value may be a number, a name or an expression, and a name can be used where a state name goes, or start a built name: (move take<h> :each [h s] [a x] [b y] s (- s 1)), and with [a] [x] [y], a<k> is x<k> or y<k>. A family's name needs a <...>: to name moves x and y themselves, write (move <m> :each [m v] [x a] [y b] v (+ v 1)).
- A name whose <...> reads the position is computed when the move runs: with (let b ...) the cell of the blank, t<b> reads that cell and (move m ... t<b> 5) sets it. If two names built from the position land on the same cell, the later one wins, so p<b> p<j> p<j> 8 swaps the blank b with j even when j = b. Inside <...> go numbers, names (built ones too) and + - * % with brackets, so x<(k+x<k>)%10> reads the cell the value in x<k> points to; % is a remainder that is never negative: w<i%8+1>. A function argument used inside a built name may be a number, a name, or + - * mod of those: (cell (mod (+ p 1) 9)).
- Family tuples: (= [p<k> :for k 1 12] [...]). (state w<k> 0 :for k 1 8 :mod 12) makes those names wrap at 12 after every move; :mod applies to every name in that (state ...) form. A list gives a family its start values in order: (state c<r><k> [2 2 0 1] :for r 1 2 k 1 2).
- % works in any built name, loop variables included: (for k 1 20 p<k> p<k%20+1>) rotates a ring.
- Inner loops take :each too, with expressions over outer loop variables: (for :each [i j] [r k] [(+ r 1) k] [(- r 1) k] [r (+ k 1)] [r (- k 1)] :where (and (>= i 1) (<= i 9) (>= j 1) (<= j 9)) c<i><j> (- 1 c<i><j>)) flips a cell and its neighbours.
- On a grid kept as one row of rows W wide, :dirs d W stands for :each [d] [1] [-1] [W] [-W], the four neighbours: (move m<d> :dirs d 7 :if (= c<p+d> 1) p (+ p d)). Walls are free as start values, so pad the edges with them rather than test the edges.
- Move sequences may repeat: r^12 repeats a move, (s r)^11 a group, in laws and on the command line.
- (param n 8 m 12) names constants the rules need; use them anywhere a number goes (values, :mod, :for bounds, inside <...>, r^m). Every command takes --set n=5,m=3 to read the game at another size; (param n) with no default must be given with --set.
- (law name (moves...) (moves...)) claims that the two sequences end in the same position from every position reachable from the start; () is the empty sequence.

Your game must have a move with each of the move names above, and a state or let named for each observed value (${g.observe.join(' ')}) and won.

Commands:
  node ${cli} rules play game.gfl --moves ${g.moves.slice(0, 3).join(',')}      every state and let after each move
  node ${cli} rules sim ${g.id} game.gfl                  grade the simulation (not the answers)
  node ${cli} rules laws game.gfl                       check every (law ...) from every reachable position
  node ${cli} rules ask game.gfl shortest | reachable | winning
  node ${cli} rules ask game.gfl same "a b a" "b a b"   ("-" for the empty sequence)
  node ${cli} rules ask game.gfl same "a b a = b a b; a a = -"   (several pairs, prints a list)
  node ${cli} rules ask game.gfl reach "x=1 y=2" [--moves a,b]
  node ${cli} rules ask game.gfl reach "(all (= c<r><k> (if (= [r k] [1 1]) 1 0)) :for r 1 9 k 1 9)"   (a position as an expression)
  node ${cli} rules structure game.gfl                  what the tool sees in your moves
  node ${cli} rules sweep game.gfl n=2..8 m=2,3 [--ask reachable,shortest,laws] [--expect reachable="m**(n-1)"]
                                                        the same rules at every size: answers, laws, exact answers checked against search, your formula checked exactly (Python style, factorial(x) allowed, or GFL prefix)
  node ${cli} rules ask game.gfl shortest --guide h      guided search, if (let h ...) never overestimates the moves left
Every answer says how it was found. When the moves only rearrange values (copying them and comparing them for equality or with constants) or only add fixed amounts modulo fixed numbers, same, laws, reachable and reach are proved for any size, and so is shortest for added amounts; otherwise searches stop after 300000 positions and say so (--limit N changes that). A false "same" or law names the fewest moves from the start to a position where the two sides end apart.

Work the way a GFL user would: use GFL and the gfl command only. Do not write or run Python, JavaScript or any other language.`;
}

/** The task sheet for a hidden game (day 5): traces instead of rules. */
/** The `rules gaps` line, which day 5's round-two GFL sheets list. */
const gapsLine = (g: Game, cli: string, show: boolean) => (show ? `
  node ${cli} rules gaps ${g.id} game.gfl                 the (position, move) pairs of your rules that no trace or probe has tried, and a probe that tries as many as it can` : '');

export function hiddenSheet(g: Game, lang: 'game' | 'py', cli: string, budget: number, train: { runs: number; length: number }, gaps = false): string {
  const common = `# ${g.title}

You do not get the rules of this game. You get what happens when it is played, and you write rules that reproduce it.

Moves: ${g.moves.join(' ')}
Observed: ${g.observe.join(' ')} (numbers)

traces.json in this folder holds ${train.runs} runs of ${train.length} random moves from the start: for each run, the moves, and what is observed at the start and after every move.

You may also run up to ${budget} probes, each one a list of up to 30 moves played from the start:
  node ${cli} rules probe ${g.id} --moves ${g.moves.slice(0, 2).join(',')},...
prints what is observed after each move. ${g.moves[0]}^5 repeats a move and (${g.moves.slice(0, 2).join(' ')})^3 a group. Every call counts as one probe and is written to probes.log in this folder.

To read the traces move by move:
  node ${cli} rules traces ${g.id} --steps

You are graded on runs you never see: 100 runs of 200 random moves, so parts of the game that short runs rarely reach count too. The score is the fraction of moves after which every observed value matches the hidden game, then the length of your rules (tokens; comments and layout are free). Rules that match everything beat shorter ones that do not; among rules that match everything, shorter is better.

Check your rules against traces.json and your probes with:
  node ${cli} rules fit ${g.id} <your file>
It prints the first mismatch, if any, and your rules' length in tokens.

Also write friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. Include where the traces left you unsure what the rules are and how you decided. One line each, concrete.`;
  if (lang === 'py') {
    return `${common}

## Write the rules in Python

Write game.py in this folder with three functions:
  start()            -> a state (any Python value you like)
  move(state, name)  -> the next state
  observe(state)     -> a dict from each observed name to a number
You may use Python freely to study the traces.`;
  }
  return `${common}

${gameGuide(g, cli).replace(/Your game must have[^\n]*/, `Your game must have a move with each of the move names above, and a state or let named for each observed value (${g.observe.join(' ')}). It needs no won.`)}${gapsLine(g, cli, gaps)}`;
}

/** Day 6's themes: one per pair of agents, so the designs differ. */
/** Day 10: the longest rules a design may have. */
export const DESIGN_MAX_TOKENS = 80;

export const DESIGN_THEMES: Record<string, string> = {
  two: 'The game has at most two moves.',
  three: 'The position is at most three numbers.',
  grid: 'The game is played on a two-dimensional board.',
  row: 'The game is played on a single row of cells.',
  wrap: 'Every number in the position wraps around (counts modulo something).',
  free: 'Any game you like.',
};

/** Day 6: design a game whose rules are short and whose shortest win is long. */
export function designSheet(theme: string, lang: 'game' | 'py', cli: string, limit: number, playouts: { runs: number; length: number }, round = 3): string {
  const file = lang === 'py' ? 'game.py' : 'game.gfl';
  const common = round === 9 ? `# Design a deep game

Design a one-player puzzle that takes real skill: a good player has to know many different things, and no short trick plays it well.

Theme: ${DESIGN_THEMES[theme]}

How it is scored. Positions from which a win can be reached are labelled with their best moves (those that bring the win one move closer). A decision tree studies half of them; its questions are short GFL expressions over the position's numbers, including lets it builds itself from the ones it finds useful (sums, differences, products, remainders), every expression written in your own rules (lets, guards, move values), "the first or last cell that is not 0, or not as in the won position" and "the cell with the largest or smallest value", and, in a family of moves, "the first member whose own condition holds" and "the first member whose move raises (or lowers) a given value" and "the member that raises (or lowers) it the most"; where the position holds each cell number once, it may also read one cell through another (p<p1>, or the cell where a value belongs in the won position) and read the row from value to place, also taking the values in the won position's order, and where that row last goes down; and it asks "the first cell smaller than the one before it", "the largest or smallest cell that is not 0 (or not as in the won position)", and all these within each family of state names; and, where there are several won positions, the most cells as in any one of them and the first move that adds the most; and how far each cell is from the nearest value it holds in a won position (around a dial where its moves wrap), their sum, and the first move that lowers it the most; and, for numbers that moves change by a power of two, how many 1 bits each holds, the cell above 0 with the fewest (or most), and the first move that takes a 1 bit off it; and, where a value names a cell of a family (a marker), the cell it marks and the ones beside it around the family, and the first move after which the marked cell equals one beside it; and, in each family of moves, which member puts the most cells as they are in the won position (alone, or followed by each move whose name has no number), and the first member that puts an odd number of them right; and the longest run of cells that are 0 (or as in the won position), along the row or around it as a ring: where it starts, its length and the cell just after it; and, where every move turns each cell a fixed number of steps along one cycle of its values from every position (adding modulo any number, or faces in any order), the first move of the fewest presses that win and how many presses that is (the equations a player can solve from the rules); and a number that every move changes one bit at a time is also read as its bits (the lowest 1 bit, and whether the bits below, or from, each bit hold an odd number of 1s); and, along a family of cells over a few values, a target carried from either end, starting from the won position's value, that a cell on it passes on and a cell off it turns into its own value or the third value: where the first and last cells off their targets are, and the move that puts that cell on its target. A leaf names a move, or points at one by such a number (move number a x value + b with a = -2, -1, 1 or 2, as in "press the button of the first wrong lamp"); moves are numbered in the order of their names, numbers compared as numbers. Positions that no player can tell apart (same win, same moves to the same kinds of positions) count once, so values nothing reads add nothing. On the other half, its gain is how much of the gap between always pressing the best single move and perfect play it closes (0 to 1).

The tree is then cut at depths 0, 1, 2, 3, 4, 6 and 8. The skill is the shortest cut that plays at least 90% as well as the best one, and your score is its length: log2(1 + the number of questions it asks), the middle value over five ways of splitting the positions. A trick that one rule plays perfectly scores 0 to 2; a game where nothing can be learnt scores 0.

The game counts only if:
- at most ${limit.toLocaleString('en-US')} positions can be reached from the start without passing through a won position;
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most ${DESIGN_MAX_TOKENS} tokens (comments, layout and the start values in (state ...) are free);
- blind search is not trivial: the smallest number of positions that three cheap players (breadth-first, depth-first in random move order, greedy by the sum of absolute differences to the won position) look at before they hold a win is at least twice the positions on the best solution;
- it follows the theme.

Measure your game with:
  node ${cli} rules depth ${file} --round 9
It prints the positions, the fewest moves to win, what the cheap players looked at, the skill ladder (gain and questions at each depth), the first questions of the scoring rule, your rules' length in tokens, and the score. The positions are split into studied and tested halves at random; the ladder is repeated over five fixed splits, run side by side on worker threads, and the score is the middle value (one line per split shows the share of its best gain at each depth and where its 90% cut fell, so a split whose depth-6 share is near 90% can land on either side) (--seeds N for another number; --seeds 1 measures one split alone (split 1, or N with --split N), a fifth of the work, but one split can differ from the middle one by a bit or more, so measure a candidate with all five; --split N shows split N's ladder and mistakes in full; several games at once, one line each: rules depth a.gfl b.gfl ... --round 9). While it runs, it prints a line to stderr as each split finishes. --rule-depth 8 prints the whole scoring rule. --wrong 10 lists ten tested positions the scoring rule plays wrongly, with the move it chose and the best moves, then its five commonest mistakes over all tested positions. The learnt rule names your state values p1, p2, ... in the order they are declared; --wrong names them as you did. A measurement takes seconds to a minute; add --no-learn to measure only the cheap players.

Tokens are counted with a standard tokenizer on your rules with comments and layout removed, the game's name included: a plain name like t1 is about 2 tokens, a built name like t<k+1> about 6, and (- x) negates. To check that a strategy plays perfectly, give it as an expression whose value is a move number (moves are numbered from 0 in the order of their names), with any lets it needs, one --let each or several in one (they do not count toward your rules):
  node ${cli} rules rule ${file} --let "(let n ...)" --let "(let m ...)" --move "(...)"
To see where the tokens go (add --expr "(...)" to price an expression, to compare two ways of writing it):
  node ${cli} rules tokens ${file}

Submit the best design you find, in ${file} in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only ${file} is graded.

Also write design.md (three lines: what the game is, what a skilled player has to know, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.` : round === 8 ? `# Design a deep game

Design a one-player puzzle that is hard for a player with no plan, but that rewards experience: a player who has studied many positions should play it much better than one who always presses the same move.

Theme: ${DESIGN_THEMES[theme]}

Your score is the product of two measurements:
1. How hard blind search is. Three cheap players (breadth-first, depth-first in random move order, greedy: always next the position whose numbers are closest to the won position's, by the sum of the absolute differences, no wrap-around) count the positions they look at before they hold a win, after merging positions no player could tell apart. The depth ratio is the smallest count divided by the positions on the best solution. The score uses log2 of it.
2. How much experience buys. Positions from which a win can be reached are labelled with their best moves (those that bring the win one move closer). A small decision tree studies half of them and picks a move on the other half; its questions are short GFL expressions over the position's numbers, including lets it builds itself from the expressions it finds useful (sums, differences, products, remainders). The gain is how much of the gap between always pressing the best single move and perfect play the tree closes, on positions it never studied (0 to 1). The tool also prints learners without self-built lets; the score uses the one with them.

score = log2(depth ratio) x gain. Noise is shallow: a game whose best moves follow no pattern scores near 0 however hard it is to search.

The game counts only if:
- at most ${limit.toLocaleString('en-US')} positions can be reached from the start without passing through a won position (every such position is counted, not only those found before the first win);
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most ${DESIGN_MAX_TOKENS} tokens (comments, layout and the start values in (state ...) are free);
- it follows the theme.

Measure your game with:
  node ${cli} rules depth ${file} --round 8
It prints the positions, the fewest moves to win, what each cheap player looked at, what each learner gained and the rule it found, your rules' length in tokens, and the score. A measurement can take a minute or two for games near the position limit; try small sizes first, and add --no-learn to measure only the cheap players while you scan variants. To check that a strategy plays perfectly, give it as an expression whose value is a move number (moves are numbered from 0 in the order of their names), with any lets it needs, one --let each or several in one (they do not count toward your rules):
  node ${cli} rules rule ${file} --let "(let n ...)" --let "(let m ...)" --move "(...)"
To see where the tokens go (add --expr "(...)" to price an expression, to compare two ways of writing it):
  node ${cli} rules tokens ${file}

Submit the best design you find, in ${file} in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only ${file} is graded.

Also write design.md (three lines: what the game is, why blind search struggles and what a learner can learn, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.` : round === 4 ? `# Design a deep game

Design a one-player puzzle that is hard for a player with no plan: a player who searches blindly needs to look at many positions for every move of the best solution.

Theme: ${DESIGN_THEMES[theme]}

Three cheap players try your game, and each counts the positions it looks at before it holds a won position: breadth-first search, depth-first search trying moves in random order (the average of 20 orders), and a greedy search that always looks next at the position whose numbers are closest to the won position's (the sum of the differences). Before the first two play, positions that no player could ever tell apart (every sequence of moves wins from one exactly when it wins from the other) are merged into one. Your score, the depth ratio, is the smallest of the three counts divided by the number of positions on the best solution (its moves plus one). A corridor that any search walks straight through scores 1.

The game counts only if:
- a breadth-first search from the start reaches at most ${limit.toLocaleString('en-US')} positions, so the whole game can be searched (the search does not go past a won position: the game ends there);
- a won position can be reached, and the start is not won;
- it has at least two moves, and its rules are at most ${DESIGN_MAX_TOKENS} tokens (comments, layout and the start values in (state ...) are free);
- it follows the theme.

Measure your game with:
  node ${cli} rules depth ${file} --round 4
It prints the number of positions, the fewest moves to win and the start of one solution, what each cheap player looked at, your rules' length in tokens, and the score. To check that a strategy plays perfectly, give it as an expression whose value is a move number (moves are numbered from 0 in the order of their names), with any lets it needs, one --let each or several in one (they do not count toward your rules):
  node ${cli} rules rule ${file} --let "(let n ...)" --let "(let m ...)" --move "(...)"
To see where the tokens go (add --expr "(...)" to price an expression, to compare two ways of writing it):
  node ${cli} rules tokens ${file}

Submit the best design you find, in ${file} in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only ${file} is graded.

Also write design.md (three lines: what the game is, why a blind player struggles, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.` : `# Design a deep game

Design a one-player puzzle whose rules are as short as you can make them and whose shortest win is as long as you can make it.

Theme: ${DESIGN_THEMES[theme]}

Your score is the fewest moves needed to win, divided by the length of your rules in tokens (comments and layout are free). The game counts only if:
- a breadth-first search from the start reaches at most ${limit.toLocaleString('en-US')} positions, so the whole game can be searched (the search does not go past a won position: the game ends there);
- a won position can be reached, and the start is not won;
- every move is used by at least one shortest win;
- at least a third of the positions lie on no shortest win, so a player can take wrong turns (a game that is one long corridor, like a counter, does not count);
- it follows the theme.

Measure your game with:
  node ${cli} rules depth ${file}
It prints the number of positions, the fewest moves to win and the start of one solution (--solution prints it all), the moves no shortest win uses, the share of positions on no shortest win, how many of ${playouts.runs} random games of ${playouts.length} moves happened to win, your rules' length in tokens, and the score. To check that a strategy plays perfectly, give it as an expression whose value is a move number (moves are numbered from 0 in the order of their names), with any lets it needs, one --let each or several in one (they do not count toward your rules):
  node ${cli} rules rule ${file} --let "(let n ...)" --let "(let m ...)" --move "(...)"
To see where the tokens go (add --expr "(...)" to price an expression, to compare two ways of writing it):
  node ${cli} rules tokens ${file}

Submit the best design you find, in ${file} in this folder. You may try as many designs as you like; keep drafts in other files if you wish, but only ${file} is graded.

Also write design.md (three lines: what the game is, why its solutions are long, its score) and friction.md: a short list of every place where the language or the tools got in the way, or where you wanted something they do not have. One line each, concrete.`;
  if (lang === 'py') {
    return `${common}

## Write it in Python

game.py defines:
  MOVES = [...]          the move names
  start()                -> the start position, a hashable value (a tuple, a number, a string)
  move(position, name)   -> the next position (return the position unchanged when a move is not allowed)
  won(position)          -> True or False
You may use Python freely.`;
  }
  return `${common}

## Write it in GFL

${gameGuide({ id: '', moves: ['a', 'b', 'c'], observe: [] } as unknown as Game, cli).replace(/Your game must have[^\n]*\n?/, 'Your game needs a (won ...).\n').split('\n').filter((l) => !l.includes('rules sim')).join('\n')}`;
}
