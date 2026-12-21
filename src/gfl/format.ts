import type { ASTNode } from './types';
import { validateAST } from './schema';
import { formatExpr, isExpr } from './expr';

function formatValue(value: any): string {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return `"${value}"`;
  if (Array.isArray(value)) return `[${value.map(formatValue).join(' ')}]`;
  return isExpr(value) ? formatExpr(value) : formatGFL(value as ASTNode);
}

/** Prints an AST as single-line GFL source. `parseGFL(formatGFL(ast))` equals `ast`. */
export function formatGFL(node: ASTNode): string {
  const parts = [node.type];
  for (const [name, value] of Object.entries(node.params)) {
    if (value !== undefined) parts.push(`:${name} ${formatValue(value)}`);
  }
  for (const child of node.children) parts.push(formatGFL(child));
  return `(${parts.join(' ')})`;
}

/** Builds a node in code with the same checks the parser applies. */
export function makeNode(type: string, params: Record<string, unknown> = {}, children: ASTNode[] = []): ASTNode {
  const node: ASTNode = { type, params, children, cost: 1 + children.reduce((sum, c) => sum + c.cost, 0) };
  // Scene items are legal nodes, just not legal roots.
  validateAST(node, type, false);
  return node;
}
