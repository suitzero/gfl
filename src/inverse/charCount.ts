/**
 * How long a GFL program is, for character budgets.
 *
 * The count is taken on the program's minified form, rebuilt from its tokens:
 * comments are gone, and a single space is kept only between two atoms
 * (numbers, symbols, keywords) that would otherwise run together. Brackets and
 * strings need no space around them. So layout, indentation and comments are
 * free, and everything the parser actually reads costs one character per
 * character as written: `0.5` costs 3 and `.5` costs 2, because both are
 * legal spellings the author chose. Nothing else is normalized.
 *
 * A program that does not parse has no length here: budget entries must
 * parse and render (see budgetRun.ts), so a count is only ever taken on a
 * program that the reference parser accepts.
 */
import { tokenize, type Token } from '../gfl/reader';

const isAtom = (t: Token) => t.type === 'NUMBER' || t.type === 'SYMBOL' || t.type === 'KEYWORD';

function tokenText(t: Token): string {
  switch (t.type) {
    case 'KEYWORD': return `:${t.value}`;
    case 'STRING': return `"${t.value}"`;
    default: return t.value;
  }
}

/** The program with comments and every space that the reader does not need removed. */
export function minifyGFL(source: string): string {
  const tokens = tokenize(source);
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    if (i > 0 && isAtom(tokens[i - 1]) && isAtom(tokens[i])) out += ' ';
    out += tokenText(tokens[i]);
  }
  return out;
}

/** Character count of a program: the length of its minified form, in characters (code points). */
export function gflChars(source: string): number {
  return [...minifyGFL(source)].length;
}
