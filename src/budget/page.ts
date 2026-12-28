/**
 * The character-budget page: for each target picture, the best GFL program the
 * search found under 60, 100, 150 ... characters, side by side, the curve of
 * error against length, and a live run on any picture at any budget.
 */
import '../bench/style.css';
import './style.css';
import type { BudgetResults, TargetResult } from '../inverse/budgetCli';
import { BUDGET_TARGETS } from '../inverse/budgetTargets';
import { drawSceneRGBA } from '../inverse/photoSearch';
import { entryScene } from '../inverse/budget';
import { gflChars } from '../inverse/charCount';
import { encodeShared } from '../playground/share';
import { canvasRGB, downscale, loadImageFile, squareCanvas } from '../inverse/photoImage';
import type { BudgetMessage, BudgetRequest } from '../inverse/budgetWorker';

const app = document.querySelector<HTMLDivElement>('#app')!;
const CELL = 96;
const LIVE_SIZE = 48;
const SHOW = 192;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function putPixels(canvas: HTMLCanvasElement, rgba: Uint8ClampedArray, size: number): void {
  canvas.width = canvas.height = size;
  const image = canvas.getContext('2d')!.createImageData(size, size);
  image.data.set(rgba);
  canvas.getContext('2d')!.putImageData(image, 0, 0);
}

function rgbToRGBA(rgb: Float32Array, size: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = rgb[i * 3]; out[i * 4 + 1] = rgb[i * 3 + 1]; out[i * 4 + 2] = rgb[i * 3 + 2]; out[i * 4 + 3] = 255;
  }
  return out;
}

const targetPaint = (id: string) => BUDGET_TARGETS.find((t) => t.id === id)!;
const playgroundLink = (source: string) => `./playground.html#${encodeShared(source)}`;

// ---------------------------------------------------------------- the curve

function meanCurve(d: BudgetResults): { budget: number; chars: number; rms: number }[] {
  return d.budgets.map((budget) => {
    const es = d.targets.map((t) => t.entries.find((e) => e.budget === budget)).filter((e) => e !== undefined);
    return {
      budget,
      chars: es.reduce((s, e) => s + e.chars, 0) / es.length,
      rms: es.reduce((s, e) => s + e.rms, 0) / es.length,
    };
  });
}

function chartSVG(d: BudgetResults, selected: string | null): string {
  const W = 640, H = 300, L = 48, R = 16, T = 12, B = 36;
  const maxX = Math.max(...d.budgets);
  const maxY = Math.ceil((Math.max(...d.targets.flatMap((t) => t.entries.map((e) => e.rms))) * 100) / 5) * 5 / 100;
  const x = (c: number) => L + (c / maxX) * (W - L - R);
  const y = (r: number) => T + (1 - r / maxY) * (H - T - B);
  const path = (pts: { chars: number; rms: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.chars).toFixed(1)},${y(p.rms).toFixed(1)}`).join('');
  const grid: string[] = [];
  for (let v = 0; v <= maxY + 1e-9; v += 0.05) {
    grid.push(`<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`);
  }
  for (const b of d.budgets) grid.push(`<text class="tick" x="${x(b)}" y="${H - B + 16}" text-anchor="middle">${b}</text>`);
  const lines = d.targets.map((t) => {
    const on = t.id === selected;
    const dots = on ? t.entries.map((e) => `<circle class="dot sel" cx="${x(e.chars)}" cy="${y(e.rms)}" r="4"><title>${esc(t.name)}: ${e.chars} characters, error ${pct(e.rms)}</title></circle>`).join('') : '';
    return `<path class="line ${on ? 'sel' : 'other'}" data-id="${t.id}" d="${path(t.entries)}"><title>${esc(t.name)}</title></path>${dots}`;
  });
  const mean = meanCurve(d);
  const meanDots = mean.map((m) => `<circle class="dot mean" cx="${x(m.chars)}" cy="${y(m.rms)}" r="4"><title>Mean of ${d.targets.length} targets under ${m.budget}: ${m.chars.toFixed(0)} characters, error ${pct(m.rms)}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Error against program length">
    ${grid.join('')}
    <line class="axis" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>
    <text class="tick" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">characters (budget)</text>
    ${lines.join('')}
    <path class="line mean" d="${path(mean)}"/>${meanDots}
  </svg>`;
}

// ---------------------------------------------------------------- the grid

function gridHTML(d: BudgetResults): string {
  const head = `<tr><th>target</th>${d.budgets.map((b) => `<th>≤ ${b}</th>`).join('')}<th>no cap</th></tr>`;
  const rows = d.targets.map((t) => {
    const cells = d.budgets.map((b) => {
      const e = t.entries.find((x) => x.budget === b);
      if (!e) return '<td class="dim">none fits</td>';
      return `<td><canvas class="cell" data-source="${esc(e.source)}" data-target="${t.id}" data-label="${esc(`${t.name}, budget ${b}`)}" width="${CELL}" height="${CELL}"></canvas>
        <div class="cap"><b>${pct(e.rms)}</b> ${e.chars} ch${e.carried ? ' <span class="dim" title="No run under this budget beat the program from the smaller budget, so it is reused">=</span>' : ''}</div></td>`;
    }).join('');
    const known = t.sourceChars ? `<div class="cap dim">known program: ${t.sourceChars} ch</div>` : '';
    return `<tr><th class="rowhead"><canvas class="target" data-target="${t.id}" width="${CELL}" height="${CELL}"></canvas><div class="cap">${esc(t.name)}</div>${known}</th>${cells}
      <td><canvas class="cell" data-source="${esc(t.free.source)}" data-target="${t.id}" data-label="${esc(`${t.name}, no character cap`)}" width="${CELL}" height="${CELL}"></canvas><div class="cap"><b>${pct(t.free.rms)}</b> ${t.free.chars} ch</div></td></tr>`;
  }).join('');
  return `<div class="scroll"><table class="grid">${head}${rows}</table></div>`;
}

function drawGrid(): void {
  document.querySelectorAll<HTMLCanvasElement>('canvas.target').forEach((c) => {
    putPixels(c, rgbToRGBA(targetPaint(c.dataset.target!).paint(CELL), CELL), CELL);
  });
  document.querySelectorAll<HTMLCanvasElement>('canvas.cell').forEach((c) => {
    try {
      putPixels(c, drawSceneRGBA(entryScene(c.dataset.source!), CELL), CELL);
    } catch {
      c.replaceWith(Object.assign(document.createElement('span'), { textContent: 'cannot draw', className: 'dim' }));
    }
  });
}

// ---------------------------------------------------------------- page

function render(d: BudgetResults): void {
  const mean = meanCurve(d);
  const first = mean[0], at100 = mean.find((m) => m.budget === 100), last = mean[mean.length - 1];
  const freeMean = d.targets.reduce((s, t) => s + t.free.chars, 0) / d.targets.length;
  app.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> under a budget</div>
    <span class="dim">photo → shortest program that still looks like it</span>
    <nav><a href="./">Photo search</a><a href="./games.html">Games</a><a href="./playground.html">Playground</a><a href="https://github.com/suitzero/gfl/blob/main/docs/char-budget.md">Write-up</a></nav>
  </header>
  <main>
    <h1>How close can ${d.budgets[1] ?? 100} characters get?</h1>
    <p class="lead">For each picture, the search gets a hard cap on program length, ${d.budgets.join(', ')} characters, and finds the GFL program that looks most like the picture without going over. Every program below was parsed, rendered by the reference renderer at ${d.verifySize} × ${d.verifySize}, and scored there. The score is the root mean square pixel error, in percent of full scale: lower is closer.</p>
    <div class="cards">
      <div class="card"><b>${pct(first.rms)}</b>mean error at ≤ ${first.budget} characters</div>
      ${at100 ? `<div class="card"><b>${pct(at100.rms)}</b>mean error at ≤ 100</div>` : ''}
      <div class="card"><b>${pct(last.rms)}</b>mean error at ≤ ${last.budget}</div>
      <div class="card"><b>${freeMean.toFixed(0)}</b>characters the uncapped search used, on average</div>
    </div>

    <h2>Error against length</h2>
    <p class="dim">Each gray line is one picture; the bold line is the mean of all ${d.targets.length}. Pick a picture to follow it.</p>
    <div class="picker">${d.targets.map((t) => `<button data-pick="${t.id}">${esc(t.name)}</button>`).join('')}</div>
    <div id="chart">${chartSVG(d, null)}</div>

    <h2>Side by side</h2>
    <p class="dim">Click any picture to see its program. <span title="carried">=</span> marks a budget where no run beat the smaller budget's program, so that program is reused.</p>
    ${gridHTML(d)}
    <div id="code" class="codebox dim">Click a picture above.</div>

    <h2>Try a picture</h2>
    <p class="dim">Runs the same capped search in your browser for up to 8 seconds, scored at ${LIVE_SIZE} × ${LIVE_SIZE} by the search itself. Budgets up to 200 round to one decimal, larger ones to two.</p>
    <div class="live">
      <div>
        <div class="picker" id="liveTargets">${BUDGET_TARGETS.map((t) => `<button data-live="${t.id}">${esc(t.name)}</button>`).join('')}
          <label class="upload">Your photo <input type="file" id="file" accept="image/*"></label></div>
        <label>Budget <input type="number" id="budget" min="40" max="2000" step="10" value="100"> characters</label>
        <button id="run" disabled>Run</button>
        <span id="status" class="dim">Pick a picture.</span>
      </div>
      <div class="pair"><figure><canvas id="liveTarget" width="${SHOW}" height="${SHOW}"></canvas><figcaption>target</figcaption></figure>
        <figure><canvas id="liveResult" width="${SHOW}" height="${SHOW}"></canvas><figcaption id="liveCaption">program</figcaption></figure></div>
      <pre id="liveCode" class="wrap"></pre>
    </div>

    <h2>What counts as a character</h2>
    <p>The program is rebuilt from its tokens with comments removed and a space kept only where two words would otherwise run together. Layout is free; every character the parser reads costs one. <code>0.5</code> costs 3 and <code>.5</code> costs 2. A program that does not parse has no score.</p>
    <footer>Settings: ${d.rounds} search rounds per run, seeds ${d.seeds.join(', ')}, ${d.digits.join(' and ')} decimals, search at 48 px. Re-check every entry with <code>gfl budget check public/budget/results.json</code>. Code in <a href="https://github.com/suitzero/gfl/tree/main/src/inverse">src/inverse</a>.</footer>
  </main>`;

  drawGrid();
  const chart = document.querySelector('#chart')!;
  document.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const on = b.classList.toggle('on');
    document.querySelectorAll('[data-pick]').forEach((o) => o !== b && o.classList.remove('on'));
    chart.innerHTML = chartSVG(d, on ? b.dataset.pick! : null);
  }));
  const code = document.querySelector<HTMLDivElement>('#code')!;
  app.addEventListener('click', (ev) => {
    const c = (ev.target as HTMLElement).closest<HTMLCanvasElement>('canvas.cell');
    if (!c) return;
    const source = c.dataset.source!;
    code.classList.remove('dim');
    code.innerHTML = `<b>${esc(c.dataset.label!)}</b> · ${gflChars(source)} characters · <a href="${playgroundLink(source)}">open in playground</a><pre class="wrap">${esc(source)}</pre>`;
  });
  setupLive();
}

// ---------------------------------------------------------------- live run

function setupLive(): void {
  const targetCanvas = document.querySelector<HTMLCanvasElement>('#liveTarget')!;
  const resultCanvas = document.querySelector<HTMLCanvasElement>('#liveResult')!;
  const caption = document.querySelector<HTMLElement>('#liveCaption')!;
  const status = document.querySelector<HTMLElement>('#status')!;
  const codeBox = document.querySelector<HTMLPreElement>('#liveCode')!;
  const runButton = document.querySelector<HTMLButtonElement>('#run')!;
  const budgetInput = document.querySelector<HTMLInputElement>('#budget')!;
  let target: Float32Array | null = null;
  let worker: Worker | null = null;
  let run = 0;

  const setTarget = (rgbAtShow: Uint8ClampedArray, small: Float32Array) => {
    putPixels(targetCanvas, rgbAtShow, SHOW);
    target = small;
    runButton.disabled = false;
    status.textContent = 'Ready.';
  };
  document.querySelectorAll<HTMLButtonElement>('[data-live]').forEach((b) => b.addEventListener('click', () => {
    const t = targetPaint(b.dataset.live!);
    setTarget(rgbToRGBA(t.paint(SHOW), SHOW), t.paint(LIVE_SIZE));
  }));
  document.querySelector<HTMLInputElement>('#file')!.addEventListener('change', async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const img = await loadImageFile(file);
      const square = squareCanvas(img, img.naturalWidth, img.naturalHeight, SHOW);
      setTarget(square.getContext('2d')!.getImageData(0, 0, SHOW, SHOW).data, canvasRGB(downscale(square, LIVE_SIZE)));
    } catch (e) {
      status.textContent = (e as Error).message;
    }
  });
  runButton.addEventListener('click', () => {
    if (!target) return;
    const maxChars = Math.max(40, Number(budgetInput.value) || 100);
    worker?.terminate();
    worker = new Worker(new URL('../inverse/budgetWorker.ts', import.meta.url), { type: 'module' });
    const id = ++run;
    status.textContent = 'Searching…';
    worker.onmessage = (ev: MessageEvent<BudgetMessage>) => {
      const m = ev.data;
      if (m.run !== id) return;
      if (m.source) {
        putPixels(resultCanvas, drawSceneRGBA(m.scene, SHOW), SHOW);
        codeBox.textContent = m.source;
      }
      caption.textContent = `${m.source ? gflChars(m.source) : 0} / ${maxChars} characters · error ${pct(Math.sqrt(m.error))}`;
      if (m.done) {
        status.innerHTML = m.source ? `Done. <a href="${playgroundLink(m.source)}">Open in playground</a>` : 'Done: nothing fits that budget.';
      }
    };
    const request: BudgetRequest = {
      type: 'start', run: id, target, size: LIVE_SIZE, maxChars, digits: maxChars <= 200 ? 1 : 2,
      seed: Math.floor(Math.random() * 2 ** 31), timeLimitMs: 8000,
    };
    worker.postMessage(request);
  });
}

fetch(`./budget/results.json`)
  .then((r) => r.json() as Promise<BudgetResults>)
  .then(render)
  .catch((e) => (app.innerHTML = `<main><p>Could not load the results: ${esc(String(e))}</p></main>`));

export type { TargetResult };
