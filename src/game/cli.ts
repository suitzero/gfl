/** `gfl games ...`: recover carts from play. See docs/games.md. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { checkInverse, INVERSE_DEFAULTS, runInverse, type InverseResults } from './inverseRun';
import { CARTS } from './carts';
import { checkVideos, runVideos, VIDEO_DEFAULTS, type VideoResults } from './videoRun';
import { VIDEOS } from './videos';
import { checkPlay, PLAY_DEFAULTS, runPlayCompare, type PlayResults } from './activePlay';

export const GAMES_USAGE = `Usage:
  gfl games infer [--only ${CARTS.map((c) => c.id).join(',')}] [--frames ${INVERSE_DEFAULTS.frames}] [--out public/games/inverse.json]
        watch each cart played on 3 runs of random buttons, recover carts under each budget,
        score them on 2 held-out runs with the reference renderer
  gfl games merge <inverse.json>... --out <inverse.json>
  gfl games check <inverse.json>     every entry parses as a cart and fits its budget
  gfl games video [--only ${VIDEOS.map((v) => v.id).join(',')}] [--out public/games/video.json]
        watch the first ${VIDEO_DEFAULTS.watched} frames of each video, recover carts under each budget,
        score them on those frames and on the ${VIDEO_DEFAULTS.future} frames after
  gfl games video-merge <video.json>... --out <video.json>
  gfl games video-check <video.json>
  gfl games play [--only ...] [--out public/games/play.json]
        spend the same ${PLAY_DEFAULTS.frames} frames three ways (3 short random runs, 1 long random run,
        1 long run where the agent picks its buttons), recover a cart under ${PLAY_DEFAULTS.budget} characters from each,
        score them on 2 held-out random runs of ${PLAY_DEFAULTS.frames} frames
  gfl games play-merge <play.json>... --out <play.json>
  gfl games play-check <play.json>`;

export function gamesCommand(args: string[], log: (line: string) => void): number {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { only: { type: 'string' }, frames: { type: 'string' }, out: { type: 'string' } } });
  if (sub === 'infer') {
    const settings = { ...INVERSE_DEFAULTS, frames: Number(values.frames ?? INVERSE_DEFAULTS.frames) };
    const results = runInverse(values.only?.split(','), settings, log);
    const out = values.out ?? 'public/games/inverse.json';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(results, null, 1)}\n`);
    log(`Wrote ${out}`);
    return 0;
  }
  if (sub === 'play') {
    const results = runPlayCompare(values.only?.split(','), PLAY_DEFAULTS, log);
    const out = values.out ?? 'public/games/play.json';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(results, null, 1)}\n`);
    log(`Wrote ${out}`);
    return 0;
  }
  if (sub === 'play-merge') {
    if (!values.out || !positionals.length) throw new Error(GAMES_USAGE);
    const parts = positionals.map((p) => JSON.parse(readFileSync(p, 'utf8')) as PlayResults);
    const order = CARTS.map((c) => c.id);
    const merged: PlayResults = { ...parts[0], carts: parts.flatMap((p) => p.carts).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) };
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, `${JSON.stringify(merged, null, 1)}\n`);
    log(`Wrote ${values.out}`);
    return 0;
  }
  if (sub === 'play-check') {
    if (!positionals[0]) throw new Error(GAMES_USAGE);
    log(`All ${checkPlay(JSON.parse(readFileSync(positionals[0], 'utf8')))} entries check out.`);
    return 0;
  }
  if (sub === 'merge') {
    if (!values.out || !positionals.length) throw new Error(GAMES_USAGE);
    const parts = positionals.map((p) => JSON.parse(readFileSync(p, 'utf8')) as InverseResults);
    const merged: InverseResults = { ...parts[0], carts: parts.flatMap((p) => p.carts) };
    const order = CARTS.map((c) => c.id);
    merged.carts.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, `${JSON.stringify(merged, null, 1)}\n`);
    log(`Wrote ${values.out}`);
    return 0;
  }
  if (sub === 'check') {
    if (positionals.length !== 1) throw new Error(GAMES_USAGE);
    log(`All ${checkInverse(JSON.parse(readFileSync(positionals[0], 'utf8')))} entries check out.`);
    return 0;
  }
  if (sub === 'video') {
    const results = runVideos(values.only?.split(','), VIDEO_DEFAULTS, log);
    const out = values.out ?? 'public/games/video.json';
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(results, null, 1)}\n`);
    log(`Wrote ${out}`);
    return 0;
  }
  if (sub === 'video-merge') {
    if (!values.out || !positionals.length) throw new Error(GAMES_USAGE);
    const parts = positionals.map((p) => JSON.parse(readFileSync(p, 'utf8')) as VideoResults);
    const merged: VideoResults = { ...parts[0], videos: parts.flatMap((p) => p.videos) };
    const order = VIDEOS.map((v) => v.id);
    merged.videos.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    mkdirSync(dirname(values.out), { recursive: true });
    writeFileSync(values.out, `${JSON.stringify(merged, null, 1)}\n`);
    log(`Wrote ${values.out}`);
    return 0;
  }
  if (sub === 'video-check') {
    if (positionals.length !== 1) throw new Error(GAMES_USAGE);
    log(`All ${checkVideos(JSON.parse(readFileSync(positionals[0], 'utf8')))} entries check out.`);
    return 0;
  }
  log(GAMES_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}
