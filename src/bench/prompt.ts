/**
 * What a model is shown: the same words and pictures whether it is called
 * through an API or works as an agent in a folder.
 */
import { parseGFL } from '../gfl/parser';
import { renderFrame } from '../gfl/cpuRender';
import { withGrid, type Image } from '../gfl/views';
import { encodePng } from '../cli/png';
import { BASE_GUIDE, ROTATE_GUIDE } from '../eval/guides';
import { encodeScene } from '../eval/scenes';
import type { BenchTask } from './suite';

export const PICTURE = 256;
/** Answers a model may give in the feedback setting. */
export const MAX_ANSWERS = 3;
export type Setting = 'single' | 'feedback';
export const SETTINGS: Setting[] = ['single', 'feedback'];

export const SYSTEM = `You edit 3D scenes written in GFL, a small language. You will get a scene, an instruction or a target picture, and a picture of the scene now. Answer with the whole edited program.

${BASE_GUIDE}
${ROTATE_GUIDE}`;

export interface Picture {
  name: string;
  png: Uint8Array;
}

export interface Prompt {
  system: string;
  text: string;
  pictures: Picture[];
}

export function pictureOf(source: string): Image {
  const frame = renderFrame(parseGFL(source), { width: PICTURE });
  return withGrid({ width: PICTURE, height: PICTURE, data: frame.color });
}

export const png = (image: Image) => encodePng({ width: image.width, height: image.height, bitDepth: 8, colorType: 6, data: image.data });

export const startSource = (t: BenchTask) => encodeScene(t.scene, 'decimal');
export const referenceSource = (t: BenchTask) => encodeScene(t.solved, 'decimal');

const ANSWER_RULE = 'Keep the way the program writes numbers (plain decimals) and keep every object\'s color: objects are told apart by color.';

/** The first message of a task. `answerHow` says where the answer goes (a reply, or a file for agents). */
export function taskPrompt(t: BenchTask, answerHow = 'Reply with the whole edited program in one ```gfl code block.'): Prompt {
  const pictures: Picture[] = [{ name: 'start.png', png: png(pictureOf(startSource(t))) }];
  if (t.kind === 'match') pictures.push({ name: 'target.png', png: png(pictureOf(referenceSource(t))) });
  const goal = t.kind === 'match'
    ? `${t.instruction.replace(/target\.png/g, 'Picture 2')} Nothing else tells you where things should go.`
    : t.instruction;
  const text = `# Task

${goal}

# The scene now

\`\`\`gfl
${startSource(t)}
\`\`\`

Picture 1 is the camera picture of this scene with an 8 x 8 grid (columns and rows numbered 0 to 7).${t.kind === 'match' ? ' Picture 2 has the same grid.' : ''}

# Answer

${answerHow} ${ANSWER_RULE}`;
  return { system: SYSTEM, text, pictures };
}

/** The message after a failed answer in the feedback setting: the verdict and a picture of the answer. */
export function feedbackPrompt(result: { parseError?: string; noProgram?: boolean }, left: number, answerHow = 'Reply with the whole program again in one ```gfl code block.'): string {
  const head = result.noProgram
    ? 'FAIL: no program was found in your answer.'
    : result.parseError
      ? `FAIL: the program does not parse: ${result.parseError}`
      : 'FAIL. Picture 1 is the camera picture of your program, with the same grid.';
  return `${head} ${left} answer${left === 1 ? '' : 's'} left. ${answerHow}`;
}
