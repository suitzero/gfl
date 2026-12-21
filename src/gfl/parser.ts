/**
 * Parses and expands a program. `let`, `define` and constant arithmetic are
 * resolved here, so the resulting AST holds only schema nodes, and the only
 * expressions left in it are the ones that depend on `time`.
 */
import type { ASTNode } from './types';
import { ParseError, readForms, type List, type Position, type SExpr } from './reader';
import { CONSTANTS, OPS, TIME, applyOp, arityProblem, type Expr } from './expr';
import { COLOR_NAMES } from './palette';
import {
  NODE_SPECS, canonicalType, checkStructure, checkValue, isGeometry, paramSpec, suggest,
  unknownParamMessage, validateAST, type ParamSpec,
} from './schema';

export { ParseError, tokenize, type Token, type TokenType } from './reader';

/** Limits on the expanded program. They keep a short source from expanding without bound. */
export const LIMITS = { size: 10_000, depth: 400, steps: 200_000 };

interface Func {
  name: string;
  params: string[];
  body: SExpr;
  env: Env;
  used: boolean;
}

type Value =
  | { kind: 'number'; value: Expr }
  | { kind: 'vector'; value: Expr[] }
  | { kind: 'string'; value: string }
  | { kind: 'node'; value: ASTNode }
  | { kind: 'function'; value: Func }
  /** A function's own name inside its body. */
  | { kind: 'self' };

type Env = ReadonlyMap<string, Value>;

const NAME = /^[A-Za-z_][\w-]*$/;

function fail(message: string, at: Position): never {
  throw new ParseError(message, at.line, at.column);
}

function describe(form: SExpr): string {
  if (form.kind === 'list') return form.open === '(' ? 'a (...) form' : 'a [...] vector';
  return form.kind === 'keyword' ? `':${form.value}'` : `'${form.value}'`;
}

/** Position of the name inside a form, which is where problems with a node are reported. */
function headPosition(form: SExpr): Position {
  return form.kind === 'list' && form.items.length > 0 ? form.items[0] : form;
}

function isReserved(name: string): boolean {
  return canonicalType(name) !== undefined || Object.hasOwn(OPS, name) || Object.hasOwn(CONSTANTS, name)
    || COLOR_NAMES.includes(name) || ['time', 'let', 'define'].includes(name);
}

function nameOf(form: SExpr): string {
  if (form.kind !== 'symbol' || !NAME.test(form.value)) fail(`Expected a name, got ${describe(form)}`, form);
  if (isReserved(form.value)) fail(`'${form.value}' is a built-in name and cannot be redefined`, form);
  return form.value;
}

class Expander {
  private steps = 0;
  /** Size and depth of every tree built so far. Shared subtrees count each time they are used. */
  private extent = new WeakMap<object, { size: number; depth: number }>();

  private track<T extends object>(tree: T, parts: unknown[], at: Position): T {
    let size = 1;
    let depth = 0;
    for (const part of parts.flat()) {
      const e = part && typeof part === 'object' ? this.extent.get(part) : undefined;
      size += e?.size ?? 0;
      depth = Math.max(depth, e?.depth ?? 0);
    }
    if (size > LIMITS.size) fail(`Program expands to more than ${LIMITS.size} nodes`, at);
    if (depth >= LIMITS.depth) fail(`Program is nested deeper than ${LIMITS.depth} levels after expansion`, at);
    this.extent.set(tree, { size, depth: depth + 1 });
    return tree;
  }

  evaluate(form: SExpr, env: Env, depth: number): Value {
    if (++this.steps > LIMITS.steps) fail('Program takes too long to expand', form);
    if (depth > LIMITS.depth) fail(`Calls are nested deeper than ${LIMITS.depth} levels`, form);
    switch (form.kind) {
      case 'number': return { kind: 'number', value: form.value };
      case 'string': return { kind: 'string', value: form.value };
      case 'keyword': return fail(`Unexpected ${describe(form)}`, form);
      case 'symbol': return this.lookup(form.value, form, env);
      case 'list': break;
    }
    if (form.open === '[') {
      return { kind: 'vector', value: form.items.map((item) => this.number(item, env, depth + 1)) };
    }
    const [head] = form.items;
    if (!head || head.kind !== 'symbol') {
      return fail(head ? `Expected a name after "(", got ${describe(head)}; vectors are written [x y z]` : 'Empty ()', form);
    }
    const name = head.value;
    if (name === 'let') return this.letForm(form, env, depth);
    if (name === 'define') return fail("'define' is only allowed at the top level, before the scene", head);
    const bound = env.get(name);
    if (bound) return this.call(name, bound, form, env, depth);
    if (Object.hasOwn(OPS, name)) {
      const args = form.items.slice(1).map((item) => this.number(item, env, depth + 1));
      const problem = arityProblem(name, args.length);
      if (problem) fail(problem, head);
      const value = applyOp(name, args);
      if (typeof value !== 'number') return { kind: 'number', value: this.track(value, args, form) };
      return Number.isFinite(value) ? { kind: 'number', value } : fail(`(${name} ...) is not a finite number`, form);
    }
    const type = canonicalType(name);
    if (type) return { kind: 'node', value: this.nodeForm(type, form, env, depth) };
    const similar = suggest(name, [...Object.keys(NODE_SPECS), ...Object.keys(OPS), ...env.keys()]);
    return fail(`Unknown node '${name}'${similar}`, head);
  }

  private lookup(name: string, at: Position, env: Env): Value {
    const bound = env.get(name);
    if (bound) {
      if (bound.kind === 'self' || bound.kind === 'function') fail(`'${name}' is a function; call it like (${name} ...)`, at);
      return bound;
    }
    if (name === 'time') return { kind: 'number', value: TIME };
    if (Object.hasOwn(CONSTANTS, name)) return { kind: 'number', value: CONSTANTS[name] };
    if (COLOR_NAMES.includes(name)) return { kind: 'string', value: name };
    return fail(`Unknown name '${name}'${suggest(name, ['time', ...Object.keys(CONSTANTS), ...env.keys()])}`, at);
  }

  private number(form: SExpr, env: Env, depth: number): Expr {
    const v = this.evaluate(form, env, depth);
    return v.kind === 'number' ? v.value : fail(`Expected a number, got ${describe(form)}`, form);
  }

  /** Evaluates a form that must produce a node. */
  node(form: SExpr, env: Env, depth: number): ASTNode {
    const isNodeLike = form.kind === 'symbol' || (form.kind === 'list' && form.open === '(');
    const v = isNodeLike ? this.evaluate(form, env, depth) : undefined;
    return v?.kind === 'node' ? v.value : fail(`Expected a node like (sphere ...), got ${describe(form)}`, form);
  }

  /** (let ((name value) ...) body): later bindings can use earlier ones. */
  private letForm(form: List, env: Env, depth: number): Value {
    const [head, bindings, body, extra] = form.items;
    if (!bindings || bindings.kind !== 'list' || !body || extra) {
      return fail("'let' is written (let ((name value) ...) body)", extra ?? head);
    }
    const inner = new Map(env);
    for (const binding of bindings.items) {
      if (binding.kind !== 'list' || binding.items.length !== 2) {
        fail(`Expected a (name value) pair, got ${describe(binding)}`, binding);
      }
      const name = nameOf(binding.items[0]);
      inner.set(name, this.evaluate(binding.items[1], inner, depth + 1));
    }
    return this.evaluate(body, inner, depth + 1);
  }

  private call(name: string, bound: Value, form: List, env: Env, depth: number): Value {
    const head = form.items[0];
    if (bound.kind === 'self') return fail(`Function '${name}' cannot call itself`, head);
    if (bound.kind !== 'function') return fail(`'${name}' is not a function; write it without parentheses`, head);
    const func = bound.value;
    func.used = true;
    const args = form.items.slice(1);
    if (args.length !== func.params.length) {
      fail(`'${name}' takes ${func.params.length} argument(s) (${func.params.join(' ')}), got ${args.length}`, head);
    }
    const inner = new Map(func.env);
    func.params.forEach((param, i) => inner.set(param, this.evaluate(args[i], env, depth + 1)));
    return this.evaluate(func.body, inner, depth + 1);
  }

  /** (define name value) or (define (name param ...) body). Returns the bindings visible after it. */
  define(form: List, env: Env): { env: Env; func?: Func } {
    const [head, target, body, extra] = form.items;
    if (!target || !body || extra) {
      return fail("'define' is written (define name value) or (define (name param ...) body)", extra ?? head);
    }
    const isFunction = target.kind === 'list';
    const nameForm = isFunction ? target.items[0] ?? fail('Expected a function name', target) : target;
    const name = nameOf(nameForm);
    if (env.has(name)) fail(`'${name}' is already defined`, nameForm);
    const outer = new Map(env);
    if (!isFunction) return { env: outer.set(name, this.evaluate(body, env, 0)) };

    const params: string[] = [];
    for (const item of target.items.slice(1)) {
      const param = nameOf(item);
      if (params.includes(param)) fail(`Duplicate parameter name '${param}'`, item);
      params.push(param);
    }
    const func: Func = { name, params, body, env: new Map(env).set(name, { kind: 'self' }), used: false };
    return { env: outer.set(name, { kind: 'function', value: func }), func };
  }

  private param(name: string, spec: ParamSpec, form: SExpr, env: Env, depth: number): unknown {
    if (spec.type === 'node') {
      const node = this.node(form, env, depth);
      if (!isGeometry(NODE_SPECS[node.type])) {
        fail(`Parameter ':${name}' must be geometry, got '${node.type}'`, headPosition(form));
      }
      return node;
    }
    const v = this.evaluate(form, env, depth);
    const value = v.kind === 'self' ? undefined : v.value;
    const problem = checkValue(spec, value);
    if (problem) fail(`Parameter ':${name}' ${problem}`, form);
    return value;
  }

  private nodeForm(type: string, form: List, env: Env, depth: number): ASTNode {
    const [head, ...rest] = form.items;
    const params: Record<string, any> = {};
    const children: ASTNode[] = [];
    const childForms: SExpr[] = [];

    for (let i = 0; i < rest.length; i++) {
      const item = rest[i];
      if (item.kind === 'keyword') {
        const name = item.value;
        const spec = paramSpec(type, name) ?? fail(unknownParamMessage(type, name), item);
        if (Object.hasOwn(params, name)) fail(`Duplicate parameter ':${name}'`, item);
        const valueForm = rest[++i];
        if (!valueForm || valueForm.kind === 'keyword') fail(`Expected value for parameter ':${name}'`, item);
        params[name] = this.param(name, spec, valueForm, env, depth + 1);
      } else if (item.kind === 'number' || item.kind === 'string') {
        fail(`Unexpected ${describe(item)} in '${type}'; parameters are written :name value`, item);
      } else {
        children.push(this.node(item, env, depth + 1));
        childForms.push(item);
      }
    }

    const node: ASTNode = {
      type,
      children,
      params,
      // Cost model estimation stub (+1 per node)
      cost: 1 + children.reduce((acc, c) => acc + c.cost, 0),
      qualityLevel: undefined,
      fallback: undefined,
      errorEstimate: undefined,
    };
    const problem = checkStructure(node);
    if (problem) {
      fail(problem.message, problem.childIndex === undefined ? head : headPosition(childForms[problem.childIndex]));
    }
    return this.track(node, [...Object.values(params), ...children], head);
  }
}

function isDefine(form: SExpr): form is List {
  return form.kind === 'list' && form.items[0]?.kind === 'symbol' && form.items[0].value === 'define';
}

/** Parses, expands and validates a program. Every problem is a ParseError with a line and column. */
export function parseGFL(input: string): ASTNode {
  const forms = readForms(input);
  const expander = new Expander();
  let env: Env = new Map();
  const functions: { func: Func; at: Position }[] = [];

  let i = 0;
  for (; i < forms.length; i++) {
    const form = forms[i];
    if (!isDefine(form)) break;
    const result = expander.define(form, env);
    env = result.env;
    if (result.func) functions.push({ func: result.func, at: headPosition(form.items[1]) });
  }
  const root = forms[i] ?? fail('Expected a scene after the definitions', forms[forms.length - 1]);
  const node = expander.node(root, env, 0);
  const extra = forms[i + 1];
  if (extra) fail(`Unexpected ${describe(extra)} after root node`, extra);
  if (NODE_SPECS[node.type].category === 'scene-item') fail(`'${node.type}' cannot be the root`, headPosition(root));
  // The body of a function is only checked when it is called.
  const unused = functions.find(({ func }) => !func.used);
  if (unused) fail(`Function '${unused.func.name}' is never used`, unused.at);
  return node;
}

export function serializeGFL(node: ASTNode): string {
  return JSON.stringify(node, null, 2);
}

export function deserializeGFL(json: string): ASTNode {
  const node = JSON.parse(json) as ASTNode;
  validateAST(node);
  return node;
}
