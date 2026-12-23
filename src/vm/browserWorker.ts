/** A Web Worker that renders grains for the anytime VM demo page. */
import { serveWorker } from './ports';
import type { ToWorker } from './grain';

const scope = self as unknown as {
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
};

serveWorker(
  (msg, transfer) => scope.postMessage(msg, transfer ?? []),
  (handler) => (scope.onmessage = (event) => handler(event.data)),
);
