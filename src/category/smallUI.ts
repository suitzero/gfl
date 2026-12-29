/** Levels 6 to 10: functor, Galois connection, co-design, and the two Kan extension levels. */
import { paint, render, scene, TOP } from './scene';
import { A_BOXES, B_BOXES, commutes, COMPOSITE, VIEW3D, withFloor, WORLD } from './functor';
import { cover, fit, galoisShape, ROUNDS } from './galois';
import { BOARDS, BOARD_CAMERA, BUDGETS, compose, PHI, PSI, WAVES, boardShape, witnesses } from './codesign';
import { answer, bestTest, forced, idx, L9_OBS, N, randomStair, testsNeeded, xy, type Obs, type Stair } from './kan';
import type { BoxDef } from './diagram';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function pic(src: string, w = 96, h = 72): string {
  const c = document.createElement('canvas');
  paint(c, render(src, w, h));
  return c.toDataURL();
}
const img = (src: string, cls = 'thumb', w = 96, h = 72) => `<img class="${cls}" src="${pic(src, w, h)}" alt="">`;

// ---------- Level 6: functor ----------
export function mountFunctor(root: HTMLElement, onSolved: () => void): void {
  const choice: Record<string, string> = {};
  let solved = false;
  const wrapAll = (ids: string[], boxes: BoxDef[], s: string) => ids.reduce((acc, id) => boxes.find((b) => b.id === id)!.wrap(acc), s);
  root.innerHTML = `
    <p class="task">왼쪽은 3D 세계, 오른쪽은 위에서 내려다본 지도야. 3D 상자마다 지도 상자 하나를 골라 줘. 조건은 하나: 3D에서 상자를 쓰고 지도로 본 것과, 지도로 먼저 보고 고른 상자를 쓴 것이 같아야 해.</p>
    <div class="fx-head">
      <figure>${img(scene(withFloor(WORLD), VIEW3D))}<figcaption>3D 세계</figcaption></figure>
      <figure>${img(scene(WORLD, TOP))}<figcaption>그 지도</figcaption></figure>
    </div>
    <table class="fx">
      <tr><th>3D 상자</th><th>3D에서 쓰고 나서</th><th>그걸 지도로 본 것</th><th>지도 상자</th><th>지도에 고른 상자를 쓴 것</th><th></th></tr>
      ${A_BOXES.map((a) => `<tr data-row="${a.id}">
        <td><b>${esc(a.label)}</b></td>
        <td>${img(scene(withFloor(a.wrap(WORLD)), VIEW3D))}</td>
        <td>${img(scene(a.wrap(WORLD), TOP))}</td>
        <td><select data-map="${a.id}"><option value="">고르기</option>${B_BOXES.map((b) => `<option value="${b.id}">${esc(b.label)}</option>`).join('')}</select></td>
        <td class="mapped"></td><td class="mark"></td></tr>`).join('')}
    </table>
    <div id="composite"></div>`;
  const update = () => {
    let all = true;
    for (const a of A_BOXES) {
      const row = root.querySelector(`[data-row="${a.id}"]`)!;
      const b = B_BOXES.find((x) => x.id === choice[a.id]);
      row.querySelector('.mapped')!.innerHTML = b ? img(scene(b.wrap(WORLD), TOP)) : '';
      const ok = !!b && commutes(a, b);
      row.querySelector('.mark')!.innerHTML = b ? (ok ? '<span class="ok">같아</span>' : '<span class="err">달라</span>') : '';
      all &&= ok;
    }
    const comp = root.querySelector('#composite')!;
    if (all) {
      const seq = COMPOSITE.map((id) => A_BOXES.find((a) => a.id === id)!.label).join(' → ');
      const mapped = COMPOSITE.map((id) => B_BOXES.find((b) => b.id === choice[id])!.label).join(' → ');
      comp.innerHTML = `<div class="square"><p><b>이어 붙여도 될까?</b> 3D에서 ${esc(seq)}를 차례로 쓰고 지도로 본 것과, 지도에서 ${esc(mapped)}를 쓴 것:</p>
        <div class="fx-head"><figure>${img(scene(wrapAll(COMPOSITE, A_BOXES, WORLD), TOP))}<figcaption>3D에서 이어 쓰고 지도로</figcaption></figure>
        <figure>${img(scene(wrapAll(COMPOSITE.map((id) => choice[id]), B_BOXES, WORLD), TOP))}<figcaption>지도에서 이어 쓰기</figcaption></figure></div>
        <p class="ok">상자 하나하나가 맞으니, 이어 붙인 것도 저절로 같아.</p></div>`;
      if (!solved) { solved = true; onSolved(); }
    } else comp.innerHTML = '';
  };
  root.addEventListener('change', (e) => {
    const sel = e.target as HTMLSelectElement;
    if (sel.dataset.map) { choice[sel.dataset.map] = sel.value; update(); }
  });
  update();
}

// ---------- Level 7: Galois connection ----------
export function mountGalois(root: HTMLElement, onSolved: () => void): void {
  let round = 0, up = 1, down = 1;
  root.innerHTML = `
    <p class="task">주황 막대를 똑같은 크기의 블록으로 재. 파란 줄은 막대를 <b>다 덮는 가장 적은</b> 블록, 초록 줄은 막대 안에 <b>들어가는 가장 많은</b> 블록이야. 블록은 쪼갤 수 없어.</p>
    <div class="result"><figure><canvas class="pic" id="g"></canvas><figcaption id="gcap"></figcaption></figure>
      <div class="side">
        <div class="stepper"><span class="blue">덮는 블록</span><button data-d="up:-1">−</button><b id="up"></b><button data-d="up:1">+</button></div>
        <div class="stepper"><span class="green">들어가는 블록</span><button data-d="down:-1">−</button><b id="down"></b><button data-d="down:1">+</button></div>
        <div id="gmsg" class="verdict"></div>
      </div></div>`;
  const canvas = root.querySelector<HTMLCanvasElement>('#g')!;
  const update = () => {
    const r = ROUNDS[round];
    paint(canvas, render(scene(galoisShape(r, up, down))));
    root.querySelector('#up')!.textContent = String(up);
    root.querySelector('#down')!.textContent = String(down);
    root.querySelector('#gcap')!.textContent = `${round + 1}/${ROUNDS.length}판: 막대 ${r.length}, 블록 ${r.block}`;
    const msgs: string[] = [];
    const c = cover(r), f = fit(r);
    msgs.push(up < c ? '파란 줄이 막대를 다 못 덮어.' : up > c ? '파란 줄은 더 적게도 덮을 수 있어.' : '파란 줄 맞아.');
    msgs.push(down > f ? '초록 줄이 막대 밖으로 튀어나와.' : down < f ? '초록 줄에 하나 더 들어가.' : '초록 줄 맞아.');
    const msg = root.querySelector('#gmsg')!;
    const both = up === c && down === f;
    msg.className = `verdict ${both ? 'ok' : ''}`;
    msg.innerHTML = msgs.join('<br>') + (both ? (round < ROUNDS.length - 1 ? '<br><button data-next>다음 막대</button>' : '<br>세 판 다 맞았어!') : '');
    if (both && round === ROUNDS.length - 1) onSolved();
  };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const d = t.closest('[data-d]')?.getAttribute('data-d');
    if (d) {
      const [k, s] = d.split(':');
      if (k === 'up') up = Math.max(0, Math.min(8, up + Number(s)));
      else down = Math.max(0, Math.min(8, down + Number(s)));
      update();
    }
    if (t.closest('[data-next]')) { round++; up = 1; down = 1; update(); }
  });
  update();
}

// ---------- Level 8: co-design ----------
export function mountCodesign(root: HTMLElement, onSolved: () => void): void {
  const goal = compose(PHI, PSI);
  const guess: (boolean | null)[][] = goal.map((r) => r.map(() => null));
  let solved = false;
  const boardImg = BOARDS.map((b) => img(scene(boardShape(b.len), BOARD_CAMERA), 'board', 90, 24));
  const mark = (v: boolean | null) => (v === null ? '?' : v ? '○' : '✕');
  const table = (rows: string[], cols: string[], cell: (i: number, j: number) => string, corner: string) =>
    `<table class="rel"><tr><th>${corner}</th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r, i) => `<tr><th>${r}</th>${cols.map((_, j) => cell(i, j)).join('')}</tr>`).join('')}</table>`;
  const boardHead = BOARDS.map((b, k) => `${boardImg[k]}<br>${esc(b.name)}`);
  root.innerHTML = `
    <p class="task">이 동네에서 파도에 맞는 보드(왼쪽 표)와, 예산으로 살 수 있는 보드(가운데 표)를 알아. 이걸로 "이 파도를 이 예산으로 탈 수 있나?" 표를 채워. 칸을 누르면 ? → ○ → ✕ 순서로 바뀌어.</p>
    <div class="rels">
      <div><h3>파도 → 보드: 탈 수 있나</h3>${table(WAVES, boardHead, (i, j) => `<td class="fixed ${PHI[i][j] ? 'y' : 'n'}">${mark(PHI[i][j])}</td>`, '')}</div>
      <div><h3>보드 → 예산: 살 수 있나</h3>${table(boardHead, BUDGETS, (i, j) => `<td class="fixed ${PSI[i][j] ? 'y' : 'n'}">${mark(PSI[i][j])}</td>`, '')}</div>
      <div><h3>파도 → 예산: 네가 채울 표</h3><div id="mine"></div></div>
    </div>
    <div id="cmsg" class="verdict"></div>`;
  const update = () => {
    const done = guess.every((r, i) => r.every((v, j) => v === goal[i][j]));
    root.querySelector('#mine')!.innerHTML = table(WAVES, BUDGETS, (i, j) => {
      const v = guess[i][j];
      const wrong = v !== null && v !== goal[i][j];
      const why = done && goal[i][j] ? ` title="${witnesses(i, j).map((k) => BOARDS[k].name).join(', ')}로 돼"` : '';
      return `<td class="pick ${v === null ? '' : v ? 'y' : 'n'} ${wrong ? 'wrong' : ''}" data-c="${i}:${j}"${why}>${mark(v)}${done && goal[i][j] ? `<small>${witnesses(i, j).map((k) => BOARDS[k].name).join('·')}</small>` : ''}</td>`;
    }, '');
    const filled = guess.every((r) => r.every((v) => v !== null));
    const msg = root.querySelector('#cmsg')!;
    msg.className = `verdict ${done ? 'ok' : ''}`;
    msg.textContent = done ? '다 맞았어! 칸마다 그걸 가능하게 하는 보드를 적어 뒀어.' : filled ? '틀린 칸이 빨갛게 표시돼.' : '';
    root.querySelectorAll('td.wrong').forEach((td) => td.classList.toggle('show', filled));
    if (done && !solved) { solved = true; onSolved(); }
  };
  root.addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest('[data-c]')?.getAttribute('data-c');
    if (!c) return;
    const [i, j] = c.split(':').map(Number);
    const v = guess[i][j];
    guess[i][j] = v === null ? true : v ? false : null;
    update();
  });
  update();
}

// ---------- Levels 9 and 10: Kan extensions ----------
const DAYS = Array.from({ length: N }, (_, x) => `${x + 1}주`);
let boardIcons: string[] | null = null;
const icons = () => (boardIcons ??= Array.from({ length: N }, (_, y) => img(scene(boardShape(y + 2), BOARD_CAMERA), 'board', 72, 20)));

function grid(cell: (i: number) => string): string {
  let h = '<div class="kgrid">';
  for (let y = N - 1; y >= 0; y--) {
    h += `<div class="ky">${icons()[y]}</div>`;
    for (let x = 0; x < N; x++) h += cell(idx(x, y));
  }
  h += '<div></div>' + DAYS.map((d) => `<div class="kx">${d}</div>`).join('') + '</div>';
  return h;
}
const AXES = '<p class="dim small">가로: 연습한 기간, 세로: 보드 크기(위로 갈수록 큰 보드). 연습을 더 하거나 보드가 클수록 테이크오프가 쉬워져.</p>';

export function mountKanPaint(root: HTMLElement, onSolved: () => void): void {
  const truth = forced(L9_OBS);
  const mine: (boolean | null)[] = truth.map((_, i) => (L9_OBS.has(i) ? L9_OBS.get(i)! : null));
  let solved = false, checked = false;
  root.innerHTML = `
    <p class="task">친구 네 명이 테이크오프를 해 봤어(점 찍힌 칸). 나머지 칸 중에서 <b>이것만 보고 확실히 말할 수 있는</b> 칸만 성공(초록)이나 실패(빨강)로 칠해. 확실하지 않은 칸은 비워 둬. 칸을 누르면 비움 → 성공 → 실패 순서로 바뀌어.</p>
    ${AXES}
    <div id="kg"></div>
    <p><button id="check">확인</button> <span id="kmsg" class="verdict"></span></p>`;
  const update = () => {
    root.querySelector('#kg')!.innerHTML = grid((i) => {
      const obs = L9_OBS.has(i);
      const v = mine[i];
      const wrong = checked && v !== truth[i];
      return `<button class="kc ${v === null ? '' : v ? 'y' : 'n'} ${obs ? 'obs' : ''} ${wrong ? 'wrong' : ''}" data-k="${i}"${obs ? ' disabled' : ''}>${obs ? '●' : ''}</button>`;
    });
  };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const k = t.closest('[data-k]')?.getAttribute('data-k');
    if (k && !solved) {
      const i = Number(k);
      mine[i] = mine[i] === null ? true : mine[i] ? false : null;
      checked = false;
      update();
    }
    if (t.id === 'check') {
      checked = true;
      const bad = mine.filter((v, i) => v !== truth[i]).length;
      const msg = root.querySelector('#kmsg')!;
      if (bad === 0) { msg.className = 'verdict ok'; msg.textContent = '정확해! 확실한 칸은 딱 그것뿐이야.'; solved = true; onSolved(); }
      else {
        const missing = mine.filter((v, i) => v === null && truth[i] !== null).length;
        const over = mine.filter((v, i) => v !== null && truth[i] === null).length;
        msg.className = 'verdict';
        msg.textContent = `${bad}칸이 달라.${missing ? ` 확실한데 비워 둔 칸이 ${missing}개.` : ''}${over ? ` 확실하지 않은데 칠한 칸이 ${over}개.` : ''}`;
      }
      update();
    }
  });
  update();
}

export const KAN_BUDGET = 14;
export function mountKanTest(root: HTMLElement, onSolved: () => void): void {
  let seed = (Date.now() % 100000) + 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let stair: Stair, obs: Obs, over: boolean;
  let solved = false;
  const reset = () => { stair = randomStair(rand); obs = new Map(); over = false; update(); };
  root.innerHTML = `
    <p class="task">이번엔 정답이 숨어 있어. 칸을 눌러 시험하면 결과가 나와. 시험 ${KAN_BUDGET}번 안에 판 전체를 확실하게 만들어 봐. 시험 결과로 확실해진 칸은 저절로 연하게 칠해져.</p>
    ${AXES}
    <div id="kg"></div>
    <p><span id="kstat"></span> <button id="again" class="alt">새 판</button> <button id="hint" class="alt">한 수 보기</button></p>
    <p id="kmsg" class="verdict"></p>`;
  const update = () => {
    const f = forced(obs);
    const unknown = f.filter((v) => v === null).length;
    root.querySelector('#kg')!.innerHTML = grid((i) => {
      const tested = obs.has(i);
      const v = f[i];
      const cls = tested ? (obs.get(i) ? 'y' : 'n') : v === null ? 'unk' : v ? 'y soft' : 'n soft';
      return `<button class="kc ${cls} ${tested ? 'obs' : ''}" data-k="${i}"${tested || v !== null || over ? ' disabled' : ''}>${tested ? '●' : ''}</button>`;
    });
    root.querySelector('#kstat')!.textContent = `시험 ${obs.size}/${KAN_BUDGET}번, 모르는 칸 ${unknown}개`;
    const msg = root.querySelector('#kmsg')!;
    if (unknown === 0) {
      over = true;
      const best = testsNeeded(stair);
      msg.className = 'verdict ok';
      msg.textContent = `${obs.size}번 만에 판 전체가 확실해졌어! 이 판은 매번 가장 반반으로 갈리는 칸을 고르면 ${best}번이 걸려.`;
      if (!solved) { solved = true; onSolved(); }
    } else if (obs.size >= KAN_BUDGET) {
      over = true;
      msg.className = 'verdict';
      msg.textContent = '시험을 다 썼는데 모르는 칸이 남았어. 새 판으로 다시 해 봐.';
    } else msg.textContent = '';
  };
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const k = t.closest('[data-k]')?.getAttribute('data-k');
    if (k && !over) { const i = Number(k); if (forced(obs)[i] === null) { obs.set(i, answer(stair, i)); update(); } }
    if (t.id === 'again') reset();
    if (t.id === 'hint' && !over) {
      const b = bestTest(obs);
      if (b !== null) {
        const [x, y] = xy(b);
        root.querySelector('#kmsg')!.textContent = `${DAYS[x]}, 아래에서 ${y + 1}번째 보드 칸을 시험하면 남은 가능성이 가장 반반으로 갈려.`;
      }
    }
  });
  reset();
}
