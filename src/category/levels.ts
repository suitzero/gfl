/** The five diagram levels: what the player has, what they must draw, and what it was called. */
import { grow, move, paintBox, identity, type DiagramSpec } from './diagram';

export const BALL = '(sphere :radius 0.4)';
export const CUBE = '(box :size [0.32 0.32 0.32])';

const right = (d: number) => move('right', `오른쪽 ${d}`, d, 0, 0);
const left = (d: number) => move('left', `왼쪽 ${d}`, -d, 0, 0);
const up = (d: number) => move('up', `위로 ${d}`, 0, d, 0);
const down = (d: number) => move('down', `아래로 ${d}`, 0, -d, 0);
const red = paintBox('red', '빨갛게', 'red');
const blue = paintBox('blue', '파랗게', 'blue');

export interface DiagramLevel {
  kind: 'diagram';
  spec: DiagramSpec;
  /** What to do, in a line or two. */
  task: string;
  /** One state that solves it, used by the tests. */
  solution: { boxes?: string[][][]; crossings?: number; body?: string[]; passes?: number };
  /** Near misses that must not count, used by the tests. */
  wrong: { boxes?: string[][][]; crossings?: number; body?: string[]; passes?: number }[];
}

export const L1: DiagramLevel = {
  kind: 'diagram',
  task: '흰 공을 목표 그림처럼 만들어. 아래 상자를 골라 선 위에 놓으면, 공이 왼쪽에서 오른쪽으로 상자를 차례로 지나가.',
  spec: {
    inputs: [{ label: '공', shape: BALL }],
    palette: [right(0.8), left(0.8), up(0.6), red],
    target: `(material :color "red" (translate :offset [0.8 0.6 0] ${BALL}))`,
  },
  solution: { boxes: [[['right', 'up', 'red'], []]] },
  wrong: [{ boxes: [[['right', 'red'], []]] }, { boxes: [[['left', 'up', 'red'], []]] }],
};

export const L2: DiagramLevel = {
  kind: 'diagram',
  task: '이번엔 공을 크고 멀리. 같은 상자라도 놓는 순서를 잘 봐.',
  spec: {
    inputs: [{ label: '공', shape: BALL }],
    palette: [right(0.6), grow('grow', '두 배로', 2), down(0.3), identity],
    target: `(translate :offset [1.2 0 0] (sphere :radius 0.8))`,
  },
  solution: { boxes: [[['right', 'grow'], []]] },
  wrong: [{ boxes: [[['grow', 'right'], []]] }, { boxes: [[['right', 'right'], []]] }],
};

export const L3: DiagramLevel = {
  kind: 'diagram',
  task: '선이 두 개야. 위 선엔 공, 아래 선엔 상자가 들어오고, 끝에서 둘을 합쳐. 각 선 위의 상자는 그 선의 모양만 바꿔.',
  spec: {
    inputs: [{ label: '공', shape: BALL }, { label: '상자', shape: CUBE }],
    palette: [left(1), right(1), red, blue],
    merge: { op: 'union', label: '합치기' },
    target: `(union (material :color "red" (translate :offset [-1 0 0] ${BALL})) (material :color "blue" (translate :offset [1 0 0] ${CUBE})))`,
  },
  solution: { boxes: [[['left', 'red'], []], [['blue', 'right'], []]] },
  wrong: [{ boxes: [[['right', 'red'], []], [['blue', 'left'], []]] }, { boxes: [[['left', 'blue'], []], [['red', 'right'], []]] }],
};

const BIG_BALL = '(sphere :radius 0.6)';
const BIG_CUBE = '(box :size [0.55 0.55 0.55])';
export const L4: DiagramLevel = {
  kind: 'diagram',
  task: '끝 상자는 "위 선에서 아래 선 빼기"야. 공이 위로, 상자가 아래로 들어오는데, 목표는 파란 상자를 공 모양으로 파낸 그림이야. 선을 꼬아도 돼.',
  spec: {
    inputs: [{ label: '공', shape: BIG_BALL }, { label: '상자', shape: BIG_CUBE }],
    palette: [up(0.5), blue, red],
    merge: { op: 'subtract', label: '위 − 아래' },
    cross: true,
    camera: '(camera :position [2.4 3.2 6] :fov 26)',
    target: `(subtract (material :color "blue" ${BIG_CUBE}) (translate :offset [0 0.5 0] ${BIG_BALL}))`,
  },
  solution: { boxes: [[['up'], []], [['blue'], []]], crossings: 1 },
  wrong: [
    { boxes: [[['up'], []], [['blue'], []]], crossings: 0 },
    { boxes: [[['up'], []], [['blue'], []]], crossings: 2 },
    { boxes: [[[], []], [['blue'], []]], crossings: 1 },
  ],
};

const START = '(translate :offset [-1.2 -0.7 0] (sphere :radius 0.3))';
export const L5: DiagramLevel = {
  kind: 'diagram',
  task: '고리 안의 상자는 매번 마지막 공을 받아 새 공을 내고, 그 공이 다시 고리를 돌아. 몇 바퀴 돌릴지와 고리 안에 무엇을 둘지 정해서 목표 계단을 만들어.',
  spec: {
    inputs: [{ label: '공', shape: START, thumb: '(sphere :radius 0.3)' }],
    palette: [right(0.6), up(0.45), down(0.45)],
    loop: { maxPasses: 5 },
    target: `(union ${[0, 1, 2, 3].map((k) => `(translate :offset [${(-1.2 + 0.6 * k).toFixed(2)} ${(-0.7 + 0.45 * k).toFixed(2)} 0] (sphere :radius 0.3))`).join(' ')})`,
  },
  solution: { body: ['right', 'up'], passes: 3 },
  wrong: [{ body: ['right', 'up'], passes: 2 }, { body: ['right', 'down'], passes: 3 }, { body: ['right'], passes: 3 }],
};

export const DIAGRAM_LEVELS = [L1, L2, L3, L4, L5];
