import type { ASTNode } from './types';
import { ParseError, readForms, type Position, type SExpr } from './reader';
import {
  NODE_SPECS, canonicalType, checkStructure, checkValue, isGeometry, paramSpec,
  unknownNodeMessage, unknownParamMessage, validateAST, type ParamSpec,
} from './schema';

export { ParseError, tokenize, type Token, type TokenType } from './reader';

function fail(message: string, at: Position): never {
  throw new ParseError(message, at.line, at.column);
}

function describe(form: SExpr): string {
  if (form.kind === 'list') return form.open === '(' ? 'a (...) form' : 'a [...] vector';
  return form.kind === 'keyword' ? `':${form.value}'` : `'${form.value}'`;
}

function parseParam(name: string, spec: ParamSpec, form: SExpr): unknown {
  if (spec.type === 'node') {
    const node = parseNode(form);
    if (!isGeometry(NODE_SPECS[node.type])) {
      fail(`Parameter ':${name}' must be geometry, got '${node.type}'`, typePosition(form));
    }
    return node;
  }

  let value: unknown;
  if (form.kind === 'number' || form.kind === 'string' || form.kind === 'symbol') {
    value = form.value;
  } else if (form.kind === 'list' && form.open === '[') {
    value = form.items.map((item) =>
      item.kind === 'number' ? item.value : fail(`Expected a number, got ${describe(item)}`, item));
  }
  const problem = checkValue(spec, value);
  if (problem) fail(`Parameter ':${name}' ${problem}`, form);
  return value;
}

/** Position of the node name inside a node form. */
function typePosition(form: SExpr): Position {
  return form.kind === 'list' && form.items.length > 0 ? form.items[0] : form;
}

function parseNode(form: SExpr): ASTNode {
  if (form.kind !== 'list' || form.open !== '(') fail(`Expected a node like (sphere ...), got ${describe(form)}`, form);
  const [head, ...rest] = form.items;
  if (!head) fail('Expected a node name after "("', form);
  if (head.kind !== 'symbol') fail(`Expected a node name, got ${describe(head)}`, head);
  const type = canonicalType(head.value) ?? fail(unknownNodeMessage(head.value), head);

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
      params[name] = parseParam(name, spec, valueForm);
    } else if (item.kind === 'list') {
      children.push(parseNode(item));
      childForms.push(item);
    } else {
      fail(`Unexpected ${describe(item)} in '${type}'; parameters are written :name value`, item);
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
    fail(problem.message, problem.childIndex === undefined ? head : typePosition(childForms[problem.childIndex]));
  }
  return node;
}

/** Parses and validates a program. Every problem is a ParseError with a line and column. */
export function parseGFL(input: string): ASTNode {
  const [root, extra] = readForms(input);
  const node = parseNode(root);
  if (extra) fail(`Unexpected ${describe(extra)} after root node`, extra);
  if (NODE_SPECS[node.type].category === 'scene-item') fail(`'${node.type}' cannot be the root`, typePosition(root));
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
