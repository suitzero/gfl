import './style.css';
import { parseGFL } from '../gfl/parser';
import { compileToGLSL } from '../gfl/compiler';
import { createPreview, type Preview } from '../playground/preview';
import { parseCart, runCart, stepCart, BUTTONS, type Cart, type Input } from '../game/cart';
import { drawCartFrame } from '../game/play';
import { minifyGFL } from '../inverse/charCount';
import { CATEGORY_NAMES } from './problems';
import { problemOfDay, dayNumber, dateOf, today, SLOTS, type DailyProblem } from './schedule';
import { grade, chars, gameRuns } from './grade';
import { loadTokenizer } from './tokens';
import { cheatSheetHTML } from './reference';
import { complete, type CompletionResult } from './complete';
import { hint } from './hints';
import { addNote, loadAttempt, loadNotes, notesMarkdown, removeNote, saveAttempt, streak, type Attempt, type Note } from './notes';

const store = localStorage;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const escapeHTML = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const textHTML = (text: string) =>
  text.split(/\n\s*\n/).map((p) => `<p>${escapeHTML(p.trim()).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`).join('');

const todayN = dayNumber(today());
const hashParams = new URLSearchParams(location.hash.slice(1));
// #peek=1 lets any day be opened ahead of its date, for checking problems before they come up.
const peek = hashParams.get('peek') === '1';
const lastDay = peek ? Infinity : todayN;
const fromHash = Number(hashParams.get('day'));
let day = Number.isInteger(fromHash) && fromHash >= 1 && fromHash <= lastDay ? fromHash : Math.max(1, todayN);

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> 오늘의 문제</div>
    <div class="daynav">
      <button id="prev-day" title="전날 문제">◀</button>
      <span id="day-label"></span>
      <button id="next-day" title="다음 날 문제">▶</button>
      <button id="go-today">오늘</button>
    </div>
    <span id="streak" class="dim"></span>
    <nav>
      <a href="./playground.html">플레이그라운드</a>
      <a href="./games.html">게임</a>
      <a href="https://github.com/suitzero/gfl">GitHub</a>
    </nav>
  </header>
  <main class="shell">
    <section class="left">
      <div class="problem">
        <div class="meta" id="meta"></div>
        <h1 id="title"></h1>
        <div id="text"></div>
      </div>
      <div class="editor-bar">
        <span class="dim" id="live-count"></span>
        <span class="spacer"></span>
        <button id="reset">처음 코드로</button>
        <button id="give-up">포기하고 답 보기</button>
        <button id="submit" class="primary">채점하기</button>
      </div>
      <textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="GFL 코드"></textarea>
      <div class="assist">
        <div class="context" id="context"></div>
        <div class="chips" id="chips"></div>
      </div>
      <div class="status" id="status"></div>
      <div id="result"></div>
      <div class="notes">
        <h2>막힌 곳</h2>
        <p class="dim">"여기서 왜 이렇게 길게 써야 하지?" 싶은 곳을 한 줄씩 적어 두면 GFL 개선 목록이 돼요. 이 브라우저(localStorage)에만 저장되고 다른 기기와는 이어지지 않으니, 아래 버튼으로 옮겨 두세요.</p>
        <div class="note-input">
          <textarea id="note-text" rows="2" placeholder="예: 공 일곱 개를 부르는데 (ball -1.5) … 를 일곱 번 써야 했다"></textarea>
          <button id="note-add">적어 두기</button>
        </div>
        <ul id="note-list"></ul>
        <div class="note-export">
          <button id="note-copy">마크다운 복사</button>
          <button id="note-download">파일로 내려받기</button>
          <a id="note-issue" target="_blank" rel="noopener">GitHub 이슈로 옮기기</a>
        </div>
      </div>
    </section>
    <section class="right">
      <div class="views">
        <figure><figcaption id="target-label">목표</figcaption><div class="canvas-box"><canvas id="target"></canvas></div></figure>
        <figure><figcaption>내 코드</figcaption><div class="canvas-box"><canvas id="mine"></canvas></div></figure>
      </div>
      <div class="controls" id="game-controls" hidden>
        <span class="buttons" id="pressed"></span>
        <span class="spacer"></span>
        <label class="check" title="화살표와 Z(또는 스페이스)로 내 카트를 직접 움직입니다"><input type="checkbox" id="live-play" /> 직접 해보기</label>
      </div>
      <p class="dim small" id="view-note"></p>
      <details class="cheat" open>
        <summary>문법 요약: 쓸 수 있는 이름 전부</summary>
        <div id="cheat"></div>
      </details>
    </section>
  </main>`;

let problem: DailyProblem;
let attempt: Attempt;
let targetPreview: Preview | null = null;
let minePreview: Preview | null = null;
let mineAnimated = false;
let targetAnimated = false;
let mineCart: Cart | null = null;
let targetCart: Cart | null = null;
let demo: { inputs: Input[]; target: number[][]; mine: number[][] | null } | null = null;
const t0 = performance.now();
const now = () => (performance.now() - t0) / 1000;

function setStatus(text: string, kind: 'ok' | 'err' | '' = '') {
  const el = $('status');
  el.textContent = text;
  el.className = `status ${kind}`;
  if (kind === 'err') {
    const lines = hint(text);
    if (lines.length) el.insertAdjacentHTML('beforeend', `<div class="hint">${lines.map((l) => `<div>${escapeHTML(l).replace(/`([^`]+)`/g, '<code>$1</code>')}</div>`).join('')}</div>`);
  }
}

const sizeOf = (code: string) => {
  try {
    return minifyGFL(code);
  } catch {
    return code;
  }
};

async function counts(code: string): Promise<{ chars: number; tokens: number }> {
  const t = await loadTokenizer();
  return { chars: chars(code), tokens: t.count(sizeOf(code)) };
}

// ---------- views ----------

function freshCanvas(id: string): HTMLCanvasElement {
  // A canvas keeps the first context it was given, so swap it for a new one when the kind of view changes.
  const old = $<HTMLCanvasElement>(id);
  const c = document.createElement('canvas');
  c.id = id;
  old.replaceWith(c);
  return c;
}

function showPicture(preview: Preview, code: string): boolean {
  const ast = parseGFL(code);
  preview.show({ ast, glsl: compileToGLSL(ast), budget: 100 });
  preview.draw(now());
  return preview.animated;
}

function setupViews() {
  targetPreview = minePreview = null;
  targetCart = mineCart = null;
  demo = null;
  const target = freshCanvas('target');
  const mine = freshCanvas('mine');
  $('game-controls').hidden = problem.kind !== 'game';
  if (problem.kind === 'game') {
    targetCart = parseCart(problem.answer);
    const inputs = gameRuns(problem.buttons)[0];
    demo = { inputs, target: runCart(targetCart, inputs), mine: null };
    for (const c of [target, mine]) { c.width = 96; c.height = 96; }
    $('target-label').textContent = '목표 (정답 카트)';
    $('view-note').textContent = problem.buttons.length
      ? '두 화면은 같은 버튼 누름으로 움직여요. 채점은 이 누름을 포함한 두 판, 300프레임을 비교합니다.'
      : '버튼이 없는 카트예요. 채점은 300프레임을 비교합니다.';
    return;
  }
  const showTarget = problem.kind !== 'edit' || problem.spec.clauses.some((c) => c.kind === 'looks-like');
  $('target-label').textContent = showTarget ? '목표' : '시작 그림';
  $('view-note').textContent = problem.kind === 'picture' && problem.times
    ? `움직이는 장면이에요. 채점은 t = ${problem.times.join(', ')}초에서 그림을 비교합니다.`
    : problem.kind === 'edit' ? '판정기가 말로 된 조건(clause)으로 채점해요. 그림은 참고용입니다.' : '판정기가 색마다 목표 그림과 겹치는 정도로 채점해요.';
  targetPreview = createPreview(target);
  minePreview = createPreview(mine);
  targetAnimated = showPicture(targetPreview, showTarget ? problem.answer : problem.start);
}

function updateMine(code: string) {
  try {
    if (problem.kind === 'game') {
      mineCart = parseCart(code);
      demo!.mine = runCart(mineCart, demo!.inputs);
    } else {
      mineAnimated = showPicture(minePreview!, code);
    }
    setStatus('');
  } catch (e) {
    setStatus((e as Error).message, 'err');
    if (problem.kind === 'game') { mineCart = null; demo!.mine = null; }
  }
}

function drawCart(canvas: HTMLCanvasElement, cart: Cart, state: readonly number[], frame: number) {
  const rgb = drawCartFrame(cart, state, frame, 96, 'fast');
  const rgba = new Uint8ClampedArray(96 * 96 * 4);
  for (let i = 0; i < 96 * 96; i++) { rgba[i * 4] = rgb[i * 3]; rgba[i * 4 + 1] = rgb[i * 3 + 1]; rgba[i * 4 + 2] = rgb[i * 3 + 2]; rgba[i * 4 + 3] = 255; }
  canvas.getContext('2d')!.putImageData(new ImageData(rgba, 96, 96), 0, 0);
}

// Live play of my own cart.
const held: Input = {};
const KEYS: Record<string, keyof Input> = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', KeyZ: 'A', Space: 'A' };
let live: { state: number[]; frame: number } | null = null;
addEventListener('keydown', (e) => { if (KEYS[e.code] && document.activeElement?.tagName !== 'TEXTAREA') { held[KEYS[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', (e) => { if (KEYS[e.code]) held[KEYS[e.code]] = false; });

let lastFrame = -1;
let lastCPU = 0;
function tick() {
  requestAnimationFrame(tick);
  if (problem.kind === 'game' && demo) {
    const frame = Math.floor(now() * 30);
    if (frame === lastFrame) return;
    lastFrame = frame;
    const k = frame % demo.target.length;
    drawCart($<HTMLCanvasElement>('target'), targetCart!, demo.target[k], k);
    const shown = live ? held : demo.inputs[k] ?? {};
    $('pressed').innerHTML = BUTTONS.filter((b) => problem.kind === 'game' && problem.buttons.includes(b))
      .map((b) => `<span class="key ${shown[b] ? 'on' : ''}">${{ L: '←', R: '→', U: '↑', D: '↓', A: 'A' }[b]}</span>`).join('');
    if (!mineCart) return;
    try {
      if (live) {
        drawCart($<HTMLCanvasElement>('mine'), mineCart, live.state, live.frame);
        live.state = stepCart(mineCart, live.state, { ...held }, live.frame);
        live.frame++;
      } else if (demo.mine) {
        drawCart($<HTMLCanvasElement>('mine'), mineCart, demo.mine[k], k);
      }
    } catch (e) {
      setStatus((e as Error).message, 'err');
      mineCart = null;
    }
    return;
  }
  const t = now();
  const cpuBusy = performance.now() - lastCPU < 120;
  for (const [p, animated] of [[targetPreview, targetAnimated], [minePreview, mineAnimated]] as const) {
    if (!p || !animated) continue;
    if (p.kind === 'webgl2') p.draw(t);
    else if (!cpuBusy) { p.draw(t); lastCPU = performance.now(); }
  }
}

$<HTMLInputElement>('live-play').addEventListener('change', (e) => {
  live = (e.target as HTMLInputElement).checked && mineCart ? { state: mineCart.start.slice(), frame: 0 } : null;
  if (!live) (e.target as HTMLInputElement).checked = false;
});

// ---------- problem ----------

function stars(level: number) {
  return '★'.repeat(level) + '☆'.repeat(5 - level);
}

async function showResult() {
  const el = $('result');
  if (!attempt.solved && !attempt.gaveUp) { el.innerHTML = ''; return; }
  const ref = await counts(problem.answer);
  const who = problem.kind === 'edit' ? '참고 답 (판정기의 문제 생성기)' : '참고 답 (Claude)';
  const mine = attempt.solved && attempt.chars !== undefined
    ? `<div class="cmp-cell"><div class="cmp-head">내 답</div><div class="big">${attempt.chars}<small>자</small> · ${attempt.tokens}<small>토큰</small></div></div>`
    : `<div class="cmp-cell"><div class="cmp-head">내 답</div><div class="big dim">못 풂</div></div>`;
  const verdict = attempt.solved && attempt.chars !== undefined
    ? attempt.chars < ref.chars ? '참고 답보다 짧아요!' : attempt.chars === ref.chars ? '참고 답과 길이가 같아요.' : `참고 답보다 ${attempt.chars - ref.chars}자 길어요.`
    : '';
  el.innerHTML = `
    <div class="compare">
      ${mine}
      <div class="cmp-cell"><div class="cmp-head">${who}</div><div class="big">${ref.chars}<small>자</small> · ${ref.tokens}<small>토큰</small></div></div>
    </div>
    <p class="dim small">글자 수는 주석과 남는 공백을 뺀 길이, 토큰 수는 그 줄인 코드를 Anthropic이 공개한 예전 토크나이저로 센 값이에요(지금 모델과 정확히 같지는 않음). ${verdict}</p>
    <details ${attempt.gaveUp && !attempt.solved ? 'open' : ''}><summary>${who} 코드 보기</summary><pre class="ref">${escapeHTML(problem.answer)}</pre></details>`;
}

function render() {
  location.hash = `day=${day}${peek ? '&peek=1' : ''}`;
  problem = problemOfDay(day);
  attempt = loadAttempt(store, day) ?? { code: problem.start, solved: false, gaveUp: false };
  $('day-label').textContent = `${day}일차 · ${dateOf(day)}`;
  $<HTMLButtonElement>('prev-day').disabled = day <= 1;
  $<HTMLButtonElement>('next-day').disabled = day >= lastDay;
  $<HTMLButtonElement>('go-today').disabled = day === todayN;
  const s = streak(store, todayN);
  $('streak').textContent = s ? `연속 ${s}일` : '';
  const left = Math.max(0, SLOTS.length - todayN);
  $('meta').innerHTML = `<span class="cat cat-${problem.category}">${CATEGORY_NAMES[problem.category]}</span> <span class="stars" title="난이도">${stars(problem.level)}</span>${attempt.solved ? ' <span class="solved">풀었음</span>' : ''}${day === todayN && left ? ` <span class="dim small">준비된 문제가 ${left}일치 더 있어요</span>` : ''}`;
  $('title').textContent = problem.title;
  $('text').innerHTML = problem.kind === 'edit'
    ? `<p>판정기의 생성기가 낸 문제예요. 지시문은 영어 그대로입니다.</p><blockquote>${escapeHTML(problem.text)}</blockquote><p class="dim small">말한 것 말고는 그대로 두어야 통과해요(크기, 방향, 다른 물체, 카메라).</p>`
    : textHTML(problem.text);
  $<HTMLTextAreaElement>('code').value = attempt.code;
  $('cheat').innerHTML = cheatSheetHTML(problem.kind === 'game');
  $('live-count').textContent = '';
  updateAssist();
  $<HTMLInputElement>('live-play').checked = false;
  live = null;
  setupViews();
  updateMine(attempt.code);
  void updateCount();
  void showResult();
  renderNotes();
}

async function updateCount() {
  const code = $<HTMLTextAreaElement>('code').value;
  const c = await counts(code);
  $('live-count').textContent = `${c.chars}자 · ${c.tokens}토큰`;
}

let typing = 0;
$<HTMLTextAreaElement>('code').addEventListener('input', () => {
  attempt.code = $<HTMLTextAreaElement>('code').value;
  saveAttempt(store, day, attempt);
  clearTimeout(typing);
  typing = window.setTimeout(() => { updateMine(attempt.code); void updateCount(); }, 150);
});
$<HTMLTextAreaElement>('code').addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    if (assist?.items.length && !e.shiftKey) { accept(0); return; }
    const ta = e.target as HTMLTextAreaElement;
    ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input'));
  } else if (e.key === 'Escape') {
    assist = null;
    $('chips').innerHTML = '';
  } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    $('submit').click();
  }
});

// ---------- autocomplete ----------

let assist: CompletionResult | null = null;

function updateAssist() {
  const ta = $<HTMLTextAreaElement>('code');
  if (ta.selectionStart !== ta.selectionEnd) return;
  assist = complete(ta.value, ta.selectionStart, problem.kind === 'game');
  $('context').textContent = assist.context;
  $('chips').innerHTML = assist.items.map((c, i) =>
    `<button class="chip" data-i="${i}" title="${escapeHTML(c.doc)}">${escapeHTML(c.label)}</button>`).join('')
    + (assist.items.length ? '<span class="dim small">Tab으로 첫 번째 넣기</span>' : '');
}

function accept(i: number) {
  if (!assist) return;
  const c = assist.items[i];
  const ta = $<HTMLTextAreaElement>('code');
  ta.setRangeText(c.insert + (c.insert.startsWith(':') ? ' ' : ''), assist.from, ta.selectionStart, 'end');
  ta.focus();
  ta.dispatchEvent(new Event('input'));
}

$('chips').addEventListener('mousedown', (e) => e.preventDefault());
$('chips').addEventListener('click', (e) => {
  const i = (e.target as HTMLElement).dataset.i;
  if (i !== undefined) accept(Number(i));
});
for (const ev of ['keyup', 'click']) $('code').addEventListener(ev, (e) => {
  if (ev === 'keyup' && ['Tab', 'Escape'].includes((e as KeyboardEvent).key)) return;
  updateAssist();
});

$('submit').addEventListener('click', () => {
  setStatus('채점 중…');
  const code = $<HTMLTextAreaElement>('code').value;
  setTimeout(async () => {
    const g = grade(problem, code);
    const lines = g.lines.map((l) => `<li>${escapeHTML(l)}</li>`).join('');
    if (g.pass) {
      const c = await counts(code);
      // Keep the shortest passing answer.
      if (!attempt.solved || attempt.chars === undefined || c.chars < attempt.chars) Object.assign(attempt, c, { solvedAt: new Date().toISOString() });
      attempt.solved = true;
      saveAttempt(store, day, attempt);
      setStatus('통과! 🎉', 'ok');
    } else {
      setStatus('아직이에요', 'err');
    }
    $('status').insertAdjacentHTML('beforeend', `<ul class="grade">${lines}</ul>`);
    const hints = g.pass ? [] : g.lines.flatMap(hint);
    if (hints.length) $('status').insertAdjacentHTML('beforeend', `<div class="hint">${hints.map((l) => `<div>${escapeHTML(l).replace(/`([^`]+)`/g, '<code>$1</code>')}</div>`).join('')}</div>`);
    void showResult();
    const s = streak(store, todayN);
    $('streak').textContent = s ? `연속 ${s}일` : '';
  }, 20);
});

$('reset').addEventListener('click', () => {
  $<HTMLTextAreaElement>('code').value = problem.start;
  $<HTMLTextAreaElement>('code').dispatchEvent(new Event('input'));
});

$('give-up').addEventListener('click', () => {
  attempt.gaveUp = true;
  saveAttempt(store, day, attempt);
  void showResult();
});

$('prev-day').addEventListener('click', () => { if (day > 1) { day--; render(); } });
$('next-day').addEventListener('click', () => { if (day < lastDay) { day++; render(); } });
$('go-today').addEventListener('click', () => { day = Math.max(1, todayN); render(); });

// ---------- notes ----------

function renderNotes() {
  const notes = loadNotes(store);
  $('note-list').innerHTML = notes.slice().reverse().map((n: Note) => `
    <li><span class="dim small">${n.day}일차 ${escapeHTML(n.title)}</span> ${escapeHTML(n.text)} <button class="link" data-at="${escapeHTML(n.at)}" title="지우기">×</button></li>`).join('')
    || '<li class="dim small">아직 없어요.</li>';
  const body = notesMarkdown(notes);
  const issue = new URL('https://github.com/suitzero/gfl/issues/new');
  issue.searchParams.set('title', 'GFL 막힌 곳 모음');
  issue.searchParams.set('body', body.length > 6000 ? body.slice(0, 6000) + '\n…' : body);
  $<HTMLAnchorElement>('note-issue').href = issue.toString();
}

$('note-add').addEventListener('click', () => {
  const text = $<HTMLTextAreaElement>('note-text').value.trim();
  if (!text) return;
  addNote(store, { at: new Date().toISOString(), day, problem: problem.id, title: problem.title, text });
  $<HTMLTextAreaElement>('note-text').value = '';
  renderNotes();
});
$('note-list').addEventListener('click', (e) => {
  const at = (e.target as HTMLElement).dataset.at;
  if (at && confirm('이 메모를 지울까요?')) { removeNote(store, at); renderNotes(); }
});
$('note-copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(notesMarkdown(loadNotes(store)));
  $('note-copy').textContent = '복사했어요';
  setTimeout(() => ($('note-copy').textContent = '마크다운 복사'), 1500);
});
$('note-download').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([notesMarkdown(loadNotes(store))], { type: 'text/markdown' }));
  a.download = `gfl-friction-${today()}.md`;
  a.click();
  URL.revokeObjectURL(a.href);
});

render();
requestAnimationFrame(tick);
