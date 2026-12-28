/**
 * Runs a character-budget search off the main thread, for the budget page.
 * Messages in: BudgetRequest. Messages out: BudgetMessage.
 */
import { budgetSearch } from './budget';
import { shortProgram } from './shortScene';
import type { SearchScene } from './photoSearch';

export interface BudgetMessage {
  run: number;
  scene: SearchScene;
  source: string;
  error: number;
  done: boolean;
}

export type BudgetRequest =
  | { type: 'start'; run: number; target: Float32Array; size: number; maxChars: number; digits: number; seed: number; timeLimitMs: number }
  | { type: 'stop' };

let generation = 0;

self.onmessage = (event: MessageEvent<BudgetRequest>) => {
  const message = event.data;
  const id = ++generation;
  if (message.type !== 'start') return;
  const search = budgetSearch(message.target, message.size, { maxChars: message.maxChars, digits: message.digits, seed: message.seed });
  const startedAt = performance.now();
  let lastPost = 0;
  const post = (done: boolean) => {
    const out: BudgetMessage = { run: message.run, scene: search.scene, source: shortProgram(search.scene, message.digits), error: search.error, done };
    (self as unknown as Worker).postMessage(out);
  };
  const tick = () => {
    if (id !== generation) return;
    const more = search.step(40);
    if (!more || performance.now() - startedAt > message.timeLimitMs) {
      post(true);
      return;
    }
    if (performance.now() - lastPost > 150) {
      lastPost = performance.now();
      post(false);
    }
    setTimeout(tick, 0);
  };
  setTimeout(tick, 0);
};
