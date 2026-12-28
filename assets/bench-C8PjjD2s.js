import"./modulepreload-polyfill-P2Xu9kJm.js";/* empty css              */var e={"no-program":`#555d6b`,invalid:`#ff6b6b`,"lost-object":`#f78c6c`,shortcut:`#c792ea`,relation:`#ffcb6b`,turn:`#82aaff`,placement:`#6cd9d2`,size:`#8fd48a`,occlusion:`#b2ccd6`,picture:`#ffb454`,collateral:`#8590a2`},t=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),n=(e,t)=>t?Math.round(100*e/t):0,r=(e,t)=>`<div class="bar"><i style="width:${n(e,t)*.7}px"></i><span>${e}/${t}</span></div>`,i=`./bench/`,a=document.querySelector(`#app`);function o(e,t){return`${e===`public`?`Public split`:`Held-out split`}: ${t===`single`?`one answer, no feedback`:`up to 3 answers, a picture of each failed answer shown back`}`}function s(i,a){let o=a[0].setting===`feedback`;return`<div class="scroll"><table>
    <tr><th>model</th><th>all</th>${i.tiers.map(e=>`<th title="${t(e.name)}">${e.id}</th>`).join(``)}${o?`<th>first answer</th>`:``}<th>why the rest failed</th></tr>
    ${a.map(a=>{let s=Object.entries(o?a.failures:a.firstFailures).sort((e,t)=>t[1]-e[1]),c=s.reduce((e,[,t])=>e+t,0),l=c?`<div class="stack" title="${t(s.map(([e,t])=>`${e}: ${t}`).join(`, `))}">${s.map(([t,n])=>`<i style="width:${100*n/c}%;background:${e[t]??`#888`}"></i>`).join(``)}</div>`:`<span class="dim">none</span>`;return`<tr class="${a.baseline?`baseline`:``}"><td>${t(a.model)}</td><td class="num"><b>${n(a.pass,a.tasks)}%</b> <span class="dim">${a.pass}/${a.tasks}</span></td>
        ${i.tiers.map(e=>`<td>${a.byTier[e.id]?r(a.byTier[e.id].pass,a.byTier[e.id].tasks):``}</td>`).join(``)}
        ${o?`<td class="num">${a.firstPass}/${a.tasks}</td>`:``}<td>${l}</td></tr>`}).join(``)}
  </table></div>`}function c(r){let c=[[`public`,`single`],[`public`,`feedback`],[`heldout`,`single`],[`heldout`,`feedback`]],l=r.entries.filter(e=>!e.baseline&&e.split===`public`&&e.setting===`single`).sort((e,t)=>t.pass/t.tasks-e.pass/e.tasks)[0],u=l?.byTier.t4;a.innerHTML=`
  <header class="top">
    <div class="brand"><strong>GFL</strong>-Spatial</div>
    <span class="dim">${t(r.bench)}: scene edits graded by a judge, no person looking</span>
    <nav><a href="./playground.html">Playground</a><a href="https://github.com/suitzero/gfl/blob/main/docs/benchmark.md">Write-up</a><a href="https://github.com/suitzero/gfl/tree/main/bench/spatial-v1">Tasks and results</a></nav>
  </header>
  <main>
    <h1>Can a model move things in a 3D scene?</h1>
    <p class="lead">Each task is a small 3D scene written as a program, plus an instruction or a target picture. The model returns the edited program. A judge reads the program and its render and checks what the task asks for: what rests on what, where things are, which way they face, how much of them can be seen, and whether the picture matches. An answer that only <i>looks</i> right (floating, sunk, or moved toward the camera and shrunk) fails.</p>
    <div class="cards">
      <div class="card"><b>${r.tiers.reduce((e,t)=>e+t.n,0)} + ${r.tiers.reduce((e,t)=>e+t.n,0)}</b>public and held-out tasks, four tiers</div>
      <div class="card"><b>0</b>people in the grading loop</div>
      ${l?`<div class="card"><b>${n(l.pass,l.tasks)}%</b>best model, one answer, public split</div>`:``}
      ${u?`<div class="card"><b>${u.pass}/${u.tasks}</b>same model on tier 4: restage a picture with turned boxes</div>`:``}
    </div>

    <h2>Results</h2>
    ${c.map(([e,t])=>{let n=r.entries.filter(n=>n.split===e&&n.setting===t);return n.length?`<h3>${o(e,t)}</h3>${s(r,n)}`:``}).join(``)}
    <p class="dim">Gray rows are baselines. "Blind search" is not a model: it edits numbers at random and keeps what raises the judge's score, so it sees a signal no model gets. Its picture tasks show what the judge alone gives away. Updated ${t(r.updated)}.</p>

    <h3>Failure types</h3>
    <table>${r.failures.map(n=>`<tr><td><span class="fail-swatch" style="background:${e[n.id]}"></span><code>${n.id}</code></td><td class="dim">${t(n.about)}</td></tr>`).join(``)}</table>

    <h2>The four tiers</h2>
    <table>${r.tiers.map(e=>`<tr><td class="tier">${e.id}</td><td><b>${t(e.name)}</b><br><span class="dim">${t(e.about)}</span></td><td class="num">${e.n}</td></tr>`).join(``)}</table>

    <h2>One task from each tier</h2>
    <div class="examples">${r.examples.map(e=>`
      <div class="example">
        <div><span class="tier">${e.tier}</span> <code>${e.id}</code></div>
        <div class="pics">${e.pictures.map((e,t)=>`<figure><img src="${i}${e}" alt="${t?`target picture`:`scene now`}"><figcaption>${t?`target`:`scene now`}</figcaption></figure>`).join(``)}</div>
        <p>${t(e.instruction)}</p>
        <details><summary>program</summary><pre>${t(e.source)}</pre></details>
      </div>`).join(``)}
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
    <pre>public   sha256 ${t(r.publicSha256)}
held-out sha256 ${t(r.heldoutSha256??`not built`)}</pre>

    <h2>Limits</h2>
    <ul class="plain">
      <li>60 tasks per split: a gap of 3 to 5 tasks between two runs is within noise. Two separate one-answer passes of the same agent differed by 5 tasks.</li>
      <li>The generator is public, so a model can be trained on tasks like these, though not on the held-out ones.</li>
      <li>Many picture failures are near misses: one color at 0.75 to 0.80 overlap against a bar of 0.80.</li>
      <li>The agent rows ran as coding agents that answered in files, with instructions not to run code; API rows answer in one reply. Same words and pictures, different harness.</li>
    </ul>
    <footer>GFL-Spatial ${t(r.bench)} · code in <a href="https://github.com/suitzero/gfl/tree/main/src/bench">src/bench</a> · judge in <a href="https://github.com/suitzero/gfl/tree/main/src/judge">src/judge</a></footer>
  </main>`}fetch(`${i}spatial-v1.json`).then(e=>e.json()).then(c).catch(e=>a.innerHTML=`<main><p>Could not load the results: ${t(String(e))}</p></main>`);