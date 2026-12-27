import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

it('bench.html draws the leaderboard from the committed data', async () => {
  document.body.innerHTML = '<div id="app"></div>';
  const data = JSON.parse(readFileSync('public/bench/spatial-v1.json', 'utf8'));
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => data })));
  await import('./page');
  await vi.waitFor(() => expect(document.querySelector('table')).not.toBeNull());
  const text = document.body.textContent ?? '';
  expect(text).toContain('Claude Code agent');
  expect(text).toContain('Restage a picture, turned boxes');
  expect(document.querySelectorAll('.example img').length).toBe(6);
});
