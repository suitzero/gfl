/**
 * Runs a PhotoSearch off the main thread, so the page stays responsive.
 * Messages in: SearchRequest. Messages out: SearchMessage.
 */
import { PhotoSearch, type SearchOptions, type SearchProgress } from './photoSearch';

/** Progress tagged with the run it belongs to, so the page can drop messages from a run it replaced. */
export type SearchMessage = SearchProgress & { run: number };

export type SearchRequest =
  | { type: 'start'; run: number; target: Float32Array; size: number; options: SearchOptions; timeLimitMs: number }
  | { type: 'stop' };

let generation = 0;

self.onmessage = (event: MessageEvent<SearchRequest>) => {
  const message = event.data;
  const id = ++generation;
  if (message.type !== 'start') return;
  const search = new PhotoSearch(message.target, message.size, message.options);
  const startedAt = performance.now();
  let lastPost = 0;
  const post = (done: boolean) => {
    const progress: SearchMessage = { run: message.run, scene: search.scene, error: search.error, evals: search.evals, done };
    (self as unknown as Worker).postMessage(progress);
  };
  const tick = () => {
    if (id !== generation) return;
    const more = search.step(40);
    const timeUp = performance.now() - startedAt > message.timeLimitMs;
    if (!more || timeUp) {
      post(true);
      return;
    }
    if (performance.now() - lastPost > 120) {
      lastPost = performance.now();
      post(false);
    }
    setTimeout(tick, 0);
  };
  setTimeout(tick, 0);
};
