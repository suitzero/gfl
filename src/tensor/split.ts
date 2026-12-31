/**
 * Long sums in blocks, so one element's reduction can be shared between workers.
 *
 * The VM splits a program by elements: a grain is a run of elements of one
 * tensor. An element whose value is one long sum (a loss over a whole data
 * set, a dot product over a million terms) was one grain, on one worker. This
 * rewrite runs before anything else compiles the program: every `(sum [k K] e)`
 * with K above SUM_BLOCK becomes a tensor of partial sums, one element per block
 * of SUM_BLOCK terms, and a short sum over those blocks. The interpreter, the
 * VM's workers and the GPU all compile the rewritten program, so they add in
 * the same order (each block going up, then the blocks going up) and give the
 * same bits, whichever worker computes which block. A block is a reduction
 * of its own kind (`block` in lang.ts), so the index reads no slower than in
 * the sum as written.
 *
 * Only sums are split: max and min give the same bits in any order. Sums of
 * SUM_BLOCK terms or fewer are left as written, so every program whose
 * reductions are that short keeps the bits it always had.
 */
import type { DimRef, Expr, TensorDef, TensorProgram } from './lang';

/** Terms per block. */
export const SUM_BLOCK = 1024;

const sizeOf = (d: DimRef, dims: Record<string, number>) => ('size' in d ? d.size : dims[d.name]);

/** Does e read index `name` (not counting a reduction that binds its own `name`)? */
function uses(e: Expr, name: string): boolean {
  switch (e.k) {
    case 'num': return false;
    case 'var': return e.name === name;
    case 'ref': case 'op': return e.args.some((a) => uses(a, name));
    case 'if': return uses(e.c, name) || uses(e.a, name) || uses(e.b, name);
    case 'reduce': return e.block?.of === name || (e.index !== name && uses(e.body, name));
  }
}

export function splitSums(prog: TensorProgram, dims: Record<string, number>): TensorProgram {
  const taken = new Set([...prog.inputs.map((i) => i.name), ...prog.tensors.map((t) => t.name)]);
  const out: TensorDef[] = [];
  let changed = false, id = 0;
  for (const t of prog.tensors) {
    let n = 0;
    const at = { line: t.line, column: 0 };
    const v = (name: string): Expr => ({ k: 'var', name, ...at });
    type Scope = { index: string; dim: DimRef }[];
    const walk = (e: Expr, scope: Scope): Expr => {
      switch (e.k) {
        case 'num': case 'var': return e;
        case 'ref': return { ...e, args: e.args.map((a) => walk(a, scope)) };
        case 'op': return { ...e, args: e.args.map((a) => walk(a, scope)) };
        case 'if': return { k: 'if', c: walk(e.c, scope), a: walk(e.a, scope), b: walk(e.b, scope) };
        case 'reduce': {
          const inner = [...scope.filter((s) => s.index !== e.index), { index: e.index, dim: e.dim }];
          const body = walk(e.body, inner);
          const K = sizeOf(e.dim, dims);
          if (e.op !== 'sum' || !(K > SUM_BLOCK)) return { ...e, body };
          changed = true;
          let name = '';
          do name = `${t.name}_sum${++n}`; while (taken.has(name));
          taken.add(name);
          const free = scope.filter((s) => s.index !== e.index && uses(body, s.index));
          const blocks = Math.ceil(K / SUM_BLOCK);
          // a block index no program can write (# is not allowed in a name), one per split so nested splits never capture each other
          const bi = `block#${++id}`;
          out.push({ name, indices: [...free, { index: bi, dim: { size: blocks } }], body: { k: 'reduce', op: 'sum', index: e.index, dim: { size: SUM_BLOCK }, body, block: { of: bi, size: SUM_BLOCK, total: K } }, line: t.line });
          return { k: 'reduce', op: 'sum', index: bi, dim: { size: blocks }, body: { k: 'ref', name, args: [...free.map((s) => v(s.index)), v(bi)], ...at } };
        }
      }
    };
    out.push({ ...t, body: walk(t.body, t.indices.map((ix) => ({ index: ix.index, dim: ix.dim }))) });
  }
  return changed ? { ...prog, tensors: out } : prog;
}
