/**
 * Lengths for comparing rules written in GFL and in Python, on the same footing:
 * comments, docstrings and spare layout are free in both. GFL is minified (the
 * character-budget rule); Python has comments, docstrings and blank lines
 * removed and indentation kept, since Python needs it. Tokens use the same
 * legacy tokenizer as the other benchmarks (src/eval/tokens.ts).
 */
import { spawnSync } from 'node:child_process';
import { countTokens } from '../eval/tokens';

const STRIP = String.raw`
import sys, io, tokenize
src = sys.stdin.read()
out, prev, last_line = [], tokenize.INDENT, -1
for tok in tokenize.generate_tokens(io.StringIO(src).readline):
    t, s = tok.type, tok.string
    if t == tokenize.COMMENT: continue
    if t == tokenize.STRING and prev in (tokenize.INDENT, tokenize.DEDENT, tokenize.NEWLINE, tokenize.NL): 
        prev = t; continue
    out.append(tok)
    if t not in (tokenize.NL,): prev = t
text = tokenize.untokenize(out)
lines = [l.rstrip() for l in text.splitlines()]
print('\n'.join(l for l in lines if l.strip()))
`;

/** Python source without comments, docstrings and blank lines. */
export function stripPython(source: string): string {
  const r = spawnSync('python3', ['-I', '-B', '-c', STRIP], { input: source, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trimEnd();
}

export interface Length { chars: number; tokens: number }

export const lengthOf = (text: string): Length => ({ chars: text.length, tokens: countTokens(text) });
