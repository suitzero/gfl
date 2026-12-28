/**
 * Token counts in the browser, without WebAssembly.
 *
 * The same proxy as `src/eval/tokens.ts`: Anthropic's published legacy
 * tokenizer. That one runs on tiktoken's WebAssembly build, which a static
 * page cannot load easily, so this is a small byte-pair encoder in plain
 * TypeScript over the same ranks. `tokens.test.ts` checks that it gives the
 * same counts as the package.
 */

/** The tokenizer's data file, as the package ships it. */
export interface TokenizerData {
  pat_str: string;
  bpe_ranks: string;
}

/** Byte strings are kept as Latin-1 strings, one character per byte, so they can be Map keys. */
function bytesKey(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return s;
}

function base64Bytes(b64: string): string {
  return atob(b64);
}

export class Tokenizer {
  private readonly ranks = new Map<string, number>();
  private readonly pattern: RegExp;
  private readonly encoder = new TextEncoder();

  constructor(data: TokenizerData) {
    // "! 5 tok tok ...": a placeholder, the rank of the first token, then base64 tokens with consecutive ranks.
    const parts = data.bpe_ranks.split(' ');
    let rank = Number(parts[1]);
    for (let i = 2; i < parts.length; i++) this.ranks.set(base64Bytes(parts[i]), rank++);
    this.pattern = new RegExp(data.pat_str, 'gu');
  }

  /** Number of tokens in `text`, normalized like the package does (NFKC). */
  count(text: string): number {
    let n = 0;
    for (const m of text.normalize('NFKC').matchAll(this.pattern)) n += this.pieceCount(bytesKey(this.encoder.encode(m[0])));
    return n;
  }

  private pieceCount(piece: string): number {
    if (this.ranks.has(piece)) return 1;
    // Merge the neighboring pair with the lowest rank until no pair is a token.
    const parts = [...piece];
    for (;;) {
      let best = Infinity;
      let at = -1;
      for (let i = 0; i + 1 < parts.length; i++) {
        const r = this.ranks.get(parts[i] + parts[i + 1]);
        if (r !== undefined && r < best) { best = r; at = i; }
      }
      if (at < 0) return parts.length;
      parts.splice(at, 2, parts[at] + parts[at + 1]);
    }
  }
}

let shared: Promise<Tokenizer> | null = null;

/** Loads the ranks (about 700 KB) once, on first use. */
export function loadTokenizer(): Promise<Tokenizer> {
  shared ??= import('@anthropic-ai/tokenizer/dist/cjs/claude.json').then((m) => new Tokenizer((m.default ?? m) as TokenizerData));
  return shared;
}
