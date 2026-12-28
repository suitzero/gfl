/**
 * GFL carts: tiny games written in GFL.
 *
 * A cart is a GFL program with two extra forms in front:
 *
 *   (state x 0 vx .03)                 ; names and starting values
 *   (step x (+ x vx)                   ; each name's next value, from the current values
 *         vx (if (> (abs x) .9) (- vx) vx))
 *   (scene ...)                        ; plain GFL; the state names read as numbers
 *
 * Each frame the cart's picture is the GFL after the two forms, with every
 * state name defined to its current value. Then `step` runs once with that
 * frame's buttons and computes all next values from the current ones at the
 * same time. Nothing else changes between frames, so a cart is deterministic:
 * the same buttons give the same frames, on every machine.
 *
 * Inside `step`, besides the state names:
 *   L R U D A   buttons held this frame, 1 or 0 (left, right, up, down, action)
 *   f           frame number, from 0
 *   numbers, pi, tau, the GFL number operators (+ - * / mod min max sin cos tan abs sqrt floor),
 *   and, for games only: (if c a b) (< a b) (> a b) (<= a b) (>= a b) (= a b) (and ...) (or ...) (not a)
 * Comparisons give 1 or 0; `if` takes `a` when `c` is not 0.
 * The picture part may also use `f`. Its `time` is f / 30 seconds.
 */
import { readForms, type SExpr, type List } from '../gfl/reader';
import { OPS, CONSTANTS } from '../gfl/expr';

export const BUTTONS = ['L', 'R', 'U', 'D', 'A'] as const;
export type Button = (typeof BUTTONS)[number];
/** Buttons held in one frame. */
export type Input = Partial<Record<Button, boolean>>;
export const FPS = 30;
const RESERVED = new Set<string>([...BUTTONS, 'f', 'time', 'if', 'and', 'or', 'not', ...Object.keys(CONSTANTS)]);

export class CartError extends Error {}

export interface Cart {
  source: string;
  names: string[];
  start: number[];
  /** Next-value expression for each name; a name without one keeps its value. */
  next: (SExpr | null)[];
  /** The picture: GFL forms after state and step, as text. */
  picture: string;
}

/** Prints S-expressions back as text, one space between items. */
export function printForm(form: SExpr): string {
  switch (form.kind) {
    case 'number': return String(form.value);
    case 'string': return `"${form.value}"`;
    case 'keyword': return `:${form.value}`;
    case 'symbol': return form.value;
    case 'list': return `${form.open}${form.items.map(printForm).join(' ')}${form.open === '(' ? ')' : ']'}`;
  }
}

const headName = (f: SExpr) => (f.kind === 'list' && f.items[0]?.kind === 'symbol' ? f.items[0].value : null);

function pairs(form: List, what: string): [string, SExpr][] {
  const items = form.items.slice(1);
  if (items.length % 2) throw new CartError(`(${what} ...) takes name value pairs`);
  const out: [string, SExpr][] = [];
  for (let i = 0; i < items.length; i += 2) {
    const name = items[i];
    if (name.kind !== 'symbol') throw new CartError(`In (${what} ...), expected a name, got ${printForm(name)}`);
    if (RESERVED.has(name.value)) throw new CartError(`'${name.value}' is reserved in carts`);
    out.push([name.value, items[i + 1]]);
  }
  return out;
}

export function parseCart(source: string): Cart {
  const forms = readForms(source);
  let state: List | null = null, step: List | null = null;
  let i = 0;
  for (; i < forms.length; i++) {
    const head = headName(forms[i]);
    if (head === 'state' && !state) state = forms[i] as List;
    else if (head === 'step' && !step) step = forms[i] as List;
    else break;
  }
  if (!state) throw new CartError('A cart starts with (state name value ...)');
  const startPairs = pairs(state, 'state');
  const names = startPairs.map(([n]) => n);
  if (new Set(names).size !== names.length) throw new CartError('A state name appears twice');
  const start = startPairs.map(([n, v]) => {
    if (v.kind !== 'number') throw new CartError(`Starting value of '${n}' must be a number`);
    return v.value;
  });
  const next: (SExpr | null)[] = names.map(() => null);
  for (const [n, expr] of step ? pairs(step, 'step') : []) {
    const k = names.indexOf(n);
    if (k < 0) throw new CartError(`(step ...) sets '${n}', which is not in (state ...)`);
    if (next[k]) throw new CartError(`(step ...) sets '${n}' twice`);
    next[k] = expr;
  }
  const rest = forms.slice(i);
  if (!rest.length) throw new CartError('A cart needs a picture after (state ...) and (step ...)');
  const cart: Cart = { source, names, start, next, picture: rest.map(printForm).join('\n') };
  // Fail early on unknown names and bad arithmetic, with all buttons up.
  stepCart(cart, start, {}, 0);
  return cart;
}

const truth = (x: boolean) => (x ? 1 : 0);
const GAME_OPS: Record<string, (args: number[]) => number> = {
  '<': ([a, b]) => truth(a < b),
  '>': ([a, b]) => truth(a > b),
  '<=': ([a, b]) => truth(a <= b),
  '>=': ([a, b]) => truth(a >= b),
  '=': ([a, b]) => truth(a === b),
  and: (args) => truth(args.every((x) => x !== 0)),
  or: (args) => truth(args.some((x) => x !== 0)),
  not: ([a]) => truth(a === 0),
};

function evaluate(form: SExpr, env: Map<string, number>): number {
  switch (form.kind) {
    case 'number': return form.value;
    case 'symbol': {
      const v = env.get(form.value) ?? CONSTANTS[form.value];
      if (v === undefined) throw new CartError(`Unknown name '${form.value}' in (step ...)`);
      return v;
    }
    case 'list': {
      const name = headName(form);
      if (!name || form.open !== '(') throw new CartError(`Expected (operator ...), got ${printForm(form)}`);
      const args = form.items.slice(1);
      if (name === 'if') {
        if (args.length !== 3) throw new CartError('(if c a b) takes 3 arguments');
        return evaluate(args[0], env) !== 0 ? evaluate(args[1], env) : evaluate(args[2], env);
      }
      const values = args.map((a) => evaluate(a, env));
      if (GAME_OPS[name]) return GAME_OPS[name](values);
      const op = OPS[name];
      if (!op) throw new CartError(`Unknown operator '${name}' in (step ...)`);
      if (values.length < op.arity[0] || values.length > op.arity[1]) throw new CartError(`'${name}' got ${values.length} argument(s)`);
      return op.eval(values);
    }
    default:
      throw new CartError(`Unexpected ${printForm(form)} in (step ...)`);
  }
}

/** Next state, all names computed from the current values at once. */
export function stepCart(cart: Cart, state: readonly number[], input: Input, frame: number): number[] {
  const env = new Map<string, number>();
  cart.names.forEach((n, k) => env.set(n, state[k]));
  for (const b of BUTTONS) env.set(b, input[b] ? 1 : 0);
  env.set('f', frame);
  return cart.next.map((expr, k) => {
    if (!expr) return state[k];
    const v = evaluate(expr, env);
    if (!Number.isFinite(v)) throw new CartError(`'${cart.names[k]}' became ${v} at frame ${frame}`);
    return v;
  });
}

/** GFL source of one frame's picture: the state as definitions, then the picture. */
export function frameSource(cart: Cart, state: readonly number[], frame: number): string {
  const defs = cart.names.map((n, k) => `(define ${n} ${state[k]})`);
  return `${defs.join('\n')}\n(define f ${frame})\n${cart.picture}`;
}

/** Every frame's state for a run of inputs: states[k] is drawn at frame k; there are inputs.length + 1 of them. */
export function runCart(cart: Cart, inputs: readonly Input[]): number[][] {
  const states = [cart.start.slice()];
  for (let k = 0; k < inputs.length; k++) states.push(stepCart(cart, states[k], inputs[k], k));
  return states;
}
