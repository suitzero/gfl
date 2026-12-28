/**
 * Error messages for the daily editor: the parser's message, plus a Korean
 * line that names the closest real word and, for the usual mix-ups, says what
 * to write instead.
 */
import { NODE_SPECS, LOD_PARAMS, canonicalType, isGeometry } from '../gfl/schema';
import { OPS, CONSTANTS } from '../gfl/expr';

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Closest options: an option the word starts (or is started by) first, then by edit distance, at most 2 away. */
export function closest(word: string, options: readonly string[], n = 3): string[] {
  const w = word.toLowerCase();
  return options
    .map((o) => ({ o, d: o.startsWith(w) || w.startsWith(o) ? 0.5 : distance(w, o.toLowerCase()) }))
    .filter((x) => x.d <= 2)
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((x) => x.o);
}

const paramsOf = (type: string) => {
  const spec = NODE_SPECS[type];
  return [...Object.keys(spec.params), ...(isGeometry(spec) ? Object.keys(LOD_PARAMS) : [])];
};

/** Nodes that do take a parameter. */
const nodesWith = (param: string) => Object.keys(NODE_SPECS).filter((t) => Object.hasOwn(NODE_SPECS[t].params, param));

/** Special advice for words people reach for that GFL spells another way. */
const MOVES: Record<string, string> = {
  center: '옮기려면 `(translate :offset [x y z] (…))`로 감싸세요.',
  position: '도형을 옮기려면 `(translate :offset [x y z] (…))`로 감싸세요. `:position`은 camera에만 있어요.',
  color: '색은 `(material :color "orange" (…))`로 감싸서 칠해요.',
  rotation: '돌리려면 `(rotate :axis [0 1 0] :angle 라디안 (…))`로 감싸세요.',
  angle: '돌리려면 `(rotate :axis [0 1 0] :angle 라디안 (…))`로 감싸세요.',
  scale: '크기를 바꾸려면 `(scale :factor 배수 (…))`로 감싸세요.',
  radius: '상자는 `:size [반너비 반높이 반깊이]`를 써요.',
  width: '`:size`는 반 크기 [x y z]예요.',
  height: '`:size`는 반 크기 [x y z]예요.',
};

/** Korean help lines for a parser or cart error message. Empty when there is nothing to add. */
export function hint(message: string): string[] {
  let m = /Unknown parameter ':([^']+)' for '([^']+)'/.exec(message);
  if (m) {
    const [, param, type] = m;
    const valid = paramsOf(type);
    const lines = [`\`${type}\`에는 \`:${param}\`이 없어요. 쓸 수 있는 것: ${valid.map((v) => `\`:${v}\``).join(' ') || '없음'}.`];
    const near = closest(param, valid);
    if (near.length) lines.push(`혹시 ${near.map((n) => `\`:${n}\``).join(', ')}?`);
    const others = nodesWith(param);
    if (others.length) lines.push(`\`:${param}\`은 ${others.map((o) => `\`${o}\``).join(', ')}에 있어요.`);
    if (MOVES[param]) lines.push(MOVES[param]);
    return lines;
  }
  m = /Unknown (?:node|name) '([^']+)'/.exec(message);
  if (m) {
    const word = m[1];
    const near = closest(word, [...Object.keys(NODE_SPECS), ...Object.keys(OPS), ...Object.keys(CONSTANTS), 'time', 'define', 'let']);
    const lines = [`\`${word}\`이라는 이름은 없어요.`];
    if (near.length) lines.push(`혹시 ${near.map((n) => `\`${n}\``).join(', ')}?`);
    if (canonicalType(word) === undefined && /^(cube|cuboid|rect)/.test(word)) lines.push('상자는 `box`예요.');
    if (/^(ball|circle|orb)/.test(word)) lines.push('공은 `sphere`예요.');
    if (/^(move|offset|pos)/.test(word)) lines.push('옮기기는 `translate`예요.');
    if (/^(color|colou?r|paint)/.test(word)) lines.push('색은 `material :color`예요.');
    return lines;
  }
  m = /Unknown operator '([^']+)' in \(step/.exec(message);
  if (m) {
    const near = closest(m[1], [...Object.keys(OPS), 'if', 'and', 'or', 'not', '<', '>', '<=', '>=', '=']);
    return [`step 안에 \`${m[1]}\`이라는 연산은 없어요.${near.length ? ` 혹시 ${near.map((n) => `\`${n}\``).join(', ')}?` : ''}`];
  }
  m = /Unknown name '([^']+)' in \(step/.exec(message);
  if (m) return [`step 안에서 \`${m[1]}\`을 몰라요. step에서는 상태 이름, 버튼 L R U D A, 프레임 번호 f, 수와 상수만 쓸 수 있어요.`];
  if (/takes at most 1 child/.test(message)) return ['변환(translate, rotate, scale, material …)은 자식을 하나만 받아요. 여럿이면 `(union …)`으로 묶으세요.'];
  if (/unknown color/.test(message)) return ['색 이름은 아래 문법표의 16색 중 하나예요.'];
  if (/is never used/.test(message)) return ['정의만 하고 안 쓴 이름은 오류예요. 쓰거나 지우세요.'];
  return [];
}
