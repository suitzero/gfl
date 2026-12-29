/** The task sheet an agent gets for one game, in GFL or in Python. */
import type { Game } from './games';

export function questions(g: Game): string {
  const lines = [
    `1. shortest: the fewest moves that take the start position to a won position${g.winningMove ? ' (here: to the end of the game, whoever wins)' : ''}.`,
    `2. reachable: how many different positions (different observed values) can be reached from the start, the start included.`,
    `3. same: for each pair below, true if the two move sequences always end in the same position from every position reachable from the start, else false. ("-" is the empty sequence.)`,
    ...g.pairs.map(([u, v], i) => `   ${i + 1}. ${u.join(' ') || '-'}   vs   ${v.join(' ') || '-'}`),
    `4. canReach: can the position ${g.observe.map((n, k) => `${n}=${g.reach.target[k]}`).join(' ')} be reached from the start${g.reach.moves ? ` using only the moves ${g.reach.moves.join(' ')}` : ''}? true or false.`,
  ];
  if (g.winningMove) lines.push(`5. winningMove: a first move for player 1 after which player 1 wins whatever player 2 does (one move name).`);
  return lines.join('\n');
}

const answerShape = (g: Game) =>
  `{"shortest": 0, "reachable": 0, "same": [${g.pairs.map(() => 'false').join(', ')}], "canReach": false${g.winningMove ? ', "winningMove": "..."' : ''}}`;

export function taskSheet(g: Game, lang: 'gfl' | 'py', cli: string): string {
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
