/** The reference renderer's one light (src/gfl/cpuRender.ts), for working backward from a shade to a color. */
import { normalize } from '../gfl/interpreter';

export const LIGHT = normalize([1, 2, 1]);
