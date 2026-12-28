/**
 * Autocomplete for the daily editor: which words can go at the cursor.
 *
 * After `(` it offers node names, operators, the program forms and the
 * functions the program defines; after `:` the parameters of the node the
 * cursor is inside; elsewhere names in scope (definitions, constants, time,
 * and in a cart the state names, buttons and the frame number).
 */
import { NODE_SPECS, LOD_PARAMS, canonicalType, isGeometry } from '../gfl/schema';
import { OPS, CONSTANTS } from '../gfl/expr';
import { signature, paramText } from './reference';

export interface Completion {
  label: string;
  /** Text that replaces the word being typed. */
  insert: string;
  doc: string;
}

export interface CompletionResult {
  /** Start of the word being typed, in the source. */
  from: number;
  items: Completion[];
  /** Help for the node the cursor is inside, such as its parameters. */
  context: string;
}

const WORD = /[A-Za-z0-9_\-:<>=+*/.]/;

/** Heads of the unclosed lists around `pos`, innermost first. */
export function enclosingHeads(source: string, pos: number): string[] {
  const heads: string[] = [];
  let depth = 0;
  for (let i = pos - 1; i >= 0; i--) {
    const c = source[i];
    if (c === ')') depth++;
    else if (c === '(') {
      if (depth === 0) {
        const m = /^\(\s*([^\s()[\]]+)/.exec(source.slice(i, pos + 40));
        heads.push(m ? m[1] : '');
      } else depth--;
    }
  }
  return heads;
}

function definedNames(source: string): { values: string[]; functions: string[] } {
  const values: string[] = [];
  const functions: string[] = [];
  for (const m of source.matchAll(/\(define\s+(\(?)\s*([^\s()[\]]+)/g)) (m[1] ? functions : values).push(m[2]);
  for (const m of source.matchAll(/\(let\s*\(\s*((?:\(\s*[^\s()]+[^()]*\)\s*)+)\)/g)) for (const n of m[1].matchAll(/\(\s*([^\s()]+)/g)) values.push(n[1]);
  return { values, functions };
}

function stateNames(source: string): string[] {
  const m = /\(state\s+([^()]*)\)/.exec(source);
  if (!m) return [];
  return m[1].trim().split(/\s+/).filter((_, i) => i % 2 === 0);
}

const FORMS: Completion[] = [
  { label: 'define', insert: 'define', doc: '(define 이름 값) 또는 (define (함수 인자 …) 몸통)' },
  { label: 'let', insert: 'let', doc: '(let ((이름 값) …) 몸통)' },
];
const CART_OPS: Completion[] = [
  ['if', '(if c a b): c가 0이 아니면 a'], ['and', '모두 참이면 1'], ['or', '하나라도 참이면 1'], ['not', '0이면 1'],
  ['<', '작으면 1'], ['>', '크면 1'], ['<=', '작거나 같으면 1'], ['>=', '크거나 같으면 1'], ['=', '같으면 1'],
].map(([label, doc]) => ({ label, insert: label, doc }));

export function complete(source: string, cursor: number, game: boolean): CompletionResult {
  let from = cursor;
  while (from > 0 && WORD.test(source[from - 1])) from--;
  const word = source.slice(from, cursor);
  const heads = enclosingHeads(source, from);
  const head = heads[0] ?? null;
  const type = head ? canonicalType(head) : undefined;
  const context = type ? `${signature(type)}  ${NODE_SPECS[type].doc}` : head === 'step' ? '(step 이름 다음값 …)' : head === 'state' ? '(state 이름 값 …)' : '';
  const inStep = game && heads.includes('step');
  let items: Completion[] = [];

  if (word.startsWith(':')) {
    if (type) {
      const spec = NODE_SPECS[type];
      const params = { ...spec.params, ...(isGeometry(spec) ? LOD_PARAMS : {}) };
      items = Object.entries(params).filter(([, p]) => !p.inert).map(([n, p]) => ({ label: `:${n}`, insert: `:${n}`, doc: `${paramText(n, p)} · ${p.doc}` }));
    }
  } else if (source[from - 1] === '(') {
    const { functions } = definedNames(source);
    items = [
      ...Object.entries(NODE_SPECS).filter(([, s]) => !s.inert).map(([n, s]) => ({ label: n, insert: n, doc: `${signature(n)} · ${s.doc}` })),
      ...functions.map((f) => ({ label: f, insert: f, doc: '이 프로그램의 함수' })),
      ...Object.entries(OPS).map(([op, o]) => ({ label: op, insert: op, doc: o.doc })),
      ...FORMS,
      ...(game ? [...CART_OPS, { label: 'state', insert: 'state', doc: '(state 이름 값 …)' }, { label: 'step', insert: 'step', doc: '(step 이름 다음값 …)' }] : []),
    ];
  } else if (word.length) {
    const { values } = definedNames(source);
    items = [
      ...values.map((v) => ({ label: v, insert: v, doc: '이 프로그램의 이름' })),
      ...Object.keys(CONSTANTS).map((c) => ({ label: c, insert: c, doc: '상수' })),
      { label: 'time', insert: 'time', doc: '초 단위 시간' },
      ...(game ? stateNames(source).map((s) => ({ label: s, insert: s, doc: '상태' })) : []),
      ...(game ? [{ label: 'f', insert: 'f', doc: '프레임 번호' }] : []),
      ...(inStep ? ['L', 'R', 'U', 'D', 'A'].map((b) => ({ label: b, insert: b, doc: '버튼: 누르면 1' })) : []),
    ];
  }
  const seen = new Set<string>();
  items = items.filter((c) => c.label.startsWith(word) && c.label !== word && !seen.has(c.label) && seen.add(c.label));
  return { from, items: items.slice(0, 12), context };
}
