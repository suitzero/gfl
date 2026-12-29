// @vitest-environment jsdom
import { beforeAll, describe, expect, test } from 'vitest';
import { mountDiagram } from './diagramUI';
import { DIAGRAM_LEVELS } from './levels';
import { mountCodesign, mountFunctor, mountGalois, mountKanPaint, mountKanTest } from './smallUI';
import { CORRECT } from './functor';
import { forced, L9_OBS } from './kan';

beforeAll(() => {
  // jsdom has no 2D canvas; the game only needs these calls.
  HTMLCanvasElement.prototype.getContext = function () {
    return { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => {} };
  } as never;
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
});

const click = (el: Element | null) => { expect(el).not.toBeNull(); el!.dispatchEvent(new MouseEvent('click', { bubbles: true })); };

describe('pages mount and can be solved by clicking', () => {
  test('level 1 by clicking boxes onto the wire', () => {
    const root = document.createElement('div');
    let done = false;
    mountDiagram(root, DIAGRAM_LEVELS[0], () => (done = true));
    for (const id of ['right', 'up', 'red']) click(root.querySelector(`[data-add="${id}"]`));
    expect(done).toBe(true);
    click(root.querySelector('[data-remove="0:0|0"]'));
    expect(root.querySelector('#verdict')!.textContent).toContain('달라');
  });
  test('level 4 with a crossing and a box after it', () => {
    const root = document.createElement('div');
    let done = false;
    mountDiagram(root, DIAGRAM_LEVELS[3], () => (done = true));
    click(root.querySelector('[data-add="up"]'));
    click(root.querySelector('[data-cross]'));
    click(root.querySelector('[data-select="0:1"]'));
    click(root.querySelector('[data-add="blue"]'));
    expect(done).toBe(true);
  });
  test('level 5 with the loop', () => {
    const root = document.createElement('div');
    let done = false;
    mountDiagram(root, DIAGRAM_LEVELS[4], () => (done = true));
    click(root.querySelector('[data-add="right"]'));
    click(root.querySelector('[data-add="up"]'));
    click(root.querySelector('[data-pass="1"]'));
    click(root.querySelector('[data-pass="1"]'));
    expect(done).toBe(true);
  });
  test('functor, Galois, co-design and Kan pages', () => {
    let n = 0;
    const f = document.createElement('div');
    mountFunctor(f, () => n++);
    for (const [a, b] of Object.entries(CORRECT)) {
      const sel = f.querySelector<HTMLSelectElement>(`[data-map="${a}"]`)!;
      sel.value = b;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    expect(n).toBe(1);

    const g = document.createElement('div');
    mountGalois(g, () => n++);
    const set = (k: string, target: number) => {
      const cur = () => Number(g.querySelector(`#${k}`)!.textContent);
      while (cur() < target) click(g.querySelector(`[data-d="${k}:1"]`));
      while (cur() > target) click(g.querySelector(`[data-d="${k}:-1"]`));
    };
    for (const [u, d] of [[3, 2], [5, 4], [4, 4]]) {
      set('up', u); set('down', d);
      const next = g.querySelector('[data-next]');
      if (next) click(next);
    }
    expect(n).toBe(2);

    const c = document.createElement('div');
    mountCodesign(c, () => n++);
    const goal = [[true, true, true], [false, true, true], [false, false, true]];
    goal.forEach((row, i) => row.forEach((v, j) => { click(c.querySelector(`[data-c="${i}:${j}"]`)); if (!v) click(c.querySelector(`[data-c="${i}:${j}"]`)); }));
    expect(n).toBe(3);

    const k = document.createElement('div');
    mountKanPaint(k, () => n++);
    forced(L9_OBS).forEach((v, i) => {
      if (v === null || L9_OBS.has(i)) return;
      click(k.querySelector(`[data-k="${i}"]`));
      if (!v) click(k.querySelector(`[data-k="${i}"]`));
    });
    click(k.querySelector('#check'));
    expect(n).toBe(4);

    const t = document.createElement('div');
    mountKanTest(t, () => n++);
    for (let step = 0; step < 14; step++) {
      click(t.querySelector('#hint'));
      const m = t.querySelector('#kmsg')!.textContent!.match(/(\d)주, 아래에서 (\d)번째/);
      if (!m) break;
      const i = (Number(m[2]) - 1) * 6 + Number(m[1]) - 1;
      click(t.querySelector(`[data-k="${i}"]`));
    }
    expect(n).toBe(5);
  });
});
