// Counts the texts written by `gfl rel texts` with two tokenizers:
// o200k_base (GPT-4o's, a current model's real tokenizer, via js-tiktoken) and
// Anthropic's legacy tokenizer (a proxy; no current Claude tokenizer runs offline).
// Usage: node count-tokens.mjs texts.json   (needs `npm i js-tiktoken` somewhere on NODE_PATH)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { getEncoding } = require('js-tiktoken');
const { countTokens: legacy } = require('@anthropic-ai/tokenizer');
const o200k = getEncoding('o200k_base');
const tok = { o200k: (s) => o200k.encode(s).length, legacy: (s) => legacy(s) };
const t = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const out = {};
for (const [name, f] of Object.entries(tok)) {
  const row = {};
  for (const syn of ['coordinate', 'relational']) {
    row[syn] = {
      guide: f(t.guides[syn]),
      scene: +mean(t.tasks.map((x) => f(x[syn].start))).toFixed(1),
      sceneChars: +mean(t.tasks.map((x) => x[syn].start.length)).toFixed(1),
      minimalEdit: +mean(t.tasks.map((x) => f(x[syn].edit))).toFixed(1),
      editLines: +mean(t.tasks.map((x) => x[syn].edit.split('\n').filter(Boolean).length)).toFixed(2),
    };
  }
  out[name] = row;
}
const byFile = {};
for (const a of t.answers) (byFile[a.file] ??= []).push(a);
out.answers = Object.fromEntries(Object.entries(byFile).map(([file, as]) => [file.split('/').pop(), {
  n: as.length, o200k: +mean(as.map((a) => tok.o200k(a.program))).toFixed(1), legacy: +mean(as.map((a) => tok.legacy(a.program))).toFixed(1),
}]));
console.log(JSON.stringify(out, null, 1));
