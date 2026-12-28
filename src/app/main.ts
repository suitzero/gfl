/**
 * Research demo: photo → GFL program.
 *
 * The visitor picks a picture; a PhotoSearch (in a web worker) looks for a short
 * GFL program whose render resembles it, and the page shows the program, its
 * render and a link that opens it in the playground. A program pasted under
 * "Start from a program" seeds the search; that is where a vision model's guess
 * will go once there is one.
 */
import './style.css';
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import {
  PhotoSearch, drawSceneRGBA, programText, sceneFromProgram, shapeCount, tidyShape,
  type SearchOptions, type SearchProgress, type SearchScene, type Shape,
} from '../inverse/photoSearch';
import { canvasRGB, downscale, loadImageFile, squareCanvas } from '../inverse/photoImage';
import { encodeShared } from '../playground/share';
import type { SearchMessage, SearchRequest } from '../inverse/searchWorker';

/** Side of the image the search compares against. */
const SEARCH_SIZE = 64;
const SHOW_SIZE = 256;
const PREVIEW_SIZE = 128;
const REFERENCE_SIZE = 160;
const TIME_LIMIT_MS = 30_000;

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> Photo → program</div>
    <nav>
      <a href="./playground.html">Playground</a>
      <a href="./budget.html">Character budgets</a>
      <a href="./games.html">Games</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="page">
    <p class="intro">
      Pick a photo. Your browser searches for a short GFL program, made of colored spheres and boxes in front of a
      backdrop, whose render looks like it. Nothing is uploaded. A single object on a plain background works best;
      a busy photo only comes out as rough blobs of color.
    </p>

    <section class="pick">
      <label class="button primary" for="photo">Choose a photo</label>
      <input type="file" id="photo" accept="image/*" hidden />
      <span class="dim">or try</span>
      <button data-sample="snowman">Snowman</button>
      <button data-sample="apple">Apple</button>
      <button data-sample="sunset">Sunset</button>
    </section>

    <section class="settings">
      <label>
        <span>Shapes, at most <b id="shapes-value"></b></span>
        <input type="range" id="shapes" min="1" max="30" value="12" />
      </label>
      <label>
        <span>Shorter code <span class="dim">↔</span> closer match</span>
        <input type="range" id="detail" min="0" max="100" value="52" />
      </label>
      <details id="start-box">
        <summary>Start from a program</summary>
        <p class="dim">
          Paste GFL here and the search refines it instead of starting from nothing, for example a program
          a vision model wrote for this photo. It can adjust spheres, boxes moved with <code>translate</code>,
          boxes turned with <code>rotate :axis [0 0 1]</code>, colors and a backdrop plane.
        </p>
        <textarea id="start" rows="5" spellcheck="false" autocapitalize="off" placeholder="(scene (material :color &quot;red&quot; (sphere :radius 0.8)))"></textarea>
      </details>
      <div class="run">
        <button id="again" disabled>Search again</button>
        <button id="stop" disabled>Stop</button>
        <span class="status" id="status">Pick a photo or a sample to start.</span>
      </div>
    </section>

    <section class="views">
      <figure>
        <canvas id="target" width="${SHOW_SIZE}" height="${SHOW_SIZE}"></canvas>
        <figcaption>Target</figcaption>
      </figure>
      <figure>
        <canvas id="result" width="${PREVIEW_SIZE}" height="${PREVIEW_SIZE}"></canvas>
        <figcaption id="result-caption">GFL render</figcaption>
      </figure>
    </section>
    <div class="stats" id="stats"></div>

    <section class="code-box">
      <div class="code-bar">
        <b>GFL program</b>
        <span class="spacer"></span>
        <button id="copy" disabled>Copy</button>
        <a class="button" id="open" aria-disabled="true">Open in playground</a>
      </div>
      <pre id="code" class="code">; The program shows up here.</pre>
    </section>
  </main>
`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const targetCanvas = $<HTMLCanvasElement>('target');
const resultCanvas = $<HTMLCanvasElement>('result');
const shapesInput = $<HTMLInputElement>('shapes');
const detailInput = $<HTMLInputElement>('detail');
const startInput = $<HTMLTextAreaElement>('start');
const status = $<HTMLSpanElement>('status');
const codeView = $<HTMLPreElement>('code');
const openLink = $<HTMLAnchorElement>('open');

let target: Float32Array | null = null;
let run = 0;
let startedAt = 0;
let best: SearchProgress | null = null;
let worker: Worker | null = null;
let workerBroken = false;
let mainThreadTimer = 0;

const maxShapes = () => Number(shapesInput.value);
/** Slider 0..100 to the per-shape penalty, from 0.006 (short) down to 0.00003 (detailed). */
const lambda = () => 10 ** (-2.2 - (2.3 * Number(detailInput.value)) / 100);

function setStatus(text: string, kind: '' | 'error' = ''): void {
  status.textContent = text;
  status.className = `status ${kind}`;
}

function putPixels(canvas: HTMLCanvasElement, pixels: Uint8ClampedArray, size: number): void {
  canvas.width = canvas.height = size;
  const image = canvas.getContext('2d')!.createImageData(size, size);
  image.data.set(pixels);
  canvas.getContext('2d')!.putImageData(image, 0, 0);
}

function blankResult(): void {
  const ctx = resultCanvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, resultCanvas.width, resultCanvas.height);
}
blankResult();

// ---------------------------------------------------------------- target

function setTarget(source: CanvasImageSource, width: number, height: number): void {
  const square = squareCanvas(source, width, height, SHOW_SIZE);
  targetCanvas.getContext('2d')!.drawImage(square, 0, 0);
  target = canvasRGB(downscale(square, SEARCH_SIZE));
  $<HTMLButtonElement>('again').disabled = false;
  startSearch();
}

$<HTMLInputElement>('photo').addEventListener('change', async (event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const img = await loadImageFile(file);
    setTarget(img, img.naturalWidth, img.naturalHeight);
  } catch (err) {
    setStatus((err as Error).message, 'error');
  }
});

const SNOWMAN: SearchScene = {
  backdrop: { color: 12, tilt: 2 },
  shapes: ([
    { kind: 'sphere', center: [0, -0.8, 0], size: [0.65, 0, 0], angle: 0, color: 7 },
    { kind: 'sphere', center: [0, 0.1, 0.1], size: [0.45, 0, 0], angle: 0, color: 7 },
    { kind: 'sphere', center: [0, 0.75, 0.2], size: [0.32, 0, 0], angle: 0, color: 7 },
    { kind: 'box', center: [0.2, 0.75, 0.5], size: [0.14, 0.04, 0.04], angle: -0.1, color: 9 },
    { kind: 'box', center: [0, 1.12, 0.2], size: [0.26, 0.14, 0.22], angle: 0.15, color: 0 },
  ] as Shape[]).map(tidyShape),
};

function drawnSample(name: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHOW_SIZE;
  const ctx = canvas.getContext('2d')!;
  const S = SHOW_SIZE;
  if (name === 'snowman') {
    putPixels(canvas, drawSceneRGBA(SNOWMAN, S), S);
  } else if (name === 'apple') {
    const wall = ctx.createLinearGradient(0, 0, 0, S);
    wall.addColorStop(0, '#e9e4dc');
    wall.addColorStop(1, '#bdb6ab');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(S * 0.52, S * 0.8, S * 0.3, S * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    const apple = ctx.createRadialGradient(S * 0.42, S * 0.42, S * 0.03, S * 0.5, S * 0.55, S * 0.32);
    apple.addColorStop(0, '#ff6a6a');
    apple.addColorStop(0.6, '#d0101e');
    apple.addColorStop(1, '#6e0710');
    ctx.fillStyle = apple;
    ctx.beginPath();
    ctx.arc(S * 0.5, S * 0.55, S * 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(S * 0.49, S * 0.2, S * 0.025, S * 0.1);
    ctx.fillStyle = '#2f9a3a';
    ctx.beginPath();
    ctx.ellipse(S * 0.58, S * 0.24, S * 0.08, S * 0.035, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, S * 0.62);
    sky.addColorStop(0, '#2b2160');
    sky.addColorStop(0.6, '#d9536b');
    sky.addColorStop(1, '#ffb15c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, S, S * 0.62);
    ctx.fillStyle = '#ffe680';
    ctx.beginPath();
    ctx.arc(S * 0.5, S * 0.58, S * 0.14, 0, Math.PI * 2);
    ctx.fill();
    const sea = ctx.createLinearGradient(0, S * 0.62, 0, S);
    sea.addColorStop(0, '#1f3b73');
    sea.addColorStop(1, '#0c1730');
    ctx.fillStyle = sea;
    ctx.fillRect(0, S * 0.62, S, S * 0.38);
    ctx.fillStyle = 'rgba(255, 210, 120, 0.6)';
    for (let i = 0; i < 6; i++) ctx.fillRect(S * (0.42 + (i % 2) * 0.03), S * (0.66 + i * 0.045), S * (0.13 - i * 0.015), S * 0.012);
  }
  return canvas;
}

document.querySelectorAll<HTMLButtonElement>('[data-sample]').forEach((button) => {
  button.addEventListener('click', () => {
    const canvas = drawnSample(button.dataset.sample!);
    setTarget(canvas, canvas.width, canvas.height);
  });
});

// ---------------------------------------------------------------- search

function startScene(): SearchScene | undefined | null {
  const text = startInput.value.trim();
  if (!text) return undefined;
  try {
    return sceneFromProgram(parseGFL(text));
  } catch (err) {
    setStatus(`Starting program: ${(err as Error).message}`, 'error');
    return null;
  }
}

function stopSearch(): void {
  run++;
  worker?.postMessage({ type: 'stop' } satisfies SearchRequest);
  clearTimeout(mainThreadTimer);
  $<HTMLButtonElement>('stop').disabled = true;
}

function startSearch(): void {
  if (!target) return;
  const start = startScene();
  if (start === null) return;
  stopSearch();
  const id = run;
  best = null;
  startedAt = performance.now();
  const options: SearchOptions = { maxShapes: maxShapes(), lambda: lambda(), seed: Math.floor(Math.random() * 2 ** 31), start };
  setStatus('Searching…');
  $<HTMLButtonElement>('stop').disabled = false;
  $('result-caption').textContent = 'Live preview of the best program so far';

  if (!workerBroken) {
    try {
      worker ??= makeWorker();
      worker.postMessage({ type: 'start', run: id, target, size: SEARCH_SIZE, options, timeLimitMs: TIME_LIMIT_MS } satisfies SearchRequest);
      return;
    } catch {
      workerBroken = true;
    }
  }
  runOnMainThread(id, new PhotoSearch(target, SEARCH_SIZE, options));
}

function makeWorker(): Worker {
  const w = new Worker(new URL('../inverse/searchWorker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (event: MessageEvent<SearchMessage>) => {
    if (event.data.run === run) show(event.data);
  };
  w.onerror = () => {
    // Some browsers can't start module workers; search here instead, in short slices.
    workerBroken = true;
    worker = null;
    w.terminate();
    if (target) startSearch();
  };
  return w;
}

function runOnMainThread(id: number, search: PhotoSearch): void {
  const tick = () => {
    if (id !== run) return;
    const more = search.step(25);
    const done = !more || performance.now() - startedAt > TIME_LIMIT_MS;
    show({ scene: search.scene, error: search.error, evals: search.evals, done });
    if (!done) mainThreadTimer = window.setTimeout(tick, 0);
  };
  mainThreadTimer = window.setTimeout(tick, 0);
}

const rms = (error: number) => `${(Math.sqrt(error) * 100).toFixed(1)}%`;

function codeFor(progress: SearchProgress): string {
  const shapes = shapeCount(progress.scene);
  return programText(progress.scene, `Found by photo search: ${shapes} shape${shapes === 1 ? '' : 's'}, RMS error ${rms(progress.error)}`);
}

function show(progress: SearchProgress): void {
  best = progress;
  putPixels(resultCanvas, drawSceneRGBA(progress.scene, PREVIEW_SIZE), PREVIEW_SIZE);
  const code = codeFor(progress);
  codeView.textContent = code;
  openLink.href = `./playground.html#${encodeShared(code)}`;
  openLink.removeAttribute('aria-disabled');
  $<HTMLButtonElement>('copy').disabled = false;
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
  $('stats').textContent = `${shapeCount(progress.scene)} shapes · RMS error ${rms(progress.error)} · ${progress.evals.toLocaleString('en-US')} tries · ${seconds} s`;
  if (progress.done) finish(code, 'Done.');
}

/** Ends a run and redraws the program with GFL's reference interpreter, to show the code really draws this. */
function finish(code: string, message: string): void {
  stopSearch();
  setStatus(`${message} Checking the program with GFL's interpreter…`);
  const id = run;
  setTimeout(() => {
    if (id !== run) return;
    try {
      const frame = renderFrame(parseGFL(code), { width: REFERENCE_SIZE });
      putPixels(resultCanvas, frame.color, REFERENCE_SIZE);
      $('result-caption').textContent = "Drawn from the program by GFL's reference interpreter";
      setStatus(message);
    } catch (err) {
      setStatus(`${message} The interpreter could not draw it: ${(err as Error).message}`, 'error');
    }
  }, 30);
}

$('again').addEventListener('click', startSearch);
$('stop').addEventListener('click', () => {
  if (best) finish(codeFor(best), 'Stopped.');
  else {
    stopSearch();
    setStatus('Stopped.');
  }
});

let restartTimer = 0;
const restartSoon = () => {
  clearTimeout(restartTimer);
  restartTimer = window.setTimeout(startSearch, 300);
};
const showShapes = () => { $('shapes-value').textContent = shapesInput.value; };
showShapes();
shapesInput.addEventListener('input', () => { showShapes(); restartSoon(); });
detailInput.addEventListener('input', restartSoon);

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(codeView.textContent ?? '');
    setStatus('Program copied.');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(codeView);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
    setStatus('Selected; press Ctrl+C or ⌘C.');
  }
});
