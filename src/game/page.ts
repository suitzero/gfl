/**
 * The carts page: play the tiny GFL games, read and edit their source.
 * Frames are drawn with exact ray intersections when the scene allows it,
 * and with the reference renderer otherwise.
 */
import '../bench/style.css';
import './style.css';
import { CARTS } from './carts';
import { BUTTONS, CartError, FPS, parseCart, stepCart, type Button, type Cart, type Input } from './cart';
import { drawCartFrame, randomInputs } from './play';
import type { InverseResults, GameResult } from './inverseRun';
import type { VideoResults, VideoResult } from './videoRun';
import type { PlayResults } from './activePlay';
import { VIDEOS } from './videos';
import { gflChars } from '../inverse/charCount';

const SIZE = 160;
const app = document.querySelector<HTMLDivElement>('#app')!;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

app.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> carts</div>
    <span class="dim">tiny games written in GFL</span>
    <nav><a href="./playground.html">Playground</a><a href="./budget.html">Character budgets</a><a href="https://github.com/suitzero/gfl/blob/main/docs/games.md">Write-up</a></nav>
  </header>
  <main>
    <h1>Tiny games in GFL</h1>
    <p class="lead">A cart is a GFL scene plus two forms: <code>(state ...)</code> names some numbers and <code>(step ...)</code> says how each one changes per frame, reading the buttons. The same buttons always give the same frames, so a cart is exact ground truth for recovering a game from play.</p>
    <div class="picker">${CARTS.map((c) => `<button data-cart="${c.id}">${esc(c.name)}</button>`).join('')}</div>
    <div class="play">
      <div>
        <canvas id="screen" width="${SIZE}" height="${SIZE}" tabindex="0"></canvas>
        <div class="pad">
          <button data-btn="L" aria-label="left">◀</button><button data-btn="R" aria-label="right">▶</button>
          <button data-btn="U" aria-label="up">▲</button><button data-btn="D" aria-label="down">▼</button>
          <button data-btn="A" aria-label="action">A</button>
          <button id="reset">Reset</button><button id="pause">Pause</button>
        </div>
        <div id="info" class="dim"></div>
      </div>
      <div class="src">
        <div class="row"><b id="title"></b> <span id="count" class="dim"></span></div>
        <textarea id="source" spellcheck="false"></textarea>
        <div class="row"><button id="load">Run this cart</button> <span id="error" class="err"></span></div>
      </div>
    </div>
    <h2>Recovered from play</h2>
    <p class="dim">An agent watched each cart played on 3 runs of random buttons (16 seconds each), never reading its source, and wrote the shortest cart it could under each character budget. Below, the hidden cart and the recovered one play side by side on a run of buttons the agent never saw. The error is the mean root mean square pixel error over every frame of 2 such runs, drawn by the reference renderer.</p>
    <div id="inverse" class="dim">Loading…</div>
    <h2>How to spend the frames</h2>
    <p class="dim">The same 1,440 frames (48 seconds) spent three ways: three short random runs, one long random run, or one long run where the agent picks its own buttons, steering what it controls toward the nearest other moving thing. Each way gets the best cart under 800 characters, scored on 2 held-out random runs of 1,440 frames. "Hits" is how much happened while it watched, by the hidden cart's own score.</p>
    <div id="play" class="dim">Loading…</div>
    <h2>Recovered from video</h2>
    <p class="dim">The same agent watched the first 8 seconds of each video, with no buttons, and wrote the shortest cart it could under each budget. Then both play on: after 8 seconds the agent never saw the video, so the recovered cart is predicting it. The errors are for the 8 seconds it watched and the 8 seconds after, against just holding up the last frame it saw.</p>
    <div id="videos" class="dim">Loading…</div>
    <h2>How a cart works</h2>
    <ul class="plain">
      <li><code>(state x 0 v .03)</code>: names and starting values.</li>
      <li><code>(step x (+ x v) v (if (> x .9) (- v) v))</code>: every name's next value, all computed from the current values at once. Names without a rule keep their value.</li>
      <li>In <code>step</code>: buttons <code>L R U D A</code> are 1 while held, <code>f</code> is the frame number, and besides GFL's number operators there are <code>if &lt; &gt; &lt;= &gt;= = and or not</code>.</li>
      <li>After those two forms comes ordinary GFL. Each frame, every state name is defined to its current value before the scene is read. Frames run at ${FPS} per second.</li>
    </ul>
    <p class="dim">Keys: arrows, and Space or Z for the action button. Click the picture first so it gets the keys.</p>
  </main>`;

const screen = document.querySelector<HTMLCanvasElement>('#screen')!;
const ctx = screen.getContext('2d')!;
const sourceBox = document.querySelector<HTMLTextAreaElement>('#source')!;
const errorBox = document.querySelector<HTMLElement>('#error')!;
const info = document.querySelector<HTMLElement>('#info')!;
const held: Input = {};

let cart: Cart | null = null;
let state: number[] = [];
let frame = 0;
let paused = false;

function load(source: string, title: string): void {
  try {
    cart = parseCart(source);
    state = cart.start.slice();
    frame = 0;
    errorBox.textContent = '';
    document.querySelector('#title')!.textContent = title;
    document.querySelector('#count')!.textContent = `${gflChars(source)} characters`;
  } catch (e) {
    errorBox.textContent = (e as Error).message;
  }
}

function pick(id: string): void {
  const info = CARTS.find((c) => c.id === id)!;
  sourceBox.value = info.source;
  document.querySelectorAll('[data-cart]').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.cart === id));
  load(info.source, `${info.name}: ${info.controls}`);
  screen.focus();
}

function draw(): void {
  if (!cart) return;
  const rgb = drawCartFrame(cart, state, frame, SIZE, 'fast');
  const image = ctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    image.data[i * 4] = rgb[i * 3]; image.data[i * 4 + 1] = rgb[i * 3 + 1]; image.data[i * 4 + 2] = rgb[i * 3 + 2]; image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const named = cart.names.map((n, k) => `${n} ${Math.round(state[k] * 100) / 100}`).join(' · ');
  info.textContent = `frame ${frame} · ${named}`;
}

let last = 0;
function tick(now: number): void {
  requestAnimationFrame(tick);
  if (!cart || paused || now - last < 1000 / FPS - 2) return;
  last = now;
  try {
    draw();
    state = stepCart(cart, state, held, frame);
    frame++;
  } catch (e) {
    errorBox.textContent = e instanceof CartError ? e.message : String(e);
    paused = true;
  }
}

const KEYS: Record<string, Button> = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', ' ': 'A', z: 'A', Z: 'A' };
screen.addEventListener('keydown', (e) => { const b = KEYS[e.key]; if (b) { held[b] = true; e.preventDefault(); } });
screen.addEventListener('keyup', (e) => { const b = KEYS[e.key]; if (b) { held[b] = false; e.preventDefault(); } });
screen.addEventListener('blur', () => BUTTONS.forEach((b) => (held[b] = false)));
document.querySelectorAll<HTMLButtonElement>('[data-btn]').forEach((el) => {
  const b = el.dataset.btn as Button;
  const on = (e: Event) => { held[b] = true; e.preventDefault(); };
  const off = (e: Event) => { held[b] = false; e.preventDefault(); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
});
document.querySelectorAll<HTMLButtonElement>('[data-cart]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.cart!)));
document.querySelector('#reset')!.addEventListener('click', () => { if (cart) { state = cart.start.slice(); frame = 0; paused = false; } screen.focus(); });
document.querySelector('#pause')!.addEventListener('click', (e) => { paused = !paused; (e.target as HTMLElement).textContent = paused ? 'Play' : 'Pause'; });
document.querySelector('#load')!.addEventListener('click', () => { load(sourceBox.value, 'Your cart'); paused = false; screen.focus(); });

pick(CARTS[0].id);
requestAnimationFrame(tick);

// ---------------------------------------------------------------- recovered carts

const SMALL = 96;
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function chart(g: GameResult, selected: number): string {
  const W = 300, H = 150, L = 34, R = 8, T = 8, B = 24;
  const maxX = Math.max(800, g.knownChars + 50);
  const maxY = Math.max(g.backdropOnly, ...g.entries.map((e) => e.heldError)) * 1.15;
  const x = (c: number) => L + (c / maxX) * (W - L - R), y = (v: number) => T + (1 - v / maxY) * (H - T - B);
  const pts = g.entries.filter((e) => !e.carried);
  const path = pts.map((e, i) => `${i ? 'L' : 'M'}${x(e.chars).toFixed(1)},${y(e.heldError).toFixed(1)}`).join('');
  const ticks = [0, maxY / 2].map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 4}" y="${y(v) + 4}" text-anchor="end">${(v * 100).toFixed(0)}%</text>`).join('');
  const xt = [0, 200, 400, 600, 800].map((c) => `<text class="tick" x="${x(c)}" y="${H - 8}" text-anchor="middle">${c}</text>`).join('');
  const dots = pts.map((e) => `<circle class="dot${e.budget === selected ? ' sel' : ''}" cx="${x(e.chars)}" cy="${y(e.heldError)}" r="${e.budget === selected ? 5 : 3.5}"><title>${e.chars} characters, error ${pct(e.heldError)}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="mini" role="img" aria-label="Held-out error against characters">${ticks}${xt}
    <line class="known" x1="${x(g.knownChars)}" x2="${x(g.knownChars)}" y1="${T}" y2="${H - B}"><title>hidden cart: ${g.knownChars} characters, error 0</title></line>
    <text class="tick" x="${x(g.knownChars) + 3}" y="${T + 10}">hidden ${g.knownChars}</text>
    <path class="line" d="${path}"/>${dots}</svg>`;
}

function showInverse(data: InverseResults): void {
  const box = document.querySelector<HTMLDivElement>('#inverse')!;
  box.classList.remove('dim');
  box.innerHTML = data.carts.map((g) => `<div class="inv" data-id="${g.id}">
      <div class="inv-head"><b>${esc(g.name)}</b> <span class="dim">hidden cart ${g.knownChars} characters · ${g.objects} objects seen · backdrop alone ${pct(g.backdropOnly)}</span></div>
      <div class="inv-body">
        <div class="pair"><figure><canvas class="hid" width="${SMALL}" height="${SMALL}"></canvas><figcaption>hidden</figcaption></figure>
          <figure><canvas class="rec" width="${SMALL}" height="${SMALL}"></canvas><figcaption class="cap">recovered</figcaption></figure></div>
        <div class="chart"></div>
      </div>
      <div class="picker budgets">${g.entries.map((e) => `<button data-b="${e.budget}">≤ ${e.budget}</button>`).join('')}</div>
      <pre class="wrap code"></pre>
    </div>`).join('');
  const held = randomInputs(data.settings.frames, data.settings.heldSeeds[0]);
  const players: { hidden: Cart; rec: Cart | null; hs: number[]; rs: number[]; frame: number; el: HTMLElement }[] = [];
  data.carts.forEach((g) => {
    const el = box.querySelector<HTMLElement>(`.inv[data-id="${g.id}"]`)!;
    const info = CARTS.find((c) => c.id === g.id)!;
    const player = { hidden: parseCart(info.source), rec: null as Cart | null, hs: [] as number[], rs: [] as number[], frame: 0, el };
    const select = (budget: number) => {
      const e = g.entries.find((x) => x.budget === budget)!;
      player.rec = parseCart(e.source);
      player.hs = player.hidden.start.slice();
      player.rs = player.rec.start.slice();
      player.frame = 0;
      el.querySelector('.chart')!.innerHTML = chart(g, budget);
      el.querySelector('.cap')!.textContent = `recovered: ${e.chars} ch, error ${pct(e.heldError)}`;
      el.querySelector('.code')!.textContent = e.source;
      el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => b.classList.toggle('on', Number(b.dataset.b) === budget));
    };
    el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => b.addEventListener('click', () => select(Number(b.dataset.b))));
    select(g.entries[g.entries.length - 1].budget);
    players.push(player);
  });
  const put = (canvas: HTMLCanvasElement, rgb: Uint8ClampedArray) => {
    const c = canvas.getContext('2d')!;
    const image = c.createImageData(SMALL, SMALL);
    for (let i = 0; i < SMALL * SMALL; i++) { image.data[i * 4] = rgb[i * 3]; image.data[i * 4 + 1] = rgb[i * 3 + 1]; image.data[i * 4 + 2] = rgb[i * 3 + 2]; image.data[i * 4 + 3] = 255; }
    c.putImageData(image, 0, 0);
  };
  let lastTick = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    if (now - lastTick < 1000 / FPS - 2) return;
    lastTick = now;
    for (const p of players) {
      if (!p.rec) continue;
      if (p.frame >= held.length) { p.frame = 0; p.hs = p.hidden.start.slice(); p.rs = p.rec.start.slice(); }
      put(p.el.querySelector<HTMLCanvasElement>('.hid')!, drawCartFrame(p.hidden, p.hs, p.frame, SMALL, 'fast'));
      put(p.el.querySelector<HTMLCanvasElement>('.rec')!, drawCartFrame(p.rec, p.rs, p.frame, SMALL, 'fast'));
      p.hs = stepCart(p.hidden, p.hs, held[p.frame], p.frame);
      p.rs = stepCart(p.rec, p.rs, held[p.frame], p.frame);
      p.frame++;
    }
  };
  requestAnimationFrame(loop);
}

fetch('./games/inverse.json')
  .then((r) => (r.ok ? (r.json() as Promise<InverseResults>) : Promise.reject(new Error(String(r.status)))))
  .then(showInverse)
  .catch(() => (document.querySelector('#inverse')!.textContent = 'No recovered carts published yet.'));


// ---------------------------------------------------------------- recovered from video

const VSIZE = 64;

function videoChart(v: VideoResult, selected: number): string {
  const W = 300, H = 150, L = 34, R = 8, T = 8, B = 24;
  const maxX = 800;
  const maxY = Math.max(v.freezeError, ...v.entries.map((e) => Math.max(e.seenError, e.futureError))) * 1.15;
  const x = (c: number) => L + (c / maxX) * (W - L - R), y = (e: number) => T + (1 - e / maxY) * (H - T - B);
  const pts = v.entries.filter((e) => !e.carried);
  const line = (pick: 'seenError' | 'futureError', cls: string) => `<path class="${cls}" d="${pts.map((e, i) => `${i ? 'L' : 'M'}${x(e.chars).toFixed(1)},${y(e[pick]).toFixed(1)}`).join('')}"/>`;
  const dots = pts.map((e) => `<circle class="dot${e.budget === selected ? ' sel' : ''}" cx="${x(e.chars)}" cy="${y(e.futureError)}" r="${e.budget === selected ? 5 : 3.5}"><title>${e.chars} characters: watched ${pct(e.seenError)}, after ${pct(e.futureError)}</title></circle>`).join('');
  const xt = [0, 200, 400, 600, 800].map((c) => `<text class="tick" x="${x(c)}" y="${H - 8}" text-anchor="middle">${c}</text>`).join('');
  const yt = [0, maxY / 2].map((e) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(e)}" y2="${y(e)}"/><text class="tick" x="${L - 4}" y="${y(e) + 4}" text-anchor="end">${(e * 100).toFixed(0)}%</text>`).join('');
  const known = v.sourceChars ? `<line class="known" x1="${x(v.sourceChars)}" x2="${x(v.sourceChars)}" y1="${T}" y2="${H - B}"/><text class="tick" x="${x(v.sourceChars) + 3}" y="${T + 10}">source ${v.sourceChars}</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" class="mini" role="img" aria-label="Error against characters, watched and after">${yt}${xt}
    <line class="freeze" x1="${L}" x2="${W - R}" y1="${y(v.freezeError)}" y2="${y(v.freezeError)}"><title>holding up the last frame: ${pct(v.freezeError)} after</title></line>
    ${known}${line('seenError', 'line seen')}${line('futureError', 'line')}${dots}</svg>
    <div class="legend"><span class="sw seen"></span>watched <span class="sw after"></span>after <span class="sw freeze"></span>last frame held</div>`;
}

function showVideos(data: VideoResults): void {
  const box = document.querySelector<HTMLDivElement>('#videos')!;
  box.classList.remove('dim');
  const total = data.settings.watched + data.settings.future;
  box.innerHTML = data.videos.map((v) => `<div class="inv" data-vid="${v.id}">
      <div class="inv-head"><b>${esc(v.name)}</b> <span class="dim">${v.sourceChars ? `made by ${v.sourceChars} characters · ` : 'painted, not made by GFL · '}${v.objects} objects seen · last frame held: ${pct(v.freezeError)} after</span></div>
      <div class="inv-body">
        <div class="pair"><figure><canvas class="hid" width="${VSIZE}" height="${VSIZE}"></canvas><figcaption class="when">video</figcaption></figure>
          <figure><canvas class="rec" width="${VSIZE}" height="${VSIZE}"></canvas><figcaption class="cap">recovered</figcaption></figure></div>
        <div class="chart"></div>
      </div>
      <div class="picker budgets">${v.entries.map((e) => `<button data-b="${e.budget}">≤ ${e.budget}</button>`).join('')}</div>
      <pre class="wrap code"></pre>
    </div>`).join('');
  type P = { video: (typeof VIDEOS)[number]; hiddenCart: Cart | null; hs: number[]; rec: Cart | null; rs: number[]; frame: number; el: HTMLElement };
  const players: P[] = [];
  data.videos.forEach((v) => {
    const el = box.querySelector<HTMLElement>(`.inv[data-vid="${v.id}"]`)!;
    const video = VIDEOS.find((x) => x.id === v.id)!;
    const hiddenCart = video.kind === 'cart' && video.source ? parseCart(video.source) : null;
    const p: P = { video, hiddenCart, hs: hiddenCart ? hiddenCart.start.slice() : [], rec: null, rs: [], frame: 0, el };
    const select = (budget: number) => {
      const e = v.entries.find((x) => x.budget === budget)!;
      p.rec = parseCart(e.source);
      p.rs = p.rec.start.slice();
      p.hs = hiddenCart ? hiddenCart.start.slice() : [];
      p.frame = 0;
      el.querySelector('.chart')!.innerHTML = videoChart(v, budget);
      el.querySelector('.cap')!.textContent = `recovered: ${e.chars} ch, ${pct(e.seenError)} / ${pct(e.futureError)}`;
      el.querySelector('.code')!.textContent = e.source;
      el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => b.classList.toggle('on', Number(b.dataset.b) === budget));
    };
    el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((b) => b.addEventListener('click', () => select(Number(b.dataset.b))));
    select(v.entries[v.entries.length - 1].budget);
    players.push(p);
  });
  const put = (canvas: HTMLCanvasElement, rgb: Uint8ClampedArray) => {
    const c = canvas.getContext('2d')!;
    const image = c.createImageData(VSIZE, VSIZE);
    for (let i = 0; i < VSIZE * VSIZE; i++) { image.data[i * 4] = rgb[i * 3]; image.data[i * 4 + 1] = rgb[i * 3 + 1]; image.data[i * 4 + 2] = rgb[i * 3 + 2]; image.data[i * 4 + 3] = 255; }
    c.putImageData(image, 0, 0);
  };
  let lastTick = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    if (now - lastTick < 1000 / FPS - 2) return;
    lastTick = now;
    for (const p of players) {
      if (!p.rec) continue;
      if (p.frame >= total) { p.frame = 0; p.rs = p.rec.start.slice(); if (p.hiddenCart) p.hs = p.hiddenCart.start.slice(); }
      const frame = p.hiddenCart ? drawCartFrame(p.hiddenCart, p.hs, p.frame, VSIZE, 'fast') : p.video.frameAt!(VSIZE, p.frame);
      put(p.el.querySelector<HTMLCanvasElement>('.hid')!, frame);
      put(p.el.querySelector<HTMLCanvasElement>('.rec')!, drawCartFrame(p.rec, p.rs, p.frame, VSIZE, 'fast'));
      p.el.querySelector('.when')!.textContent = p.frame < data.settings.watched ? `video · watched` : `video · never seen`;
      if (p.hiddenCart) p.hs = stepCart(p.hiddenCart, p.hs, {}, p.frame);
      p.rs = stepCart(p.rec, p.rs, {}, p.frame);
      p.frame++;
    }
  };
  requestAnimationFrame(loop);
}

const STRATEGY_NAMES: Record<string, string> = { 'random-short': '3 short random runs', 'random-long': '1 long random run', seek: '1 long run, its own buttons' };

function showPlay(data: PlayResults): void {
  const box = document.querySelector<HTMLDivElement>('#play')!;
  box.classList.remove('dim');
  const names = data.carts[0]?.results.map((r) => r.strategy) ?? [];
  const head = `<tr><th>cart</th>${names.map((n) => `<th>${esc(STRATEGY_NAMES[n] ?? n)}</th>`).join('')}</tr>`;
  const rows = data.carts.map((c) => {
    const best = Math.min(...c.results.map((r) => r.heldError));
    return `<tr><td>${esc(c.name)}</td>${c.results.map((r) => `<td class="${r.heldError === best ? 'best' : ''}" title="${r.chars} characters: ${esc(r.rules.join(' '))}">${pct(r.heldError)}${r.hits === null ? '' : ` <span class="dim">· ${r.hits} hits</span>`}</td>`).join('')}</tr>`;
  }).join('');
  box.innerHTML = `<table class="play">${head}${rows}</table>`;
}

fetch('./games/play.json')
  .then((r) => (r.ok ? (r.json() as Promise<PlayResults>) : Promise.reject(new Error(String(r.status)))))
  .then(showPlay)
  .catch(() => (document.querySelector('#play')!.textContent = 'No comparison published yet.'));

fetch('./games/video.json')
  .then((r) => (r.ok ? (r.json() as Promise<VideoResults>) : Promise.reject(new Error(String(r.status)))))
  .then(showVideos)
  .catch(() => (document.querySelector('#videos')!.textContent = 'No recovered videos published yet.'));
