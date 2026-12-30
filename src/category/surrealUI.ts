/** Levels 11 to 14: Hackenbush boards, building numbers, tiny towers and a perturbation series. All pictures are GFL. */
import { paint, render, scene, W, H } from './scene';
import {
  bestMove, boardValue, bracket, CATALAN, evalSeries, frac, leading, L12_TARGETS, orderRows, outcome, refine, residual, stalkValue, trueRoot,
  type Board, type HackRound,
} from './games';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Straight-on camera, so a click maps to world coordinates directly. */
const FOV = 6;
const DIST = 40;
const CAM = `(camera :position [0 0 ${DIST}] :fov ${FOV})`;
const HALF = DIST * Math.tan((FOV / 2) * Math.PI / 180);
const GROUND = -1.85, GAP = 0.62;
/** Edge height: as tall as fits the longest stalk the round can show. */
export const edgeFor = (longest: number) => Math.min(0.7, 3.5 / Math.max(1, longest));

export function toWorld(canvas: HTMLCanvasElement, e: MouseEvent): [number, number] {
  const r = canvas.getBoundingClientRect();
  const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
  return [((px - W / 2) / H) * 2 * HALF, ((H / 2 - py) / H) * 2 * HALF];
}

/** x position of each stalk, with a wider gap before the stalks from index `split` on. */
function layout(n: number, split: number): number[] {
  const xs: number[] = [];
  let x = 0;
  for (let i = 0; i < n; i++) { if (i > 0) x += i === split ? GAP * 1.8 : GAP; xs.push(x); }
  const mid = n ? (xs[0] + xs[n - 1]) / 2 : 0;
  return xs.map((v) => v - mid);
}

/** A Hackenbush board as GFL: a ground slab, coloured edges, white joints. */
export function boardShape(b: Board, xs: number[], EDGE = edgeFor(Math.max(1, ...b.map((s) => s.length)))): string {
  const parts = [`(material :color "dark-green" (translate :offset [0 ${GROUND - 0.07} 0] (box :size [2.6 0.07 0.2])))`];
  b.forEach((s, i) => {
    for (let k = 0; k < s.length; k++) {
      const y = GROUND + (k + 0.5) * EDGE;
      parts.push(`(material :color "${s[k] === 'B' ? 'blue' : 'red'}" (translate :offset [${xs[i].toFixed(3)} ${y.toFixed(3)} 0] (box :size [0.085 ${(EDGE * 0.44).toFixed(3)} 0.085])))`);
      parts.push(`(material :color "white" (sphere :radius 0.1 :center [${xs[i].toFixed(3)} ${(GROUND + (k + 1) * EDGE).toFixed(3)} 0]))`);
    }
  });
  return `(union ${parts.join(' ')})`;
}

const OUT: Record<string, string> = {
  blue: '누가 먼저 두든 파랑이 이겨.',
  red: '누가 먼저 두든 빨강이 이겨.',
  second: '먼저 두는 쪽이 져. 공평한 판이야!',
  first: '먼저 두는 쪽이 이겨.',
};

/** A stalk from the ground up, as runs: 빨 1 · 파 9. */
const runs = (s: string) => (s.match(/B+|R+/g) ?? []).map((r) => `${r[0] === 'B' ? '파' : '빨'} ${r.length}`).join(' · ');

// ---------- Levels 11 and 13: balance a board, and play it ----------
export function mountHack(root: HTMLElement, rounds: HackRound[], task: string, onSolved: () => void): void {
  let round = 0, pick: string | null = null, solved = false;
  let game: { board: Board; turn: 'B' | 'R'; over: boolean } | null = null;
  root.innerHTML = `
    <p class="task">${task}</p>
    <div class="palette" id="opts"></div>
    <div class="result">
      <figure><canvas class="pic hack" id="hb"></canvas><figcaption id="hcap"></figcaption></figure>
      <div class="side">
        <div id="hout" class="verdict"></div>
        <div><button id="me" class="alt">내가 먼저 두기</button> <button id="cpu" class="alt">컴퓨터가 먼저 두기</button></div>
        <div id="hgame" class="dim small"></div>
        <div id="hnext"></div>
      </div>
    </div>`;
  const canvas = root.querySelector<HTMLCanvasElement>('#hb')!;
  const r = () => rounds[round];
  const edge = () => edgeFor(Math.max(...r().blue.map((s) => s.length), ...r().options.map((s) => s.length)));
  const current = (): Board => (game ? game.board : pick ? [...r().blue, pick] : [...r().blue]);
  const draw = () => {
    const b = current();
    paint(canvas, render(scene(boardShape(b, layout(b.length, r().blue.length), edge()), CAM)));
  };
  const update = () => {
    root.querySelector('#opts')!.innerHTML = `<span class="dim">빨강 쪽에 놓을 줄기:</span>${r().options.map((o) => `<button data-opt="${o}" class="${o === pick ? 'on' : ''}">${runs(o)}</button>`).join('')}`;
    root.querySelector('#hcap')!.textContent = `${round + 1}/${rounds.length}판${game ? ' · 대국 중: 파란 줄기를 눌러 잘라' : ''}`;
    const out = root.querySelector('#hout')!;
    const next = root.querySelector('#hnext')!;
    if (pick) {
      const o = outcome([...r().blue, pick]);
      out.className = `verdict ${o === 'second' ? 'ok' : ''}`;
      out.textContent = OUT[o];
      if (o === 'second') {
        if (round < rounds.length - 1) next.innerHTML = '<button data-next class="next">다음 판</button>';
        else { next.innerHTML = ''; if (!solved) { solved = true; onSolved(); } }
      } else next.innerHTML = '';
    } else { out.className = 'verdict'; out.textContent = '빨강 줄기를 하나 골라서, 먼저 두는 쪽이 지는 공평한 판을 만들어.'; next.innerHTML = ''; }
    draw();
  };
  const status = (s: string) => (root.querySelector('#hgame')!.textContent = s);
  const cpuMove = () => {
    if (!game || game.over) return;
    const m = bestMove(game.board, 'R');
    if (!m) { game.over = true; status('빨강이 자를 게 없어. 네가 이겼어!'); draw(); return; }
    game.board = m.board;
    game.turn = 'B';
    const can = game.board.some((s) => s.includes('B'));
    if (!can) { game.over = true; status('파랑이 자를 게 없어. 컴퓨터가 이겼어.'); } else status('네 차례야.');
    draw();
  };
  const start = (first: 'B' | 'R') => {
    game = { board: current(), turn: first, over: false };
    status(first === 'B' ? '네 차례야.' : '컴퓨터가 생각 중…');
    update();
    if (first === 'R') setTimeout(cpuMove, 350);
  };
  canvas.addEventListener('click', (e) => {
    if (!game || game.over || game.turn !== 'B') return;
    const [x, y] = toWorld(canvas, e);
    const xs = layout(game.board.length, r().blue.length);
    const i = xs.findIndex((v) => Math.abs(v - x) < 0.28);
    if (i < 0) return;
    const k = Math.floor((y - GROUND) / edge());
    const s = game.board[i];
    if (k < 0 || k >= s.length || s[k] !== 'B') return;
    game.board = game.board.map((t, j) => (j === i ? t.slice(0, k) : t));
    game.turn = 'R';
    draw();
    if (!game.board.some((t) => t.includes('R'))) { game.over = true; status('빨강이 자를 게 없어. 네가 이겼어!'); return; }
    status('컴퓨터가 생각 중…');
    setTimeout(cpuMove, 350);
  });
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const o = t.closest('[data-opt]')?.getAttribute('data-opt');
    if (o) { pick = o; game = null; status(''); update(); }
    if (t.closest('[data-next]')) { round++; pick = null; game = null; status(''); update(); }
    if (t.id === 'me') start('B');
    if (t.id === 'cpu') start('R');
  });
  update();
}

// ---------- Level 12: build a number with a stalk ----------
function lineShape(lo: number, hi: number, marks: { v: number; color: string; kind: 'bar' | 'ball' | 'tick' }[]): string {
  const span = hi - lo, X = (v: number) => ((v - lo) / span - 0.5) * 4.8;
  const parts = [`(material :color "light-gray" (box :size [2.5 0.025 0.025]))`];
  let step = 2 ** Math.floor(Math.log2(span / 6));
  if (!(step > 0)) step = 1;
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) {
    const big = Math.abs(t - Math.round(t)) < 1e-9;
    parts.push(`(material :color "${big ? 'white' : 'dark-gray'}" (translate :offset [${X(t).toFixed(3)} 0 0] (box :size [0.012 ${big ? 0.12 : 0.07} 0.012])))`);
  }
  for (const m of marks) {
    if (!Number.isFinite(m.v) || m.v < lo || m.v > hi) continue;
    const x = X(m.v).toFixed(3);
    if (m.kind === 'ball') parts.push(`(material :color "${m.color}" (sphere :radius 0.13 :center [${x} 0 0.1]))`);
    else if (m.kind === 'bar') parts.push(`(material :color "${m.color}" (translate :offset [${x} 0.42 0] (box :size [0.03 0.3 0.03])))`);
    else parts.push(`(material :color "${m.color}" (translate :offset [${x} -0.3 0] (box :size [0.035 0.22 0.035])))`);
  }
  return `(union ${parts.join(' ')})`;
}

export function mountBuild(root: HTMLElement, onSolved: () => void): void {
  let round = 0, stalk = '', solved = false;
  root.innerHTML = `
    <p class="task">줄기 하나를 땅에서부터 쌓아서, 그 줄기의 값이 초록 막대에 딱 오게 만들어. 파랑을 올리면 값이 오른쪽으로, 빨강을 올리면 왼쪽으로 가는데, 얼마나 가는지는 직접 보면서 알아내.</p>
    <div class="palette"><button data-push="B">파랑 올리기</button><button data-push="R">빨강 올리기</button><button data-pop class="alt">맨 위 빼기</button></div>
    <div class="result">
      <figure><canvas class="pic" id="line"></canvas><figcaption id="lcap"></figcaption></figure>
      <figure><canvas class="pic narrow" id="stk"></canvas><figcaption>지금 줄기</figcaption></figure>
      <div class="side"><div id="bmsg" class="verdict"></div><div id="bnums" class="small"></div><div class="small dim">주황 공: 지금 값. 파란·빨간 눈금: 줄기를 더 쌓아도 값이 이 두 눈금 사이를 못 벗어나.</div></div>
    </div>`;
  const update = () => {
    const t = L12_TARGETS[round];
    const { value, left, right } = bracket(stalk);
    const fin = [t.value, value, left, right].filter(Number.isFinite);
    let lo = Math.min(...fin), hi = Math.max(...fin);
    const pad = Math.max(0.25, (hi - lo) * 0.25);
    lo -= pad; hi += pad;
    if (left === -Infinity) lo = Math.min(lo, value - 1.2);
    if (right === Infinity) hi = Math.max(hi, value + 1.2);
    paint(root.querySelector<HTMLCanvasElement>('#line')!, render(scene(lineShape(lo, hi, [
      { v: t.value, color: 'green', kind: 'bar' }, { v: left, color: 'blue', kind: 'tick' }, { v: right, color: 'red', kind: 'tick' }, { v: value, color: 'orange', kind: 'ball' },
    ]), CAM)));
    const xs = layout(1, 1);
    paint(root.querySelector<HTMLCanvasElement>('#stk')!, render(scene(boardShape([stalk], xs, edgeFor(6)), CAM), 96, 144));
    root.querySelector('#lcap')!.textContent = `${round + 1}/${L12_TARGETS.length}판: 보이는 범위 ${frac(Math.round(lo * 16) / 16)} … ${frac(Math.round(hi * 16) / 16)}`;
    root.querySelector('#bnums')!.innerHTML = `목표 <b>${esc(t.label)}</b> · 지금 값 <b>${frac(value)}</b> · 파란 눈금 ${frac(left)} · 빨간 눈금 ${frac(right)} · 줄기 길이 ${stalk.length}`;
    const msg = root.querySelector('#bmsg')!;
    if (value === t.value) {
      msg.className = 'verdict ok';
      if (round < L12_TARGETS.length - 1) msg.innerHTML = `맞았어! 줄기 ${stalk.length}칸으로 ${esc(t.label)}를 만들었어. <button data-next class="next">다음 숫자</button>`;
      else { msg.textContent = '세 숫자 다 만들었어!'; if (!solved) { solved = true; onSolved(); } }
    } else { msg.className = 'verdict'; msg.textContent = ''; }
  };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const p = t.closest('[data-push]')?.getAttribute('data-push');
    if (p && stalk.length < 12) { stalk += p; update(); }
    if (t.closest('[data-pop]')) { stalk = stalk.slice(0, -1); update(); }
    if (t.closest('[data-next]')) { round++; stalk = ''; update(); }
  });
  update();
}

// ---------- Level 14: perturbation ----------
const EPS = [0.2, 0.1, 0.05, 0.025, 0.0125];
function plot(c: number[]): string {
  const pts = EPS.map((e) => [Math.log10(e), Math.log10(Math.max(1e-14, Math.abs(residual(c, e))))]);
  const x0 = -2, x1 = -0.6, y0 = -10, y1 = 0.5;
  const X = (x: number) => 40 + ((x - x0) / (x1 - x0)) * 250, Y = (y: number) => 10 + ((y1 - Math.max(y0, y)) / (y1 - y0)) * 170;
  let s = `<svg class="mini plot" viewBox="0 0 300 210">`;
  for (let y = -10; y <= 0; y += 2) s += `<line class="grid" x1="40" x2="290" y1="${Y(y)}" y2="${Y(y)}"/><text class="tick" x="4" y="${Y(y) + 3}">1e${y}</text>`;
  for (const e of EPS) s += `<text class="tick" x="${X(Math.log10(e)) - 10}" y="200">${e}</text>`;
  s += `<polyline class="line" points="${pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}"/>`;
  s += pts.map(([x, y]) => `<circle class="dot" cx="${X(x)}" cy="${Y(y)}" r="3.5"/>`).join('');
  return s + '</svg>';
}

export function mountPerturb(root: HTMLElement, onSolved: () => void): void {
  const c = [1, 0, 0, 0];
  let solved = false, lo = 1, hi = 2, steps = 0;
  const E = 0.2;
  root.innerHTML = `
    <p class="task">x = 1 + ε·x² 를 풀고 싶어. ε가 작으면 x는 1 근처야. x ≈ 1 + a·ε + b·ε² + c·ε³ 꼴로 어림하고, 계수 a, b, c를 맞춰 봐. 오른쪽 그래프는 ε를 반씩 줄일 때 식이 얼마나 안 맞는지(남은 오차)야. 계수가 맞을수록 선이 가파르게 떨어져.</p>
    <div class="coefs">${['a (ε)', 'b (ε²)', 'c (ε³)'].map((l, i) => `<div class="stepper"><span>${l}</span><button data-c="${i + 1}:-1">−</button><b id="c${i + 1}">0</b><button data-c="${i + 1}:1">+</button></div>`).join('')}</div>
    <div class="result">
      <figure><canvas class="pic" id="pl"></canvas><figcaption>ε = ${E}일 때: 초록 막대가 진짜 해, 주황 공이 어림</figcaption></figure>
      <div class="side"><div id="pplot"></div><div id="pmsg" class="verdict"></div><div id="pnum" class="small dim"></div></div>
    </div>
    <h3>차수별로 맞추기</h3>
    <p class="small dim">왼쪽 x와 오른쪽 1 + ε·x²를 ε의 거듭제곱마다 펼친 계수야. 모든 줄이 같아지면 풀린 거야.</p>
    <div id="orders"></div>
    <details class="small"><summary>풀이 길잡이 (정답이 나와)</summary>
      <p>x = 1 + aε + bε² + cε³를 오른쪽에 넣으면 x² = 1 + 2aε + (a² + 2b)ε² + …이라서</p>
      <pre class="code">1 + ε·x² = 1 + ε + 2a·ε² + (a² + 2b)·ε³ + …</pre>
      <p>왼쪽 x의 같은 차수 계수와 하나씩 같게 놓으면, 낮은 차수부터 차례로 풀려.</p>
      <pre class="code">ε¹:  a = 1
ε²:  b = 2a = 2
ε³:  c = a² + 2b = 5</pre>
      <p>그래서 x ≈ 1 + ε + 2ε² + 5ε³이야. 정확한 해는 x = (1 − √(1 − 4ε)) / (2ε)이고, 이걸 ε로 펼치면 계수가 1, 1, 2, 5, 14, 42, …(카탈랑 수)로 이어져. 한 차수를 맞추려면 그보다 낮은 차수 계수만 있으면 돼서, 매번 한 단계씩만 다듬으면 돼.</p>
    </details>
    <div id="bracketbox" hidden class="square"><p><b>양쪽에서 조이기.</b> 1에서 시작해 x ← 1 + ε·x² 를 한 번씩 해 보면 아래에서, 2에서 시작하면 위에서 진짜 해에 다가가. 한 번이 한 단계 다듬기야.</p>
      <p><button id="ref">한 번 다듬기</button> <span id="bnum" class="small"></span></p></div>`;
  const draw = () => {
    const marks: { v: number; color: string; kind: 'bar' | 'ball' | 'tick' }[] = [{ v: trueRoot(E), color: 'green', kind: 'bar' }, { v: evalSeries(c, E), color: 'orange', kind: 'ball' }];
    if (solved) marks.push({ v: lo, color: 'blue', kind: 'tick' }, { v: hi, color: 'red', kind: 'tick' });
    paint(root.querySelector<HTMLCanvasElement>('#pl')!, render(scene(lineShape(0.9, solved ? 2.05 : 1.6, marks), CAM)));
  };
  const update = () => {
    c.slice(1).forEach((v, i) => (root.querySelector(`#c${i + 1}`)!.textContent = String(v)));
    root.querySelector('#orders')!.innerHTML = `<table class="orders"><tr><th>차수</th><th>왼쪽 x</th><th>오른쪽 1 + εx²</th><th></th></tr>${orderRows(c).map((o) => `<tr><td>ε${'⁰¹²³'[o.k]}</td><td>${o.left}</td><td>${o.right}</td><td class="${o.left === o.right ? 'ok' : 'bad'}">${o.left === o.right ? '같아' : '달라'}</td></tr>`).join('')}</table>`;
    root.querySelector('#pplot')!.innerHTML = plot(c);
    const { a, k } = leading(c);
    const msg = root.querySelector('#pmsg')!;
    const done = c[1] === CATALAN[1] && c[2] === CATALAN[2] && c[3] === CATALAN[3];
    const term = `${Math.abs(a) === 1 ? (a < 0 ? '−' : '') : a}${k === 0 ? (Math.abs(a) === 1 ? '1' : '') : k === 1 ? 'ε' : `ε${'⁰¹²³⁴⁵⁶⁷⁸'[k]}`}`;
    msg.className = `verdict ${done ? 'ok' : ''}`;
    msg.innerHTML = done ? '세 계수 다 맞았어! 이제 남은 오차가 ε⁴부터 시작해.' : `남은 오차의 맨 앞 항: <b>${term}</b>`;
    root.querySelector('#pnum')!.textContent = `ε = ${E}에서 어림 ${evalSeries(c, E).toFixed(5)}, 진짜 해 ${trueRoot(E).toFixed(5)}`;
    if (done && !solved) { solved = true; (root.querySelector('#bracketbox') as HTMLElement).hidden = false; onSolved(); }
    draw();
  };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const d = t.closest('[data-c]')?.getAttribute('data-c');
    if (d) { const [i, s] = d.split(':').map(Number); c[i] = Math.max(-5, Math.min(20, c[i] + s)); update(); }
    if (t.id === 'ref') {
      lo = refine(lo, E); hi = refine(hi, E); steps++;
      root.querySelector('#bnum')!.textContent = `${steps}번: 아래 ${lo.toFixed(5)} ≤ 해 ≤ 위 ${hi.toFixed(5)} (폭 ${(hi - lo).toFixed(5)})`;
      draw();
    }
  });
  update();
}

export { stalkValue, boardValue };
