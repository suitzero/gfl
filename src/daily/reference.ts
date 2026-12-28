/**
 * The cheat sheet beside the daily problem: every GFL node and its parameters,
 * read from the schema the parser checks against (so it cannot drift), with a
 * one-line example each, and the full grammar summary agents are given.
 */
import { NODE_SPECS, LOD_PARAMS, grammarSummary, type ParamSpec } from '../gfl/schema';
import { OPS, CONSTANTS } from '../gfl/expr';
import { PALETTE } from '../gfl/palette';

/** One example per node; `daily.test.ts` parses every one. */
export const NODE_EXAMPLES: Record<string, string> = {
  sphere: '(sphere :radius .5 :center [0 1 0])',
  box: '(translate :offset [0 1 0] (box :size [.5 .2 .5]))',
  plane: '(plane :offset 1)',
  translate: '(translate :offset [1 0 0] (sphere))',
  rotate: '(rotate :axis [0 1 0] :angle .8 (box :size [1 .2 .2]))',
  scale: '(scale :factor 1.5 (box :size [.5 .5 .5]))',
  repeat: '(repeat :count 5 :spacing 1.2 (sphere :radius .4))',
  mirror: '(mirror :axis [1 0 0] (sphere :radius .3 :center [.6 0 0]))',
  'radial-repeat': '(radial-repeat :count 6 (sphere :radius .3 :center [1 0 0]))',
  union: '(union (sphere) (box :size [.5 2 .5]))',
  intersect: '(intersect (box :size [.5 .5 .5]) (sphere :radius .65))',
  subtract: '(subtract (box :size [.5 .5 .5]) (sphere :radius .65))',
  'smooth-union': '(smooth-union :k .3 (sphere :radius .5) (sphere :radius .3 :center [.6 0 0]))',
  material: '(material :color "orange" (sphere))',
  refine: '(refine :cost 50 :fallback (box :size [.5 .5 .5]) (sphere))',
  scene: '(scene (camera :position [0 1 4]) (sphere) (plane :offset 1))',
  camera: '(scene (camera :position [3 2 3] :fov 50) (sphere))',
};

const CATEGORY_TITLES: Record<string, string> = {
  primitive: '도형', transform: '변환 (자식 하나)', csg: '합치기', modifier: '꾸미기', scene: '장면', 'scene-item': '장면 안에만',
};

const escapeHTML = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function paramText(name: string, p: ParamSpec): string {
  const type = p.type === 'vec3' ? '[x y z]' : p.integer ? '정수' : p.type === 'number' ? '수' : p.type === 'color' ? '색' : p.type;
  const def = p.default === undefined ? '' : Array.isArray(p.default) ? ` = [${p.default.join(' ')}]` : ` = ${p.default}`;
  return `:${name} ${type}${def}`;
}

/** The node's parameters in one line, for the editor's help bar. Empty for a node that takes none. */
export function signature(type: string): string {
  const spec = NODE_SPECS[type];
  if (!spec) return '';
  const params = Object.entries(spec.params).filter(([, p]) => !p.inert);
  const [min, max] = spec.children;
  const kids = max === 0 ? '' : max === 1 ? ' 자식' : min === 0 ? ' 항목…' : ' 자식…';
  return `(${type}${params.map(([n]) => ` :${n}`).join('')}${kids})`;
}

export function cheatSheetHTML(game: boolean): string {
  const groups: Record<string, string[]> = {};
  for (const [name, spec] of Object.entries(NODE_SPECS)) {
    if (spec.inert) continue;
    const params = Object.entries(spec.params).filter(([, p]) => !p.inert);
    (groups[spec.category] ??= []).push(`
      <div class="ref-node">
        <div><code class="head">${escapeHTML(name)}</code> <span class="dim">${escapeHTML(spec.doc)}</span></div>
        <div class="params">${params.length ? params.map(([n, p]) => `<code title="${escapeHTML(p.doc)}">${escapeHTML(paramText(n, p))}</code>`).join(' ') : '<span class="dim">매개변수 없음</span>'}</div>
        ${NODE_EXAMPLES[name] ? `<div class="ex"><code>${escapeHTML(NODE_EXAMPLES[name])}</code></div>` : ''}
      </div>`);
  }
  const ops = Object.entries(OPS).map(([op, o]) => `<code title="${escapeHTML(o.doc)}">${escapeHTML(op)}</code>`).join(' ');
  const swatches = PALETTE.map(({ name, rgb }) => `<span class="swatch"><i style="background: rgb(${rgb.join(',')})"></i>${name}</span>`).join('');
  const cart = `
    <h3>게임 카트</h3>
    <div class="ref-node"><div><code>(state 이름 값 …)</code> <span class="dim">이름과 처음 값</span></div>
    <div><code>(step 이름 다음값 …)</code> <span class="dim">모든 이름을 지금 값으로 한꺼번에 계산; 빠진 이름은 그대로</span></div>
    <div class="params"><code>L R U D A</code> <span class="dim">버튼(누르면 1)</span> <code>f</code> <span class="dim">프레임 번호</span></div>
    <div class="params"><code>(if c a b)</code> <code>&lt; &gt; &lt;= &gt;= =</code> <code>and or not</code> <span class="dim">step 안에서만, 참은 1</span></div></div>`;
  return `
    <p class="tip">물체를 옮기는 건 <code>translate</code>예요. <code>:center</code>는 <code>sphere</code>에만 있고, <code>box</code>는 늘 원점에 있어서 <code>(translate :offset [x y z] (box …))</code>로 옮깁니다. <code>:size</code>는 반 크기예요.</p>
    ${Object.entries(groups).map(([cat, items]) => `<h3>${CATEGORY_TITLES[cat] ?? cat}</h3>${items.join('')}`).join('')}
    <h3>모든 도형에 붙는 것</h3>
    <div class="params">${Object.entries(LOD_PARAMS).map(([n, p]) => `<code title="${escapeHTML(p.doc)}">${escapeHTML(paramText(n, p))}</code>`).join(' ')}</div>
    <h3>코드</h3>
    <div class="ref-node">
      <div><code>(define r .4)</code> <code>(define (f x) …)</code> <code>(let ((a 1)) …)</code> <code>time</code> <code>; 주석</code></div>
      <div class="params">${ops}</div>
      <div class="params"><span class="dim">상수</span> ${Object.keys(CONSTANTS).map((c) => `<code>${c}</code>`).join(' ')}</div>
    </div>
    ${game ? cart : ''}
    <h3>색</h3>
    <div class="palette">${swatches}</div>
    <details><summary>에이전트가 받는 문법 전문 (영어)</summary><pre class="ref">${escapeHTML(grammarSummary())}</pre></details>`;
}
