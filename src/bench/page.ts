/** bench.html: the GFL-Spatial leaderboard, read from public/bench/spatial-v1.json (written by `gfl bench report`). */
import './style.css';

interface TierResult { tasks: number; pass: number; firstPass: number }
interface Entry {
  model: string; setting: 'single' | 'feedback'; split: 'public' | 'heldout'; baseline: boolean;
  tasks: number; errors: number; pass: number; firstPass: number; byTier: Record<string, TierResult>;
  firstFailures: Record<string, number>; failures: Record<string, number>; meanAnswers: number; note?: string;
}
interface Data {
  bench: string;
  tiers: { id: string; name: string; about: string; n: number }[];
  failures: { id: string; about: string }[];
  publicSha256: string; heldoutSha256: string | null;
  entries: Entry[];
  examples: { id: string; tier: string; kind: string; instruction: string; source: string; pictures: string[] }[];
  updated: string;
}

const FAIL_COLORS: Record<string, string> = {
  'no-program': '#555d6b', invalid: '#ff6b6b', 'lost-object': '#f78c6c', shortcut: '#c792ea', relation: '#ffcb6b',
  turn: '#82aaff', placement: '#6cd9d2', size: '#8fd48a', occlusion: '#b2ccd6', picture: '#ffb454', collateral: '#8590a2',
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);
const bar = (n: number, d: number) => `<div class="bar"><i style="width:${pct(n, d) * 0.7}px"></i><span>${n}/${d}</span></div>`;

const base = './bench/';
const app = document.querySelector<HTMLDivElement>('#app')!;

function settingTitle(split: string, setting: string): string {
  const s = setting === 'single' ? 'one answer, no feedback' : 'up to 3 answers, a picture of each failed answer shown back';
  return `${split === 'public' ? 'Public split' : 'Held-out split'}: ${s}`;
}

function table(d: Data, es: Entry[]): string {
  const feedback = es[0].setting === 'feedback';
  return `<div class="scroll"><table>
    <tr><th>model</th><th>all</th>${d.tiers.map((t) => `<th title="${esc(t.name)}">${t.id}</th>`).join('')}${feedback ? '<th>first answer</th>' : ''}<th>why the rest failed</th></tr>
    ${es.map((e) => {
      const fails = Object.entries(feedback ? e.failures : e.firstFailures).sort((a, b) => b[1] - a[1]);
      const total = fails.reduce((s, [, n]) => s + n, 0);
      const stack = total ? `<div class="stack" title="${esc(fails.map(([k, n]) => `${k}: ${n}`).join(', '))}">${fails.map(([k, n]) => `<i style="width:${(100 * n) / total}%;background:${FAIL_COLORS[k] ?? '#888'}"></i>`).join('')}</div>` : '<span class="dim">none</span>';
      return `<tr class="${e.baseline ? 'baseline' : ''}"><td>${esc(e.model)}</td><td class="num"><b>${pct(e.pass, e.tasks)}%</b> <span class="dim">${e.pass}/${e.tasks}</span></td>
        ${d.tiers.map((t) => `<td>${e.byTier[t.id] ? bar(e.byTier[t.id].pass, e.byTier[t.id].tasks) : ''}</td>`).join('')}
        ${feedback ? `<td class="num">${e.firstPass}/${e.tasks}</td>` : ''}<td>${stack}</td></tr>`;
    }).join('')}
  </table></div>`;
}

function render(d: Data): void {
  const groups: [string, string][] = [['public', 'single'], ['public', 'feedback'], ['heldout', 'single'], ['heldout', 'feedback']];
  const best = d.entries.filter((e) => !e.baseline && e.split === 'public' && e.setting === 'single').sort((a, b) => b.pass / b.tasks - a.pass / a.tasks)[0];
  const t4 = best?.byTier.t4;
  app.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong>-Spatial</div>
    <span class="dim">${esc(d.bench)}: scene edits graded by a judge, no person looking</span>
    <nav><a href="./playground.html">Playground</a><a href="https://github.com/suitzero/gfl/blob/main/docs/benchmark.md">Write-up</a><a href="https://github.com/suitzero/gfl/tree/main/bench/spatial-v1">Tasks and results</a></nav>
  </header>
  <main>
    <h1>Can a model move things in a 3D scene?</h1>
    <p class="lead">Each task is a small 3D scene written as a program, plus an instruction or a target picture. The model returns the edited program. A judge reads the program and its render and checks what the task asks for: what rests on what, where things are, which way they face, how much of them can be seen, and whether the picture matches. An answer that only <i>looks</i> right (floating, sunk, or moved toward the camera and shrunk) fails.</p>
    <div class="cards">
      <div class="card"><b>${d.tiers.reduce((s, t) => s + t.n, 0)} + ${d.tiers.reduce((s, t) => s + t.n, 0)}</b>public and held-out tasks, four tiers</div>
      <div class="card"><b>0</b>people in the grading loop</div>
      ${best ? `<div class="card"><b>${pct(best.pass, best.tasks)}%</b>best model, one answer, public split</div>` : ''}
      ${t4 ? `<div class="card"><b>${t4.pass}/${t4.tasks}</b>same model on tier 4: restage a picture with turned boxes</div>` : ''}
    </div>

    <h2>Results</h2>
    ${groups.map(([split, setting]) => {
      const es = d.entries.filter((e) => e.split === split && e.setting === setting);
      return es.length ? `<h3>${settingTitle(split, setting)}</h3>${table(d, es)}` : '';
    }).join('')}
    <p class="dim">Gray rows are baselines. "Blind search" is not a model: it edits numbers at random and keeps what raises the judge's score, so it sees a signal no model gets. Its picture tasks show what the judge alone gives away. Updated ${esc(d.updated)}.</p>

    <h3>Failure types</h3>
    <table>${d.failures.map((f) => `<tr><td><span class="fail-swatch" style="background:${FAIL_COLORS[f.id]}"></span><code>${f.id}</code></td><td class="dim">${esc(f.about)}</td></tr>`).join('')}</table>

    <h2>The four tiers</h2>
    <table>${d.tiers.map((t) => `<tr><td class="tier">${t.id}</td><td><b>${esc(t.name)}</b><br><span class="dim">${esc(t.about)}</span></td><td class="num">${t.n}</td></tr>`).join('')}</table>

    <h2>One task from each tier</h2>
    <div class="examples">${d.examples.map((x) => `
      <div class="example">
        <div><span class="tier">${x.tier}</span> <code>${x.id}</code></div>
        <div class="pics">${x.pictures.map((p, i) => `<figure><img src="${base}${p}" alt="${i ? 'target picture' : 'scene now'}"><figcaption>${i ? 'target' : 'scene now'}</figcaption></figure>`).join('')}</div>
        <p>${esc(x.instruction)}</p>
        <details><summary>program</summary><pre>${esc(x.source)}</pre></details>
      </div>`).join('')}
    </div>

    <h2>Run it on a model</h2>
    <pre>git clone https://github.com/suitzero/gfl && cd gfl && npm ci && npm run build:cli
export ANTHROPIC_API_KEY=...   # or OPENAI_API_KEY, GEMINI_API_KEY
node dist-cli/gfl.js bench run --provider anthropic --model &lt;model id&gt; --setting single
node dist-cli/gfl.js bench run --provider openai --model &lt;model id&gt; --setting feedback
node dist-cli/gfl.js bench run --provider compatible --base-url http://localhost:11434/v1 --model &lt;local model&gt;
node dist-cli/gfl.js bench report</pre>
    <p>Every prompt is the same for every model: the language guide, the instruction, the program, a 256 px picture of the scene with an 8 x 8 grid, and the target picture for tiers 3 and 4. Answers are graded by <code>src/judge/</code> against each task's spec, never against one reference answer.</p>

    <h2>Held-out split</h2>
    <p>The held-out tasks come from the same generator with seeds derived from a secret number that is not in the repository. Only their hash is published, so a model cannot have seen them, and anyone can check later that held-out scores came from the committed tasks.</p>
    <pre>public   sha256 ${esc(d.publicSha256)}
held-out sha256 ${esc(d.heldoutSha256 ?? 'not built')}</pre>

    <h2>Limits</h2>
    <ul class="plain">
      <li>60 tasks per split: a gap of 3 to 5 tasks between two runs is within noise. Two separate one-answer passes of the same agent differed by 5 tasks.</li>
      <li>The generator is public, so a model can be trained on tasks like these, though not on the held-out ones.</li>
      <li>Many picture failures are near misses: one color at 0.75 to 0.80 overlap against a bar of 0.80.</li>
      <li>The agent rows ran as coding agents that answered in files, with instructions not to run code; API rows answer in one reply. Same words and pictures, different harness.</li>
    </ul>
    <footer>GFL-Spatial ${esc(d.bench)} · code in <a href="https://github.com/suitzero/gfl/tree/main/src/bench">src/bench</a> · judge in <a href="https://github.com/suitzero/gfl/tree/main/src/judge">src/judge</a></footer>
  </main>`;
}

fetch(`${base}spatial-v1.json`)
  .then((r) => r.json() as Promise<Data>)
  .then(render)
  .catch((e) => (app.innerHTML = `<main><p>Could not load the results: ${esc(String(e))}</p></main>`));
