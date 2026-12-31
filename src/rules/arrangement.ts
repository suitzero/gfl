/** Questions about arrangements: values that name cells (indirection), loops of arrows, grid lines read as numbers. */
import type { CheapGraph } from './cheap';
import type { Feature } from './learn';
import { indexFeatures, lastFallFeatures } from './board';
import { families } from './names';

/**
 * Day 69: a family that holds each of its own cell numbers once is a set of loops: cell k points at the cell its
 * value names. A player follows them: how many loops there are, and the first cell not on the loop through a
 * given cell. A red team's necklace of arrows, where swapping beads joins or splits loops, was played by "swap the
 * loose bead with any bead not on its loop" (5.91, short of 6 only because depth 6 already played 93% as well).
 */
export function cycleFeatures(g: CheapGraph, raw: number[][]): Feature[] {
  const names = g.names, L = raw[0]?.length ?? 0;
  if (!names || names.length !== L) return [];
  const probe = raw.slice(0, 500), out: Feature[] = [];
  for (const [key, cells] of families(names)) {
    const n = cells.length;
    if (n < 3 || n > 32) continue;
    const base = [1, 0].find((b) => probe.every((x) => { const seen = new Uint8Array(n); for (const k of cells) { const v = x[k]; if (!Number.isInteger(v) || v < b || v >= b + n || seen[v - b]) return false; seen[v - b] = 1; } return true; }));
    if (base === undefined) continue;
    const cache = new Map<number[], Int8Array>();
    const loops = (x: number[]) => {
      let id = cache.get(x);
      if (id) return id;
      id = new Int8Array(n).fill(-1);
      let c = 0;
      for (let i = 0; i < n; i++) if (id[i] < 0) { for (let j = i; id[j] < 0; j = x[cells[j]] - base) id[j] = c; c++; }
      cache.set(x, id);
      return id;
    };
    out.push({ text: `(the number of loops in ${key})`, at: (x) => { const id = loops(x); let m = 0; for (const v of id) if (v + 1 > m) m = v + 1; return m; } });
    for (let c = 0; c < n; c++) {
      out.push({ text: `(the first ${key} not on the loop through member ${c + 1})`, at: (x) => { const id = loops(x); for (let i = 0; i < n; i++) if (id[i] !== id[c]) return i + 1; return 0; } });
    }
    // and through the cell that a value beside the family names (a loose bead's place)
    for (let v = 0; v < L; v++) {
      if (cells.includes(v)) continue;
      const b2 = [1, 0].find((b) => probe.every((x) => Number.isInteger(x[v]) && x[v] >= b && x[v] < b + n));
      if (b2 === undefined || new Set(probe.map((x) => x[v])).size < 2) continue;
      out.push({ text: `(the first ${key} not on the loop through the member ${names[v]} names)`, at: (x) => { const id = loops(x), c = x[v] - b2; for (let i = 0; i < n; i++) if (id[i] !== id[c]) return i + 1; return 0; } });
    }
  }
  return out;
}

/**
 * Day 69: a family named by two numbers (c<r><k>) is a grid, and a player reads each row, or each column, as one
 * number: its sum (a bar's length, a stack's height). Where those numbers are all different in every position, they
 * are an arrangement, and the learner asks of them what it asks of one: where each sits, the same index questions,
 * and, taken in the won position's order, where that row of places last goes down. A red team's shelf of eight bars,
 * where a move lifts one bar to the top, scored 6.91 with "lift the longest bar that sits below the next longer one".
 */
export function gridLineFeatures(g: CheapGraph, raw: number[][], goal: number[] | undefined): { f: Feature; point: boolean }[] {
  const names = g.names, L = raw[0]?.length ?? 0;
  if (!names || names.length !== L) return [];
  const grids = new Map<string, { r: number; c: number; k: number }[]>();
  names.forEach((n, k) => {
    const m = /^([A-Za-z_]+)(\d)(\d)$/.exec(n);
    if (m) grids.set(m[1], [...(grids.get(m[1]) ?? []), { r: +m[2], c: +m[3], k }]);
  });
  const out: { f: Feature; point: boolean }[] = [];
  const probe = raw.slice(0, 500);
  for (const [key, cells] of grids) {
    const rows = [...new Set(cells.map((x) => x.r))].sort((a, b) => a - b), cols = [...new Set(cells.map((x) => x.c))].sort((a, b) => a - b);
    if (rows.length < 3 || cols.length < 3 || cells.length !== rows.length * cols.length) continue;
    for (const [what, lines, of] of [['row', rows, (x: { r: number; c: number }) => x.r], ['column', cols, (x: { r: number; c: number }) => x.c]] as const) {
      const members = lines.map((v) => cells.filter((x) => of(x) === v).map((x) => x.k));
      const n = lines.length;
      const sums = (x: number[]) => members.map((ks) => ks.reduce((a, k) => a + x[k], 0));
      const cache = new Map<number[], number[]>();
      const line = (x: number[]) => { let y = cache.get(x); if (!y) { y = sums(x); cache.set(x, y); } return y; };
      const base = [1, 0].find((b) => probe.every((x) => { const y = sums(x), seen = new Uint8Array(n); for (const v of y) { if (!Number.isInteger(v) || v < b || v >= b + n || seen[v - b]) return false; seen[v - b] = 1; } return true; }));
      if (base === undefined) continue;
      const tag = `${key} ${what} sums`;
      const inv = (y: number[]) => { const z = new Array(n); y.forEach((v, i) => { z[v - base] = i + 1; }); return z; };
      for (const f of indexFeatures(n, goal ? sums(goal) : undefined)) out.push({ f: { text: `(on ${tag}: ${f.text})`, at: (x) => f.at(line(x)) }, point: true });
      const seqs: [string, (x: number[]) => number[]][] = [[`places of ${tag}`, (x) => inv(line(x))]];
      if (goal) { const gy = sums(goal); seqs.push([`places of ${tag} in won order`, (x) => { const z = inv(line(x)); return gy.map((v) => z[v - base]); }]); }
      for (const [w, seq] of seqs) for (const f of lastFallFeatures(w, seq)) out.push({ f, point: true });
    }
  }
  return out;
}

/** For cells whose values are cell numbers (1..L or 0..L-1): p<p_k>, and with a won position, home(p_k) and p<home(p_k)>. */
export function indirectFeatures(raw: number[][], goal?: number[]): Feature[] {
  const L = raw[0]?.length ?? 0;
  if (L < 2 || L > 64) return [];
  const probe = raw.slice(0, 500);
  // Only where the position is an arrangement of the cell numbers themselves (every value once): there a
  // value names a cell. On other games (a mod-5 ring of valves) these questions crowded out the lets the
  // learner builds and one split's gain fell from 0.51 to 0.01.
  const arrangement = (base: number) => probe.every((x) => { const seen = new Uint8Array(L); for (const v of x) { if (!Number.isInteger(v) || v < base || v >= base + L || seen[v - base]) return false; seen[v - base] = 1; } return true; });
  if (!arrangement(1) && !arrangement(0)) return [];
  const out: Feature[] = [];
  for (const base of [1, 0]) {
    const isIndex = (v: number) => Number.isInteger(v) && v >= base && v < base + L;
    const cell = (x: number[], v: number) => (isIndex(v) ? x[v - base] : -1);
    const home = goal ? (v: number) => { const k = goal.indexOf(v); return k < 0 ? -1 : k + base; } : null;
    const name = (t: string) => (base === 1 ? `p<${t}>` : `p<${t}+1>`);
    for (let k = 0; k < L; k++) {
      if (!probe.every((x) => isIndex(x[k]))) continue;
      out.push({ text: name(`p${k + 1}`), at: (x) => cell(x, x[k]) });
      if (home && goal!.every(isIndex)) {
        out.push({ text: `(home of p${k + 1} in the won position)`, at: (x) => home(x[k]) });
        out.push({ text: name(`(home of p${k + 1})`), at: (x) => cell(x, home(x[k])) });
      }
    }
    if (out.length) break;
  }
  return out;
}
