/**
 * Runs `gfl ml ...` straight from source with Bun (no build), for agent trials:
 *   bun src/tensor/main.ts check .
 * The bundled CLI runs the same command as `gfl ml ...`.
 */
import { fileURLToPath } from 'node:url';
import { mlCommand } from './cli';

const workerFile = fileURLToPath(new URL('./worker.ts', import.meta.url));
try {
  process.exitCode = await mlCommand(process.argv.slice(2), (line) => console.log(line), workerFile);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 2;
}
