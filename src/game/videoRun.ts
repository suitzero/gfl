/**
 * Video → shortest cart: the agent watches the first part of a video and
 * writes carts under character budgets. Each cart is scored on the part it
 * watched and, harder, on the part that came after, which it never saw: a
 * program that found the motion keeps going, a picture does not.
 */
import { parseCart, type Input } from './cart';
import { cartFrames, frameError } from './play';
import { bestUnder, infer, type Play } from './infer';
import { VIDEOS, type Video } from './videos';
import { gflChars } from '../inverse/charCount';

export const VIDEO_BUDGETS: readonly number[] = [100, 150, 200, 300, 400, 500, 600, 800];

export interface VideoEntry {
  budget: number;
  chars: number;
  source: string;
  /** Mean frame error on the frames it watched, and on the frames after (reference renderer). */
  seenError: number;
  futureError: number;
  rules: string[];
  carried: boolean;
}

export interface VideoResult {
  id: string;
  name: string;
  kind: Video['kind'];
  sourceChars?: number;
  objects: number;
  entries: VideoEntry[];
  /** Error on the later frames of just holding up the last frame watched. */
  freezeError: number;
}

export interface VideoSettings { watched: number; future: number; size: number; budgets: number[] }
export const VIDEO_DEFAULTS: VideoSettings = { watched: 240, future: 240, size: 48, budgets: [...VIDEO_BUDGETS] };

const none = (n: number): Input[] => Array.from({ length: n }, () => ({}));

export function inverseVideo(video: Video, s: VideoSettings = VIDEO_DEFAULTS): VideoResult {
  const total = s.watched + s.future;
  const frames = video.frames(s.size, total);
  const play: Play = { inputs: [none(s.watched - 1)], frames: [frames.slice(0, s.watched)], size: s.size };
  const result = infer(play);
  const entries: VideoEntry[] = [];
  let last: VideoEntry | null = null;
  for (const budget of s.budgets) {
    const best = bestUnder(result.path, budget);
    if (!best) continue;
    if (last && last.source === best.source) { entries.push({ ...last, budget, carried: true }); continue; }
    const mine = cartFrames(parseCart(best.source), none(total - 1), s.size, 'reference');
    let seen = 0, future = 0;
    for (let k = 0; k < total; k++) {
      const e = frameError(mine[k], frames[k]);
      if (k < s.watched) seen += e; else future += e;
    }
    last = {
      budget, chars: best.chars, source: best.source, seenError: seen / s.watched, futureError: future / s.future,
      rules: best.model.objects.flatMap((o) => [o.x.kind, o.y.kind, ...(o.grow ? ['count'] : [])]), carried: false,
    };
    entries.push(last);
  }
  let freeze = 0;
  for (let k = s.watched; k < total; k++) freeze += frameError(frames[s.watched - 1], frames[k]);
  return { id: video.id, name: video.name, kind: video.kind, sourceChars: video.sourceChars, objects: result.seen.tracks.length, entries, freezeError: freeze / s.future };
}

export interface VideoResults { version: 1; settings: VideoSettings; videos: VideoResult[] }

export function runVideos(ids?: string[], s: VideoSettings = VIDEO_DEFAULTS, log: (line: string) => void = () => {}): VideoResults {
  const videos = (ids ? VIDEOS.filter((v) => ids.includes(v.id)) : VIDEOS).map((v) => {
    const t = Date.now();
    const r = inverseVideo(v, s);
    log(`${v.id}: ${r.objects} objects, freeze ${(r.freezeError * 100).toFixed(1)}%, ${((Date.now() - t) / 1000).toFixed(0)} s`);
    for (const e of r.entries) log(`  ≤${e.budget}: ${e.chars} chars, seen ${(e.seenError * 100).toFixed(1)}%, after ${(e.futureError * 100).toFixed(1)}% [${e.rules.join(' ')}]${e.carried ? ' (carried)' : ''}`);
    return r;
  });
  return { version: 1, settings: s, videos };
}

export function checkVideos(results: VideoResults): number {
  let n = 0;
  for (const v of results.videos) for (const e of v.entries) {
    parseCart(e.source);
    const chars = gflChars(e.source);
    if (chars !== e.chars || chars > e.budget) throw new Error(`${v.id} @${e.budget}: ${chars} characters`);
    n++;
  }
  return n;
}
