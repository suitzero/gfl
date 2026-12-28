/**
 * The anytime VM in the browser: Web Workers render one GFL scene grain by
 * grain, coarse to fine. Crash, slow down or corrupt a worker and watch the
 * supervisor notice, hand its squares to the others and start a replacement.
 */
import './style.css';
import { LESSONS } from '../playground/lessons';
import { finalRect } from './address';
import { AnytimeVM, type VMEvent, type WorkerPort } from './vm';
import { Picture } from './picture';

const SCENES = ['primitives-gallery', 'robot', 'octree-places', 'frame-numbers'];
const COLORS = ['#ffb454', '#6cd9d2', '#c792ea', '#8fd48a', '#ff6b6b', '#82aaff', '#f78c6c', '#ffcb6b'];
const workerColor = (id: number) => COLORS[id % COLORS.length];

function browserPort(): WorkerPort {
  const worker = new Worker(new URL('./browserWorker.ts', import.meta.url), { type: 'module' });
  return {
    post: (msg) => worker.postMessage(msg),
    onMessage: (handler) => (worker.onmessage = (event) => handler(event.data)),
    terminate: () => worker.terminate(),
  };
}

const app = document.querySelector<HTMLDivElement>('#app')!;
const cores = navigator.hardwareConcurrency || 4;
app.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> anytime VM</div>
    <span class="dim">grains named by quadtree path, refined coarse to fine, on Web Workers</span>
    <nav>
      <a href="./playground.html">Playground</a>
      <a href="https://github.com/suitzero/gfl/blob/main/docs/anytime-vm.md">Design note</a>
    </nav>
  </header>
  <main class="vm">
    <section class="stage">
      <div class="controls">
        <label>Scene <select id="scene">${SCENES.map((id) => `<option value="${id}">${LESSONS.find((l) => l.id === id)!.title}</option>`).join('')}</select></label>
        <label>Workers <input id="workers" type="number" min="1" max="16" value="${Math.min(4, cores)}"></label>
        <label>Size <select id="size"><option>128</option><option selected>256</option><option>512</option></select></label>
        <label><input id="checks" type="checkbox" checked> spot checks</label>
        <label><input id="hedge" type="checkbox" checked> hedging</label>
        <button id="start" class="primary">Start</button>
        <label><input id="overlay" type="checkbox" checked> who drew what</label>
      </div>
      <div class="canvases">
        <canvas id="picture"></canvas>
        <canvas id="overlay-canvas"></canvas>
      </div>
      <div id="levels" class="levels"></div>
    </section>
    <aside class="side">
      <h3>Workers</h3>
      <p class="dim">Crash stops a worker without telling anyone; the supervisor finds out from missing heartbeats. Lie returns 5% wrong pixels; spot checks catch it. Slow does every grain 8 times.</p>
      <div id="workers-list"></div>
      <h3>Supervisor</h3>
      <div id="summary" class="dim">Press Start.</div>
      <ol id="log" class="log"></ol>
    </aside>
  </main>`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const pictureCanvas = $<HTMLCanvasElement>('picture');
const overlayCanvas = $<HTMLCanvasElement>('overlay-canvas');
const log = $<HTMLOListElement>('log');
let vm: AnytimeVM | null = null;
let raf = 0;

function addLog(text: string, kind = ''): void {
  const li = document.createElement('li');
  li.className = kind;
  li.textContent = text;
  log.prepend(li);
}

const ms = (x: number) => `${Math.round(x)} ms`;

function start(): void {
  vm?.stop();
  cancelAnimationFrame(raf);
  log.innerHTML = '';
  const lesson = LESSONS.find((l) => l.id === $<HTMLSelectElement>('scene').value)!;
  const size = Number($<HTMLSelectElement>('size').value);
  const workers = Math.max(1, Math.min(16, Number($<HTMLInputElement>('workers').value) || 1));
  const tile = 16;
  const current = new AnytimeVM({
    source: lesson.code, finalSize: size, tile, workers, spawn: () => browserPort(),
    spotChecks: $<HTMLInputElement>('checks').checked ? 2 : 0, hedge: $<HTMLInputElement>('hedge').checked,
    deadAfterMs: 500,
  });
  vm = current;
  const picture = new Picture(size, tile);
  for (const c of [pictureCanvas, overlayCanvas]) {
    c.width = size;
    c.height = size;
  }
  const overlay = overlayCanvas.getContext('2d')!;
  overlay.clearRect(0, 0, size, size);
  const image = new ImageData(size, size);
  const levelDone: number[] = [];
  // Distinct grains per level: a caught liar's grains are redone, and must not count twice.
  const levelGrains = Array.from({ length: current.levels }, () => new Set<string>());
  let dirty = true;

  const levelsBox = $('levels');
  const drawLevels = () => {
    levelsBox.innerHTML = levelGrains.map((done, l) => {
      const n = done.size;
      const total = 4 ** l;
      const pct = Math.round((100 * n) / total);
      const label = `${tile * 2 ** l} px`;
      return `<div class="level"><span>${label}</span><i style="width:${pct}%"></i><em>${levelDone[l] === undefined ? `${n}/${total}` : ms(levelDone[l])}</em></div>`;
    }).join('');
  };

  // Rows are built once and then only their text changes, so a button is
  // never replaced between the press and the release of a click.
  const list = $('workers-list');
  list.innerHTML = '';
  const rows = new Map<number, { row: HTMLElement; state: HTMLElement; done: HTMLElement; buttons: HTMLElement }>();
  const drawWorkers = () => {
    const finished = current.stats.doneAt === current.stats.doneAt;
    for (const w of current.workerStates()) {
      let r = rows.get(w.id);
      if (!r) {
        const row = document.createElement('div');
        row.className = 'worker';
        row.innerHTML = `<i style="background:${workerColor(w.id)}"></i><b>#${w.id}</b><span class="state"></span>`
          + `<span class="dim done"></span><span class="buttons"><button data-act="crash" data-id="${w.id}">Crash</button>`
          + `<button data-act="lie" data-id="${w.id}">Lie</button><button data-act="slow" data-id="${w.id}">Slow</button></span>`;
        list.append(row);
        r = { row, state: row.querySelector('.state')!, done: row.querySelector('.done')!, buttons: row.querySelector('.buttons')! };
        rows.set(w.id, r);
      }
      const state = finished && w.state !== 'dead' ? 'finished' : w.state;
      if (r.state.textContent !== state) r.state.textContent = state;
      const done = `${w.done} grains`;
      if (r.done.textContent !== done) r.done.textContent = done;
      r.row.classList.toggle('dead', w.state === 'dead');
      if ((w.state === 'dead' || finished) && r.buttons.isConnected) r.buttons.remove();
    }
  };

  current.on((e: VMEvent) => {
    switch (e.kind) {
      case 'grain': {
        picture.paint(e.path, e.result);
        levelGrains[e.path.length].add(e.path);
        const r = finalRect(e.path, size);
        overlay.clearRect(r.x, r.y, r.size, r.size);
        overlay.strokeStyle = workerColor(e.worker);
        overlay.lineWidth = 1;
        overlay.strokeRect(r.x + 0.5, r.y + 0.5, r.size - 1, r.size - 1);
        dirty = true;
        break;
      }
      case 'level':
        levelDone[e.level] = e.at;
        addLog(`${ms(e.at)}: level ${e.level} done (${tile * 2 ** e.level} px)`);
        break;
      case 'spawn':
        if (e.at > 0) addLog(`${ms(e.at)}: started worker #${e.worker}`, 'good');
        dirty = true;
        break;
      case 'dead':
        addLog(`${ms(e.at)}: worker #${e.worker} ${e.reason === 'silent' ? 'went silent' : e.reason === 'failed-check' ? 'failed a spot check' : e.reason}, declared dead; ${e.reissued} grain(s) handed to others${e.redone ? `, ${e.redone} earlier grain(s) redone` : ''}`, 'bad');
        dirty = true;
        break;
      case 'rejected':
        addLog(`${ms(e.at)}: rejected grain ${e.path || '(root)'} from worker #${e.worker}`, 'bad');
        break;
      case 'hedge':
        addLog(`${ms(e.at)}: grain ${e.path} slow on #${e.from}, also sent to #${e.to}`);
        break;
      case 'done': {
        const s = e.stats;
        $('summary').innerHTML = `Done in <b>${ms(s.doneAt)}</b>: ${s.grains} grains, ${s.attempts} sent, ${s.rejected} rejected, `
          + `${s.deaths.length} deaths, ${s.restarts} restarts, ${s.hedges} hedged, ${Math.round((100 * s.local) / s.grains)}% on their owner. `
          + `First picture at ${ms(s.levelAt[0])}.`;
        addLog(`${ms(e.at)}: done`, 'good');
        dirty = true;
        break;
      }
      case 'stalled':
        $('summary').textContent = 'Every worker is dead and no restarts are left.';
        break;
    }
  });

  const frame = () => {
    if (dirty) {
      image.data.set(picture.data);
      pictureCanvas.getContext('2d')!.putImageData(image, 0, 0);
      drawLevels();
      drawWorkers();
      if (vm === current && current.stats.doneAt !== current.stats.doneAt) {
        $('summary').textContent = `Running: ${ms(current.elapsed())}`;
      }
      dirty = false;
    }
    if (vm === current) raf = requestAnimationFrame(frame);
  };
  const timer = setInterval(() => {
    if (vm !== current || current.stats.doneAt === current.stats.doneAt) clearInterval(timer);
    dirty = true;
  }, 200);
  addLog(`started ${workers} workers on "${lesson.title}" at ${size} px`);
  void current.run();
  raf = requestAnimationFrame(frame);
}

$('workers-list').addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest('button');
  if (!button || !vm) return;
  const id = Number(button.dataset.id);
  const act = button.dataset.act;
  if (act === 'crash') {
    vm.crash(id);
    addLog(`${ms(vm.elapsed())}: you crashed worker #${id} (the supervisor was not told)`);
  } else if (act === 'lie') {
    vm.setFault(id, 'lie', 0.05);
    addLog(`${ms(vm.elapsed())}: worker #${id} now returns 5% wrong pixels`);
  } else if (act === 'slow') {
    vm.setFault(id, 'slow', 8);
    addLog(`${ms(vm.elapsed())}: worker #${id} now does every grain 8 times`);
  }
});

$('start').addEventListener('click', start);
$<HTMLInputElement>('overlay').addEventListener('change', (e) => {
  overlayCanvas.style.display = (e.target as HTMLInputElement).checked ? '' : 'none';
});
