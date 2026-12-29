/** The task sheet an agent gets for one game, in GFL or in Python. */
import type { Game } from './games';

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
export function gameGuide(g: Game, cli: string): string {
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

- (state name value ...) declares the position. (let name expr ...) names a value computed from the current position whenever it is read; lets can use other lets. (won expr) is (let won expr).
- (move name [:if guard] name expr ...) is a named move. Its assignments are all computed from the position before the move and happen at once, so (move a p1 p2 p2 p1) swaps two values. A name it does not assign keeps its value. If the guard is 0 the move does nothing.
- Families: :for v low high ... (inclusive, several variables allowed) repeats a state, let, move or law for every value; :where cond keeps only the members where cond is not 0. A name with <...> is built from loop variables, with + - * allowed inside: c<r><c>, t<k+3>. Inside a move, (for v low high ... [:where cond] name expr ...) repeats assignments. Loop variables read as numbers anywhere in the form.
- Operators: + - * / mod min max abs floor sqrt sin cos, (if c a b), (cond c1 v1 c2 v2 ... otherwise), (= a b ...) (!= a b) (< a b) (> a b) (<= a b) (>= a b), (and ...) (or ...) (not a) (xor ...). Comparisons give 1 or 0.
- Reductions over a family inside an expression: (sum e :for k 1 9), and likewise count all any min max; :where c keeps the members where c is not 0 and may read the position; :else v is the value of an empty min or max. Example: (min i :for i 1 3 :where (= d<i> p) :else 4).
- (in x a b c) is 1 if x equals one of them; (at i v0 v1 v2) picks the value at index i, from 0. Tuples in brackets compare whole: (= [t1 t2 t3] [1 2 3]), (in [x y] [1 0] [3 1]).
- :each [v w] [1 x] [2 y] ... repeats over listed rows; a value may be a number, a name or an expression, and a name can be used where a state name goes: (move take<h> :each [h s] [a x] [b y] s (- s 1)).
- A name whose <...> reads the position is computed when the move runs: with (let b ...) the cell of the blank, t<b> reads that cell and (move m ... t<b> 5) sets it. Inside <...>, % is a remainder that is never negative: w<i%8+1>.
- Family tuples: (= [p<k> :for k 1 12] [...]). (state w<k> 0 :for k 1 8 :mod 12) makes those names wrap at 12 after every move; :mod applies to every name in that (state ...) form. A list gives a family its start values in order: (state c<r><k> [2 2 0 1] :for r 1 2 k 1 2).
- % works in any built name, loop variables included: (for k 1 20 p<k> p<k%20+1>) rotates a ring.
- Inner loops take :each too, with expressions over outer loop variables: (for :each [i j] [r k] [(+ r 1) k] [(- r 1) k] [r (+ k 1)] [r (- k 1)] :where (and (>= i 1) (<= i 9) (>= j 1) (<= j 9)) c<i><j> (- 1 c<i><j>)) flips a cell and its neighbours.
- Move sequences may repeat: r^12 repeats a move, (s r)^11 a group, in laws and on the command line.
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
  node ${cli} rules ask game.gfl shortest --guide h      guided search, if (let h ...) never overestimates the moves left
Every answer says how it was found. When the moves only rearrange values (copying them and comparing them for equality or with constants) or only add fixed amounts modulo fixed numbers, same, laws, reachable and reach are proved for any size, and so is shortest for added amounts; otherwise searches stop after 300000 positions and say so (--limit N changes that).

Work the way a GFL user would: use GFL and the gfl command only. Do not write or run Python, JavaScript or any other language.`;
}
