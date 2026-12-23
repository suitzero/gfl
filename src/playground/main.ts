import './style.css';
import { parseGFL, ParseError } from '../gfl/parser';
import { compileToGLSL } from '../gfl/compiler';
import { NODE_SPECS, LOD_PARAMS, type ParamSpec } from '../gfl/schema';
import { OPS, CONSTANTS } from '../gfl/expr';
import { PALETTE } from '../gfl/palette';
import { LESSONS, findLesson, type Lesson } from './lessons';
import { createPreview, type Preview, type Program } from './preview';
import { looksLikeGLSL, toPreviewShader, toShadertoy } from './glsl';
import { decodeShared } from './share';

const escapeHTML = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Lesson text: blank lines split paragraphs, backticks mark code. */
function lessonHTML(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((para) => `<p>${escapeHTML(para.trim()).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`)
    .join('');
}

function paramLine(name: string, spec: ParamSpec): string {
  const type = spec.type === 'vec3' ? '[x y z]' : spec.integer ? 'integer' : spec.type;
  const def = spec.default === undefined ? '' : Array.isArray(spec.default) ? `[${spec.default.join(' ')}]` : String(spec.default);
  return `<li><code>:${escapeHTML(name)}</code> <span class="dim">${escapeHTML(type)}${def ? ` = ${escapeHTML(def)}` : ''}</span> ${escapeHTML(spec.doc)}</li>`;
}

function referenceHTML(): string {
  const groups: Record<string, string[]> = {};
  const titles: Record<string, string> = {
    primitive: 'Primitives', transform: 'Transforms', csg: 'Combining', modifier: 'Modifiers', scene: 'Scene', 'scene-item': 'Scene items',
  };
  for (const [name, spec] of Object.entries(NODE_SPECS)) {
    if (spec.inert) continue;
    const [min, max] = spec.children;
    const kids = max === 0 ? '' : max === 1 ? ' child' : min === 0 ? ' item…' : ' child…';
    const params = Object.entries(spec.params).filter(([, p]) => !p.inert);
    (groups[spec.category] ??= []).push(`
      <div class="ref-node">
        <div><code>(${escapeHTML(name)}${kids})</code> <span class="dim">${escapeHTML(spec.doc)}</span></div>
        ${params.length ? `<ul>${params.map(([n, p]) => paramLine(n, p)).join('')}</ul>` : ''}
      </div>`);
  }
  const ops = Object.entries(OPS).map(([op, o]) => `<li><code>${escapeHTML(op)}</code> <span class="dim">${escapeHTML(o.doc)}</span></li>`).join('');
  const swatches = PALETTE.map(({ name, rgb }) =>
    `<span class="swatch" title="${name}"><i style="background: rgb(${rgb.join(',')})"></i>${name}</span>`).join('');
  return `
    ${Object.entries(groups).map(([cat, items]) => `<h3>${titles[cat] ?? cat}</h3>${items.join('')}`).join('')}
    <h3>Level of detail</h3>
    <p class="dim">Any shape also takes these two, always together:</p>
    <ul>${Object.entries(LOD_PARAMS).map(([n, p]) => paramLine(n, p)).join('')}</ul>
    <h3>Code</h3>
    <ul>
      <li><code>(define name value)</code> <span class="dim">a top-level name for a number, vector, color or shape</span></li>
      <li><code>(define (name arg …) body)</code> <span class="dim">a function, called as (name arg …)</span></li>
      <li><code>(let ((name value) …) body)</code> <span class="dim">local names</span></li>
      <li><code>time</code> <span class="dim">seconds since the page started</span></li>
      <li><code>; text</code> <span class="dim">a comment, up to the end of the line</span></li>
    </ul>
    <h3>Operators</h3>
    <ul>${ops}</ul>
    <p class="dim">Constants: ${Object.keys(CONSTANTS).map((c) => `<code>${c}</code>`).join(' ')}</p>
    <h3>Palette</h3>
    <div class="palette">${swatches}</div>`;
}

const chapters = [...new Set(LESSONS.map((l) => l.chapter))];
let number = 0;
const sidebar = chapters.map((chapter) => `
  <div class="chapter">${escapeHTML(chapter)}</div>
  ${LESSONS.filter((l) => l.chapter === chapter).map((l) => `
    <a class="lesson-link" href="#${l.id}" data-id="${l.id}"><span class="num">${++number}</span>${escapeHTML(l.title)}</a>`).join('')}
`).join('');

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> Playground <span class="dim">· learn the Geometric Function Language by editing it</span></div>
    <nav>
      <a href="./index.html">Photo → program</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <aside class="sidebar">${sidebar}</aside>
    <section class="middle">
      <div class="lesson">
        <h1 id="lesson-title"></h1>
        <div id="lesson-text"></div>
      </div>
      <div class="editor-bar">
        <span class="dim">Edit the code. The picture follows as you type.</span>
        <span class="spacer"></span>
        <button id="reset-code" title="Put back the lesson's original code">Reset code</button>
      </div>
      <div class="editor">
        <pre class="gutter" id="gutter" aria-hidden="true"></pre>
        <textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="GFL code"></textarea>
      </div>
      <div class="status" id="status"></div>
      <div class="pager">
        <button id="prev">← Previous</button>
        <span class="spacer"></span>
        <button id="next">Next →</button>
      </div>
    </section>
    <section class="right">
      <div class="canvas-box" id="canvas-box"><canvas id="view"></canvas></div>
      <div class="controls">
        <button id="play" title="Pause or play time">Pause</button>
        <button id="rewind" title="Set time back to 0">↺</button>
        <span class="time" id="time">t = 0.0 s</span>
        <span class="spacer"></span>
        <span class="badge" id="renderer"></span>
      </div>
      <div class="controls">
        <label for="budget">Budget</label>
        <input type="range" id="budget" min="0" max="100" value="100" />
        <span class="time" id="budget-value">∞</span>
        <label class="check"><input type="checkbox" id="force-cpu" /> CPU renderer</label>
      </div>
      <div class="tabs">
        <button class="tab active" data-tab="reference">Reference</button>
        <button class="tab" data-tab="glsl">Generated GLSL</button>
      </div>
      <div class="tab-body" id="tab-reference">${referenceHTML()}</div>
      <div class="tab-body" id="tab-glsl" hidden>
        <div class="glsl-bar">
          <button id="copy-glsl">Copy GLSL</button>
          <button id="copy-shadertoy" title="mainImage, iResolution and iTime, ready for a new Shadertoy shader">Copy for Shadertoy</button>
          <span class="dim" id="copy-note"></span>
        </div>
        <p class="dim glsl-hint">This is the WebGL 2 fragment shader the preview runs. You can also paste GLSL (this shader, or a Shadertoy <code>mainImage</code>) into the editor and it runs as is.</p>
        <pre class="glsl" id="glsl-code"></pre>
      </div>
    </section>
  </main>
`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const code = $<HTMLTextAreaElement>('code');
const gutter = $<HTMLPreElement>('gutter');
const status = $<HTMLDivElement>('status');
const glslView = $<HTMLPreElement>('glsl-code');
const glslTab = $<HTMLDivElement>('tab-glsl');
const budgetInput = $<HTMLInputElement>('budget');
const playButton = $<HTMLButtonElement>('play');

/** Code the visitor has typed, per lesson, so switching lessons keeps their edits. */
const edits = new Map<string, string>();
let lesson: Lesson = LESSONS[0];
let errorLine = -1;
let preview: Preview;
let program: Program | null = null;

let playing = true;
let clockStart = performance.now();
let pausedAt = 0;
const now = () => (playing ? (performance.now() - clockStart) / 1000 : pausedAt);

function budget(): number {
  const value = Number(budgetInput.value);
  return value >= 100 ? Infinity : value;
}

function makePreview(forceCPU: boolean): void {
  const old = $<HTMLCanvasElement>('view');
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  if (forceCPU) canvas.classList.add('cpu');
  old.replaceWith(canvas);
  preview = createPreview(canvas, forceCPU);
  $('renderer').textContent = preview.kind === 'webgl2' ? 'WebGL 2 · compiled GLSL' : 'CPU · reference interpreter';
  if (program) {
    try {
      preview.show(program);
    } catch (err) {
      setStatus((err as Error).message, 'error');
    }
  }
}

function renderGutter(): void {
  const lines = code.value.split('\n').length;
  let text = '';
  for (let i = 1; i <= lines; i++) text += `${i === errorLine ? '●' : ''}${i}\n`;
  gutter.textContent = text;
  gutter.scrollTop = code.scrollTop;
}

function setStatus(message: string, kind: 'ok' | 'error'): void {
  status.textContent = message;
  status.className = `status ${kind}`;
}

let cpuPending = false;
function drawSoon(): void {
  if (preview.kind === 'cpu' && !cpuPending) {
    cpuPending = true;
    // Let the browser paint the editor before the slow render starts.
    setTimeout(() => {
      cpuPending = false;
      preview.draw(now());
    }, 0);
  }
}

/** Shows a program, or reports why the preview cannot. Returns false if nothing was shown. */
function showProgram(next: Program, fallBackToCPU: boolean): boolean {
  try {
    preview.show(next);
  } catch (err) {
    console.error(err);
    if (!fallBackToCPU || preview.kind === 'cpu') {
      setStatus((err as Error).message, 'error');
      return false;
    }
    // The GPU driver rejected a generated shader; draw it with the interpreter instead.
    makePreview(true);
    preview.show(next);
  }
  program = next;
  return true;
}

function run(): void {
  errorLine = -1;
  try {
    if (looksLikeGLSL(code.value)) {
      const glsl = toPreviewShader(code.value);
      if (showProgram({ ast: null, glsl, budget: budget() }, false)) {
        glslView.textContent = glsl;
        setStatus(`OK · raw GLSL${preview.animated ? ' · animated' : ''}`, 'ok');
      }
    } else {
      const ast = parseGFL(code.value);
      const b = budget();
      const glsl = compileToGLSL(ast, b);
      if (showProgram({ ast, glsl, budget: b }, true)) {
        glslView.textContent = glsl;
        setStatus(preview.animated ? 'OK · animated' : 'OK', 'ok');
        drawSoon();
      }
    }
  } catch (err) {
    if (err instanceof ParseError && err.line > 0) errorLine = err.line;
    setStatus((err as Error).message, 'error');
  }
  renderGutter();
}

async function copy(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    $('copy-note').textContent = `${label} copied`;
  } catch {
    // Clipboard blocked: select the text so the visitor can copy it by hand.
    const range = document.createRange();
    range.selectNodeContents(glslView);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
    $('copy-note').textContent = 'Selected; press Ctrl+C or ⌘C';
  }
  setTimeout(() => { $('copy-note').textContent = ''; }, 2500);
}
$('copy-glsl').addEventListener('click', () => { void copy(glslView.textContent ?? '', 'GLSL'); });
$('copy-shadertoy').addEventListener('click', () => {
  // Shadertoy code pasted into the editor is already in Shadertoy form.
  const source = looksLikeGLSL(code.value) && /\bmainImage\s*\(/.test(code.value) ? code.value : toShadertoy(glslView.textContent ?? '');
  void copy(source, 'Shadertoy version');
});

function openLesson(id: string): void {
  if (code.value && lesson) edits.set(lesson.id, code.value);
  const shared = decodeShared(id);
  lesson = shared !== null
    ? {
      id,
      chapter: '',
      title: 'A program from a link',
      text: 'This program came from a link, for example the photo search on the research demo page. Edit it like any lesson.',
      code: shared,
    }
    : findLesson(id) ?? LESSONS[0];
  $('lesson-title').textContent = lesson.title;
  $('lesson-text').innerHTML = lessonHTML(lesson.text);
  code.value = edits.get(lesson.id) ?? lesson.code;
  code.scrollTop = 0;
  document.querySelectorAll<HTMLAnchorElement>('.lesson-link').forEach((a) => {
    a.classList.toggle('active', a.dataset.id === lesson.id);
  });
  const index = LESSONS.indexOf(lesson);
  $<HTMLButtonElement>('prev').disabled = index === 0;
  $<HTMLButtonElement>('next').disabled = index === LESSONS.length - 1;
  document.title = `${lesson.title} · GFL Playground`;
  run();
}

let timer = 0;
code.addEventListener('input', () => {
  renderGutter();
  clearTimeout(timer);
  timer = window.setTimeout(run, 200);
});
code.addEventListener('scroll', () => { gutter.scrollTop = code.scrollTop; });
code.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    code.setRangeText('  ', code.selectionStart, code.selectionEnd, 'end');
    code.dispatchEvent(new Event('input'));
  }
});

$('reset-code').addEventListener('click', () => {
  edits.delete(lesson.id);
  code.value = lesson.code;
  run();
});
$('prev').addEventListener('click', () => { location.hash = LESSONS[Math.max(0, LESSONS.indexOf(lesson) - 1)].id; });
$('next').addEventListener('click', () => { location.hash = LESSONS[Math.min(LESSONS.length - 1, LESSONS.indexOf(lesson) + 1)].id; });
window.addEventListener('hashchange', () => openLesson(location.hash.slice(1)));

playButton.addEventListener('click', () => {
  if (playing) {
    pausedAt = now();
    playing = false;
  } else {
    clockStart = performance.now() - pausedAt * 1000;
    playing = true;
  }
  playButton.textContent = playing ? 'Pause' : 'Play';
  drawSoon();
});
$('rewind').addEventListener('click', () => {
  clockStart = performance.now();
  pausedAt = 0;
  drawSoon();
});
budgetInput.addEventListener('input', () => {
  $('budget-value').textContent = Number.isFinite(budget()) ? String(budget()) : '∞';
  run();
});
$<HTMLInputElement>('force-cpu').addEventListener('change', (e) => {
  makePreview((e.target as HTMLInputElement).checked);
  drawSoon();
});
document.querySelectorAll<HTMLButtonElement>('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    $('tab-reference').hidden = tab.dataset.tab !== 'reference';
    glslTab.hidden = tab.dataset.tab !== 'glsl';
  });
});

makePreview(false);
openLesson(location.hash.slice(1));

let lastCPU = 0;
function frame(): void {
  $('time').textContent = `t = ${now().toFixed(1)} s`;
  if (program) {
    if (preview.kind === 'webgl2') {
      preview.draw(now());
    } else if (playing && preview.animated && performance.now() - lastCPU > 120) {
      lastCPU = performance.now();
      preview.draw(now());
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
