/**
 * The carts page: play the tiny GFL games, read and edit their source.
 * Frames are drawn with exact ray intersections when the scene allows it,
 * and with the reference renderer otherwise.
 */
import '../bench/style.css';
import './style.css';
import { CARTS } from './carts';
import { BUTTONS, CartError, FPS, parseCart, stepCart, type Button, type Cart, type Input } from './cart';
import { drawCartFrame } from './play';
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
