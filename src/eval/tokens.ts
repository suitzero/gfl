/**
 * Token counts. No tokenizer of a current model can be run offline, so this
 * uses Anthropic's published legacy tokenizer as a proxy: it is not the exact
 * count of any current model, but it treats digits, signs and symbols the way
 * byte-pair tokenizers do, which is what a comparison between spellings needs.
 */
import { countTokens as legacyCount } from '@anthropic-ai/tokenizer';

export function countTokens(text: string): number {
  return legacyCount(text);
}
