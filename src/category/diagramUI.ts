/** Interactive wiring diagram for levels 1 to 5: place boxes, cross wires, set loop passes. */
import { compile, cost, emptyState, identity, type BoxDef, type DiagramState } from './diagram';
import type { DiagramLevel } from './levels';
import { diffMask, FRONT, paint, render, samePicture, scene, THUMB } from './scene';
import { formatGFL } from '../gfl/format';
import { parseGFL } from '../gfl/parser';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const BW = 82, BH = 30, GAP = 10, PLUS = 30;

type Seg = { wire: number; part: 0 | 1 } | { body: true };
const segKey = (s: Seg) => ('body' in s ? 'body' : `${s.wire}:${s.part}`);

function thumb(shape: string): string {
  const c = document.createElement('canvas');
  paint(c, render(scene(shape, THUMB), 96, 72));
  return c.toDataURL();
}

export function mountDiagram(root: HTMLElement, lv: DiagramLevel, onSolved: () => void): void {
  const spec = lv.spec;
  const st: DiagramState = emptyState(spec);
  let selected: Seg = spec.loop ? { body: true } : { wire: 0, part: 0 };
  let solved = false;
  const thumbs = spec.inputs.map((w) => thumb(w.thumb ?? w.shape));
  const cam = spec.camera ?? FRONT;
  const boxOf = (id: string): BoxDef => spec.palette.find((b) => b.id === id) ?? identity;

  root.innerHTML = `
    <p class="task">${esc(lv.task)}</p>
    <div class="palette"><span class="dim">상자:</span>${spec.palette.map((b) => `<button data-add="${b.id}">${esc(b.label)}</button>`).join('')}
      ${spec.cross ? '<button data-cross class="alt">선 꼬기</button>' : ''}
      ${spec.loop ? '<span class="passes"><span class="dim">바퀴</span><button data-pass="-1">−</button><b id="passes"></b><button data-pass="1">+</button></span>' : ''}
      <button data-clear class="alt">비우기</button>
    </div>
    <div class="diagram-wrap"><svg class="diagram"></svg></div>
    <p class="hint dim">선 위의 <b>+</b>를 눌러 상자가 들어갈 자리를 고르고, 놓인 상자를 누르면 빠져.</p>
    <div class="result">
      <figure><canvas class="pic" id="now"></canvas><figcaption>지금 그림</figcaption></figure>
      <figure><canvas class="pic" id="goal"></canvas><figcaption>목표 그림</figcaption></figure>
      <div class="side">
        <div id="verdict" class="verdict"></div>
        <label class="dim"><input type="checkbox" id="diff"> 다른 곳 표시</label>
        <div id="cost" class="cost"></div>
        <details><summary>컴파일된 GFL 코드</summary><pre id="code" class="code"></pre></details>
      </div>
    </div>`;

  const svg = root.querySelector<SVGSVGElement>('svg.diagram')!;
  const nowC = root.querySelector<HTMLCanvasElement>('#now')!;
  const goalC = root.querySelector<HTMLCanvasElement>('#goal')!;
  const diffBox = root.querySelector<HTMLInputElement>('#diff')!;
  const goal = render(scene(spec.target, cam));
  paint(goalC, goal);

  const listOf = (s: Seg): string[] => ('body' in s ? st.body : st.boxes[s.wire][s.part]);

  function drawSvg(): void {
    const two = spec.inputs.length === 2;
    const ys = two ? [44, 124] : [70];
    const segW = (part: 0 | 1) => Math.max(...spec.inputs.map((_, i) => st.boxes[i][part].length)) * (BW + GAP) + PLUS + 16;
    const x0 = 120;
    let out = '';
    const parts: string[] = [];
    // Inputs.
    spec.inputs.forEach((w, i) => {
      parts.push(`<image href="${thumbs[i]}" x="4" y="${ys[i] - 27}" width="72" height="54"/><text x="40" y="${ys[i] + 40}" class="lbl" text-anchor="middle">${esc(w.label)}</text>`);
    });
    const drawSeg = (seg: Seg, x: number, y: number) => {
      const list = listOf(seg);
      const sel = segKey(seg) === segKey(selected);
      list.forEach((id, k) => {
        const bx = x + 8 + k * (BW + GAP);
        const key = segKey(seg);
        parts.push(`<g class="box" data-remove="${key}|${k}"><rect x="${bx}" y="${y - BH / 2}" width="${BW}" height="${BH}" rx="6"/><text x="${bx + BW / 2}" y="${y + 5}" text-anchor="middle">${esc(boxOf(id).label)}</text></g>`);
      });
      const px = x + 8 + list.length * (BW + GAP) + PLUS / 2;
      parts.push(`<g class="plus${sel ? ' sel' : ''}" data-select="${segKey(seg)}"><circle cx="${px}" cy="${y}" r="11"/><text x="${px}" y="${y + 5}" text-anchor="middle">+</text></g>`);
    };
    let x = x0;
    let end: number;
    if (spec.loop) {
      const w = st.body.length * (BW + GAP) + PLUS + 16;
      const lx = x0 + 20, rx = lx + w;
      out += `<line class="wire" x1="76" y1="${ys[0]}" x2="${rx + 60}" y2="${ys[0]}"/>`;
      out += `<path class="loop" d="M ${rx + 8} ${ys[0]} C ${rx + 40} ${ys[0]}, ${rx + 40} ${ys[0] - 52}, ${rx} ${ys[0] - 52} L ${lx} ${ys[0] - 52} C ${lx - 32} ${ys[0] - 52}, ${lx - 32} ${ys[0]}, ${lx - 8} ${ys[0]}"/>`;
      out += `<text class="lbl" x="${(lx + rx) / 2}" y="${ys[0] - 60}" text-anchor="middle">고리 × ${st.passes}바퀴</text>`;
      drawSeg({ body: true }, lx, ys[0]);
      end = rx + 60;
    } else {
      const xA = x0 + segW(0);
      ys.forEach((y, i) => drawSeg({ wire: i, part: 0 }, x0, y));
      if (spec.cross) {
        const cw = 70, xB = xA + cw;
        x = xB + segW(1);
        ys.forEach((y, i) => drawSeg({ wire: i, part: 1 }, xB, y));
        ys.forEach((y) => (out += `<line class="wire" x1="76" y1="${y}" x2="${xA}" y2="${y}"/><line class="wire" x1="${xB}" y1="${y}" x2="${x}" y2="${y}"/>`));
        if (st.crossings % 2 === 1) {
          out += `<path class="wire" d="M ${xA} ${ys[0]} C ${xA + cw / 2} ${ys[0]}, ${xA + cw / 2} ${ys[1]}, ${xB} ${ys[1]}"/><path class="wire" d="M ${xA} ${ys[1]} C ${xA + cw / 2} ${ys[1]}, ${xA + cw / 2} ${ys[0]}, ${xB} ${ys[0]}"/>`;
        } else {
          ys.forEach((y) => (out += `<line class="wire" x1="${xA}" y1="${y}" x2="${xB}" y2="${y}"/>`));
        }
        if (st.crossings > 1) out += `<text class="lbl" x="${xA + cw / 2}" y="${ys[0] - 14}" text-anchor="middle">${st.crossings}번 꼼</text>`;
      } else {
        x = xA;
        ys.forEach((y) => (out += `<line class="wire" x1="76" y1="${y}" x2="${x}" y2="${y}"/>`));
      }
      if (two) {
        const mx = x + 10;
        out += `<line class="wire" x1="${mx + 96}" y1="${(ys[0] + ys[1]) / 2}" x2="${mx + 130}" y2="${(ys[0] + ys[1]) / 2}"/>`;
        parts.push(`<g class="merge"><rect x="${mx}" y="${ys[0] - 18}" width="96" height="${ys[1] - ys[0] + 36}" rx="8"/><text x="${mx + 48}" y="${(ys[0] + ys[1]) / 2 + 5}" text-anchor="middle">${esc(spec.merge!.label)}</text>
          <text class="port" x="${mx + 6}" y="${ys[0] + 4}">①</text><text class="port" x="${mx + 6}" y="${ys[1] + 4}">②</text></g>`);
        end = mx + 130;
      } else {
        end = x + 40;
      }
    }
    const outY = two ? (ys[0] + ys[1]) / 2 : ys[0];
    parts.push(`<text class="lbl" x="${end + 6}" y="${outY + 5}">출력</text>`);
    const width = end + 50, height = two ? 170 : 110;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.style.width = `${width}px`;
    svg.innerHTML = out + parts.join('');
  }

  function update(): void {
    drawSvg();
    const passes = root.querySelector('#passes');
    if (passes) passes.textContent = String(st.passes);
    const shape = compile(spec, st);
    const src = scene(shape, cam);
    const now = render(src);
    const same = samePicture(now, goal);
    paint(nowC, now, diffBox.checked && !same ? diffMask(now, goal) : undefined);
    const c = cost(spec, st);
    root.querySelector('#cost')!.innerHTML = `비용: 상자 ${c.boxes}개${spec.cross ? `, 교차 ${c.crossings}번 (공짜)` : ''}${spec.loop ? `, 상자 실행 ${c.runs}번` : ''}`;
    let code: string;
    try { code = formatGFL(parseGFL(src)); } catch { code = src; }
    root.querySelector('#code')!.textContent = code;
    const verdict = root.querySelector('#verdict')!;
    verdict.className = `verdict ${same ? 'ok' : ''}`;
    verdict.textContent = same ? '목표와 같은 그림이야!' : '아직 목표와 달라.';
    if (same && !solved) { solved = true; onSolved(); }
  }

  root.addEventListener('click', (e) => {
    const t = e.target as Element;
    const add = t.closest('[data-add]')?.getAttribute('data-add');
    if (add) { listOf(selected).push(add); update(); return; }
    if (t.closest('[data-cross]')) { st.crossings++; update(); return; }
    if (t.closest('[data-clear]')) { Object.assign(st, emptyState(spec)); update(); return; }
    const pass = t.closest('[data-pass]')?.getAttribute('data-pass');
    if (pass) { st.passes = Math.max(0, Math.min(spec.loop!.maxPasses, st.passes + Number(pass))); update(); return; }
    const sel = t.closest('[data-select]')?.getAttribute('data-select');
    if (sel) {
      selected = sel === 'body' ? { body: true } : { wire: Number(sel.split(':')[0]), part: Number(sel.split(':')[1]) as 0 | 1 };
      update();
      return;
    }
    const rem = t.closest('[data-remove]')?.getAttribute('data-remove');
    if (rem) {
      const [key, k] = rem.split('|');
      const seg: Seg = key === 'body' ? { body: true } : { wire: Number(key.split(':')[0]), part: Number(key.split(':')[1]) as 0 | 1 };
      listOf(seg).splice(Number(k), 1);
      update();
    }
  });
  diffBox.addEventListener('change', update);
  update();
}
