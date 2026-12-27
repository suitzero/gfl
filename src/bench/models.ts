/**
 * Calling a model: Anthropic, OpenAI (and anything that speaks its chat API,
 * such as a local server or a router) and Gemini, by plain HTTPS with a key
 * from the environment. Every call returns the reply text and token counts.
 */
import type { Picture } from './prompt';

export type Provider = 'anthropic' | 'openai' | 'gemini' | 'compatible';
export const PROVIDERS: Provider[] = ['anthropic', 'openai', 'gemini', 'compatible'];

/** One turn: text and pictures from the user, or text from the model. */
export type Turn = { role: 'user'; text: string; pictures: Picture[] } | { role: 'model'; text: string };

export interface ModelConfig {
  provider: Provider;
  model: string;
  baseUrl?: string;
  apiKey?: string;
  maxTokens: number;
  temperature?: number;
}

export interface Reply {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export const KEY_ENV: Record<Provider, string> = {
  anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', compatible: 'OPENAI_COMPATIBLE_API_KEY',
};

const DEFAULT_URL: Record<Provider, string> = {
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  compatible: 'http://localhost:11434/v1',
};

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    if (res.ok) return res.json();
    const text = await res.text();
    // Rate limits and overloads are worth waiting for; anything else is a mistake to show.
    if ((res.status === 429 || res.status >= 500) && attempt < 6) {
      await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
      continue;
    }
    throw new Error(`${res.status} from ${new URL(url).host}: ${text.slice(0, 500)}`);
  }
}

async function anthropic(c: ModelConfig, system: string, turns: Turn[]): Promise<Reply> {
  const messages = turns.map((t) => t.role === 'model'
    ? { role: 'assistant', content: t.text }
    : { role: 'user', content: [...t.pictures.map((p) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b64(p.png) } })), { type: 'text', text: t.text }] });
  const body: Record<string, unknown> = { model: c.model, max_tokens: c.maxTokens, system, messages };
  if (c.temperature !== undefined) body.temperature = c.temperature;
  const r = await post(`${c.baseUrl ?? DEFAULT_URL.anthropic}/v1/messages`, { 'x-api-key': c.apiKey ?? '', 'anthropic-version': '2023-06-01' }, body);
  const text = (r.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n');
  return { text, inputTokens: r.usage?.input_tokens ?? 0, outputTokens: r.usage?.output_tokens ?? 0 };
}

async function openai(c: ModelConfig, system: string, turns: Turn[]): Promise<Reply> {
  const messages = [{ role: 'system', content: system }, ...turns.map((t) => t.role === 'model'
    ? { role: 'assistant', content: t.text }
    : { role: 'user', content: [...t.pictures.map((p) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${b64(p.png)}` } })), { type: 'text', text: t.text }] })];
  const body: Record<string, unknown> = { model: c.model, messages };
  // OpenAI's own API takes max_completion_tokens (which also covers reasoning); other servers mostly know max_tokens.
  body[c.provider === 'openai' ? 'max_completion_tokens' : 'max_tokens'] = c.maxTokens;
  if (c.temperature !== undefined) body.temperature = c.temperature;
  const headers: Record<string, string> = c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {};
  const r = await post(`${c.baseUrl ?? DEFAULT_URL[c.provider]}/chat/completions`, headers, body);
  const content = r.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map((x: any) => x.text ?? '').join('') : '';
  return { text, inputTokens: r.usage?.prompt_tokens ?? 0, outputTokens: r.usage?.completion_tokens ?? 0 };
}

async function gemini(c: ModelConfig, system: string, turns: Turn[]): Promise<Reply> {
  const contents = turns.map((t) => t.role === 'model'
    ? { role: 'model', parts: [{ text: t.text }] }
    : { role: 'user', parts: [...t.pictures.map((p) => ({ inline_data: { mime_type: 'image/png', data: b64(p.png) } })), { text: t.text }] });
  const generationConfig: Record<string, unknown> = { maxOutputTokens: c.maxTokens };
  if (c.temperature !== undefined) generationConfig.temperature = c.temperature;
  const r = await post(`${c.baseUrl ?? DEFAULT_URL.gemini}/models/${encodeURIComponent(c.model)}:generateContent`, { 'x-goog-api-key': c.apiKey ?? '' }, {
    systemInstruction: { parts: [{ text: system }] }, contents, generationConfig,
  });
  const text = (r.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
  const u = r.usageMetadata ?? {};
  return { text, inputTokens: u.promptTokenCount ?? 0, outputTokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
}

export function callModel(c: ModelConfig, system: string, turns: Turn[]): Promise<Reply> {
  switch (c.provider) {
    case 'anthropic': return anthropic(c, system, turns);
    case 'openai': case 'compatible': return openai(c, system, turns);
    case 'gemini': return gemini(c, system, turns);
  }
}
