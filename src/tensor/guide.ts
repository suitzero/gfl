/** The guide an agent gets for writing GFL tensor fields. Kept short: its length is part of what the benchmark measures. */
export const GUIDE = `# GFL tensor fields

A program defines arrays (tensors) as pure functions of their indices. Each
element is computed on its own, like a pixel of a shader, in float32.

## Forms

    (dim T 8)                    a size; the checker may set it to other values
    (const eps 1e-5)             a named number
    (input x [T D])              an input array; [] for a scalar
    (define (sq u) (* u u))      an expression macro; arguments may be array names
    (define (norm out in g b)    a block of tensors written once: (norm y x g1 b1)
      (tensor mu [t T] ...)      defines y, and names its other tensors y_mu ...;
      (tensor out [t T] [d D] ...))  arguments may be arrays, dims or numbers
    (tensor y [i T] [j D] EXPR)  y has shape [T D]; i and j are its indices
    (view xh [T H E] x)          x's elements in another shape, same order (last index
                                 fastest): (xh t h c) is (x t (+ (* h E) c)); a view can
                                 also be the output, so a tensor of shape [T H E] gives [T D]
    (output y)                   the result

Arrays must be defined before they are used. There are no loops or
assignments: a tensor's body says what one element is.

## Expressions

- numbers, \`inf\`, consts, index names (their value as a number), dim names
  (their size as a number)
- read an element: \`(x i j)\`; indices may be expressions, e.g. \`(x i (+ (* h E) c))\`,
  and must be whole numbers inside the array
- \`+ - *\` (two or more arguments), \`/\`, \`(- a)\`, \`neg exp log sqrt tanh abs floor\`,
  \`pow\`, \`mod\`, \`(max a b ...)\`, \`(min a b ...)\`
- comparisons \`< <= > >= ==\` give 1 or 0; \`(if c a b)\` evaluates only the branch taken
- reductions over a new index: \`(sum [k D] EXPR)\`, \`(max [k D] EXPR)\`, \`(min [k D] EXPR)\`
- \`;\` starts a comment

## Example

Mean of each row, then each element's distance from its row's mean, and the
largest distance per row:

    (dim N 4) (dim M 6)
    (input a [N M])
    (tensor mean [r N] (/ (sum [c M] (a r c)) M))
    (tensor dist [r N] [c M] (abs (- (a r c) (mean r))))
    (tensor far [r N] (max [c M] (dist r c)))
    (output far)

Computing something once per row (like \`mean\`) as its own tensor keeps it
from being recomputed for every element that uses it.
`;
