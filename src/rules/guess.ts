/**
 * `gfl rules guess`: suggest a formula from the numbers a sweep produces.
 *
 * All four GFL agents on 2026-12-30 asked for it (docs/rules.md, day 8): they swept a game, read
 * the counts, and worked the closed form out by hand. This does the search a person does with a
 * table of numbers, and says how far to trust the result:
 *
 *  - closed forms: the shortest expressions over the params, 1 to 4, + - * // ** fact gcd,
 *    found by bottom-up enumeration with expressions that agree on every point kept only once;
 *  - cases: the same, split by a param's remainder mod 2, 3, 4 or 6 (or two params at once), as
 *    when a count differs for odd and even sizes; classes that can share one formula are merged;
 *  - recurrences: for one param, the shortest linear recurrence with constant coefficients and an
 *    optional constant term, solved in exact fractions, for counts with no closed form in whole
 *    numbers (the one-way Tower of Hanoi grows like (1+sqrt 3)^n).
 *
 * Every guess is fitted on the smaller sizes and then checked on the largest ones it did not see,
 * and the report says so: a guess is a hypothesis, the held-out check is the evidence.
 */
import { parseFormula } from './formula';

type V = bigint;
export type Point = { params: Record<string, number>; value: V };

interface Ex { text: string; size: number; prec: number; vals: (V | null)[] }

const LIMIT = 1n << 512n;
const fact = (n: V) => { let r = 1n; for (let k = 2n; k <= n; k++) r *= k; return r; };
const gcd = (a: V, b: V): V => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
const wrap = (e: Ex, p: number) => (e.prec < p ? `(${e.text})` : e.text);

/** Bottom-up enumeration up to maxSize nodes, one expression per distinct vector of values. */
export function enumerate(names: string[], points: Record<string, number>[], maxSize: number, cap = 400_000): Ex[][] {
  const bySize: Ex[][] = [[]];
  const seen = new Set<string>();
  const key = (v: (V | null)[]) => v.map((x) => (x === null ? '_' : x.toString(36))).join(',');
  let count = 0;
  const add = (size: number, text: string, prec: number, vals: (V | null)[]) => {
    if (count >= cap || vals.every((x) => x === null)) return;
    if (vals.some((x) => x !== null && (x > LIMIT || x < -LIMIT))) return;
    const k = key(vals);
    if (seen.has(k)) return;
    seen.add(k);
    (bySize[size] ??= []).push({ text, size, prec, vals });
    count++;
  };
  bySize[1] = [];
  for (const n of names) add(1, n, 9, points.map((p) => BigInt(p[n])));
  for (const c of [1n, 2n, 3n, 4n]) add(1, String(c), 9, points.map(() => c));
  const bin = (a: Ex, b: Ex, f: (x: V, y: V) => V | null) => a.vals.map((x, i) => {
    const y = b.vals[i];
    return x === null || y === null ? null : f(x, y);
  });
  for (let s = 2; s <= maxSize && count < cap; s++) {
    bySize[s] ??= [];
    for (const a of bySize[s - 1] ?? []) {
      add(s, `factorial(${a.text})`, 9, a.vals.map((x) => (x === null || x < 0n || x > 60n ? null : fact(x))));
    }
    for (let sa = 1; sa <= s - 2; sa++) {
      const sb = s - 1 - sa;
      for (const a of bySize[sa] ?? []) for (const b of bySize[sb] ?? []) {
        if (count >= cap) break;
        if (sa <= sb) {
          add(s, `${wrap(a, 4)} + ${wrap(b, 4)}`, 4, bin(a, b, (x, y) => x + y));
          add(s, `${wrap(a, 5)} * ${wrap(b, 5)}`, 5, bin(a, b, (x, y) => x * y));
          add(s, `gcd(${a.text}, ${b.text})`, 9, bin(a, b, gcd));
        }
        add(s, `${wrap(a, 4)} - ${wrap(b, 5)}`, 4, bin(a, b, (x, y) => x - y));
        add(s, `${wrap(a, 5)} // ${wrap(b, 6)}`, 5, bin(a, b, (x, y) => (y === 0n || x % y !== 0n ? null : x / y)));
        add(s, `${wrap(a, 7)} ** ${wrap(b, 6)}`, 6, bin(a, b, (x, y) => (y < 0n || y > 600n || (x > 1n && y * BigInt(x.toString(2).length) > 520n) ? null : x ** y)));
      }
    }
  }
  return bySize;
}

/** The shortest expression whose values at the given point indices are the targets. */
function shortestFor(bySize: Ex[][], idx: number[], target: V[]): Ex | null {
  for (const group of bySize) for (const e of group ?? []) {
    if (idx.every((i, j) => e.vals[i] === target[j])) return e;
  }
  return null;
}

interface Split { vars: [string, number][] }
interface Case { cond: string; expr: string; size: number; idx: number[] }
export interface ClosedForm { formula: string; size: number; cases: Case[]; split: string }

function splits(names: string[]): Split[] {
  const mods = [2, 3, 4, 6];
  const out: Split[] = [{ vars: [] }];
  for (const v of names) for (const k of mods) out.push({ vars: [[v, k]] });
  for (const v of names) for (const w of names) if (v < w) for (const k of [2, 3, 4]) for (const l of [2, 3, 4]) out.push({ vars: [[v, k], [w, l]] });
  return out;
}

function condText(vars: [string, number][], rs: number[][]): string {
  // rs: the residue tuples in one class; say it as plainly as possible.
  if (vars.length === 1) {
    const [v, k] = vars[0];
    const set = rs.map((r) => r[0]).sort((a, b) => a - b);
    for (const d of [2, 3]) if (k % d === 0 && d < k) {
      const coarse = new Set(set.map((r) => r % d));
      if (coarse.size === 1 && set.length === k / d) return `${v} % ${d} == ${[...coarse][0]}`;
    }
    return set.map((r) => `${v} % ${k} == ${r}`).join(' or ');
  }
  // A product of per-param sets reads as "m % 2 == 0 and n % 2 == 1"; a param with every residue drops out.
  const per = vars.map((_, i) => [...new Set(rs.map((r) => r[i]))]);
  const product = per.reduce((s, x) => s * x.length, 1);
  if (product === new Set(rs.map((r) => r.join(','))).size) {
    const parts = vars.map((vk, i) => (per[i].length === vk[1] ? '' : condText([vk], per[i].map((x) => [x])))).filter(Boolean);
    return parts.map((p) => (p.includes(' or ') && parts.length > 1 ? `(${p})` : p)).join(' and ') || 'True';
  }
  return rs.map((r) => vars.map(([v, k], i) => `${v} % ${k} == ${r[i]}`).join(' and ')).join(' or ');
}

/** The best closed form, cases included, that fits every point. Shorter wins; each case costs 3. */
export function closedForm(points: Point[], maxSize = 9): ClosedForm | null {
  if (!points.length) return null;
  const bySize = enumerate(Object.keys(points[0].params), points.map((p) => p.params), maxSize);
  return closedFormOn(bySize, points, points.map((_, i) => i));
}

/** The same, on expressions already enumerated over all points, using only the points in `use`. */
function closedFormOn(bySize: Ex[][], all: Point[], use: number[]): ClosedForm | null {
  const points = use.map((i) => all[i]);
  const names = Object.keys(points[0].params);
  const at = (i: number) => use[i];
  let best: ClosedForm | null = null;
  for (const sp of splits(names)) {
    const classes = new Map<string, number[]>();
    points.forEach((p, i) => {
      const k = sp.vars.map(([v, m]) => ((p.params[v] % m) + m) % m).join(',');
      (classes.get(k) ?? classes.set(k, []).get(k)!).push(i);
    });
    if (sp.vars.length && classes.size < 2) continue;
    if ([...classes.values()].some((c) => c.length < 2)) continue;
    let cases: Case[] = [];
    let ok = true;
    for (const [k, idx] of classes) {
      const e = shortestFor(bySize, idx.map(at), idx.map((i) => points[i].value));
      if (!e) { ok = false; break; }
      cases.push({ cond: k, expr: e.text, size: e.size, idx });
    }
    if (!ok) continue;
    // Merge classes that one expression of no greater size fits.
    let merged = true;
    while (merged && cases.length > 1) {
      merged = false;
      for (let a = 0; a < cases.length && !merged; a++) for (let b = a + 1; b < cases.length && !merged; b++) {
        const idx = [...cases[a].idx, ...cases[b].idx];
        const e = shortestFor(bySize, idx.map(at), idx.map((i) => points[i].value));
        if (e && e.size <= Math.max(cases[a].size, cases[b].size)) {
          const cond = `${cases[a].cond}|${cases[b].cond}`;
          cases = cases.filter((_, i) => i !== a && i !== b);
          cases.push({ cond, expr: e.text, size: e.size, idx });
          merged = true;
        }
      }
    }
    const size = cases.reduce((s, c) => s + c.size, 0) + 3 * (cases.length - 1);
    if (best && size >= best.size) continue;
    best = { formula: '', size, cases, split: sp.vars.map(([v, k]) => `${v} mod ${k}`).join(', ') || 'none' };
    // Conditions from the residues of the points in each case.
    const res = (i: number) => sp.vars.map(([v, m]) => ((points[i].params[v] % m) + m) % m);
    const parts = cases.map((c) => {
      const rs = [...new Map(c.idx.map((i) => [res(i).join(','), res(i)])).values()];
      return { cond: condText(sp.vars, rs), expr: c.expr, size: c.size, idx: c.idx };
    });
    best.cases = parts;
    best.formula = parts.length === 1 ? parts[0].expr
      : parts.slice(0, -1).map((c) => `${c.expr} if ${c.cond} else `).join('') + parts[parts.length - 1].expr;
  }
  return best;
}

// ---- recurrences, in exact fractions ----
type Q = [V, V];
const norm = ([a, b]: Q): Q => { if (b < 0n) { a = -a; b = -b; } const g = gcd(a, b) || 1n; return [a / g, b / g]; };
const qsub = (x: Q, y: Q): Q => norm([x[0] * y[1] - y[0] * x[1], x[1] * y[1]]);
const qmul = (x: Q, y: Q): Q => norm([x[0] * y[0], x[1] * y[1]]);
const qdiv = (x: Q, y: Q): Q => norm([x[0] * y[1], x[1] * y[0]]);

function solve(A: Q[][], b: Q[]): Q[] | null {
  const n = A[0].length, M = A.map((r, i) => [...r, b[i]]);
  let row = 0;
  const piv: number[] = [];
  for (let c = 0; c < n && row < M.length; c++) {
    const p = M.findIndex((r, i) => i >= row && r[c][0] !== 0n);
    if (p < 0) continue;
    [M[row], M[p]] = [M[p], M[row]];
    for (let i = 0; i < M.length; i++) if (i !== row && M[i][c][0] !== 0n) {
      const f = qdiv(M[i][c], M[row][c]);
      M[i] = M[i].map((x, j) => qsub(x, qmul(f, M[row][j])));
    }
    piv.push(c); row++;
  }
  if (piv.length < n) return null;
  return piv.map((c, i) => qdiv(M[i][n], M[i][c]));
}

export interface Recurrence { text: string; order: number; constant: boolean; coeffs: Q[]; c: Q; next: (seq: V[]) => V | null }

/** The lowest-order a(n) = c1 a(n-1) + ... + cr a(n-r) [+ c] fitting a sequence at consecutive n, with 2 checks to spare. */
export function recurrence(seq: V[], name = 'n'): Recurrence | null {
  for (let r = 1; r <= 4; r++) for (const constant of [false, true]) {
    const unknowns = r + (constant ? 1 : 0);
    if (seq.length < r + unknowns + 2) continue;
    const rows: Q[][] = [], rhs: Q[] = [];
    for (let t = r; t < seq.length; t++) {
      rows.push([...Array.from({ length: r }, (_, j) => [seq[t - 1 - j], 1n] as Q), ...(constant ? [[1n, 1n] as Q] : [])]);
      rhs.push([seq[t], 1n]);
    }
    const sol = solve(rows.slice(0, unknowns), rhs.slice(0, unknowns));
    if (!sol) continue;
    const fits = rows.every((row, i) => {
      let s: Q = [0n, 1n];
      row.forEach((x, j) => { s = norm([s[0] * sol[j][1] * x[1] + sol[j][0] * x[0] * s[1], s[1] * sol[j][1] * x[1]]); });
      return s[0] === rhs[i][0] && s[1] === rhs[i][1];
    });
    if (!fits) continue;
    const coeffs = sol.slice(0, r), c: Q = constant ? sol[r] : [0n, 1n];
    if (coeffs.every((x) => x[0] === 0n)) continue;
    const q = (x: Q) => (x[1] === 1n ? `${x[0]}` : `${x[0]}/${x[1]}`);
    const terms = coeffs.map((x, j) => (x[0] === 0n ? '' : `${q(x)}*a(${name}-${j + 1})`)).filter(Boolean);
    if (c[0] !== 0n) terms.push(q(c));
    const next = (s: V[]): V | null => {
      let num: Q = c;
      for (let j = 0; j < r; j++) num = norm([num[0] * coeffs[j][1] + coeffs[j][0] * s[s.length - 1 - j] * num[1], num[1] * coeffs[j][1]]);
      return num[1] === 1n ? num[0] : null;
    };
    return { text: `a(${name}) = ${terms.join(' + ').replace(/\+ -/g, '- ')}`, order: r, constant, coeffs, c, next };
  }
  return null;
}

/** Polynomial c0*B^d + ... as Python text, highest power first. */
function polyText(cs: V[], b = 'B'): string {
  const d = cs.length - 1;
  const terms: string[] = [];
  cs.forEach((c, i) => {
    if (c === 0n) return;
    const p = d - i, mag = c < 0n ? -c : c;
    const body = p === 0 ? `${mag}` : `${mag === 1n ? '' : `${mag}*`}${b}${p > 1 ? `**${p}` : ''}`;
    terms.push(terms.length ? `${c < 0n ? '-' : '+'} ${body}` : `${c < 0n ? '-' : ''}${body}`);
  });
  return terms.join(' ') || '0';
}

/**
 * A recurrence with whole-number coefficients as one exact formula: read a(n) off the generating
 * function P(x)/Q(x) as a digit in a base B large enough that digits do not overlap. All five agents
 * of day 9 built this by hand for the one-way Hanoi (the answers allow no loops and no sqrt). The
 * printed text is evaluated and checked against the recurrence up to 80 terms before it is shown.
 */
export function recurrenceFormula(rec: Recurrence, seq: V[], n0: number, name = 'n'): string | null {
  if (rec.coeffs.some((q) => q[1] !== 1n) || rec.c[1] !== 1n) return null;
  const cs = rec.coeffs.map((q) => q[0]), r = cs.length;
  // a(n) + c/(S-1) has no constant term; scale by q = S-1 so it stays whole: b = q*a + c (day 11: c/(S-1) = 5/4).
  let q = 1n, d = 0n;
  if (rec.c[0] !== 0n) {
    const S = cs.reduce((a, b) => a + b, 0n);
    if (S === 1n) return null;
    q = S - 1n; d = rec.c[0];
    if (q < 0n) { q = -q; d = -d; }
  }
  const long = [...seq];
  while (long.length < 80) { const x = rec.next(long); if (x === null) return null; long.push(x); }
  const b = long.map((x) => q * x + d);
  if (b.some((x) => x < 0n)) return null;
  // P(x) = Q(x) * sum b_k x^k, cut below degree r.
  const p = Array.from({ length: r }, (_, i) => b[i] - cs.slice(0, i).reduce((s, c, j) => s + c * b[i - 1 - j], 0n));
  const ratio = Number(long[79]) / Number(long[78]);
  if (!Number.isFinite(ratio)) return null;
  const t = n0 === 0 ? name : `${name} - ${n0}`;
  for (let base = 2n; base <= 1n << 8n; base *= 2n) {
    if (Number(base) < 2 * ratio) continue;
    for (let sft = 1; sft <= 4; sft++) {
      const B = `${base}**(${n0 === 0 ? name : `${name} - ${n0}`} + ${sft})`.replace('- 0 +', '+').replace(/\(n - (\d+) \+ (\d+)\)/, (_, a, c) => { const k = Number(c) - Number(a); return k === 0 ? '(n)' : k > 0 ? `(n + ${k})` : `(n - ${-k})`; });
      const pt = polyText(p), qt = polyText([1n, ...cs.map((c) => -c)]);
      const digit = `(B := ${B})**(${t} + 1) * (${pt}) // (${qt}) % B`;
      const text = (d === 0n && q === 1n ? digit : q === 1n ? `${digit}${d > 0n ? ` - ${d}` : ` + ${-d}`}` : `(${digit}${d > 0n ? ` - ${d}` : ` + ${-d}`}) // ${q}`).replace(/\(n - (\d+) \+ 1\)/, (_, a) => (Number(a) === 1 ? '(n)' : `(n - ${Number(a) - 1})`));
      try {
        const f = parseFormula(text);
        if (long.every((x, k) => f({ [name]: n0 + k }) === x)) return text;
      } catch { /* try a larger base */ }
    }
  }
  return null;
}

// ---- the report ----
export interface Guess {
  closed: ClosedForm | null;
  heldOut: { idx: number[]; closedOk: number | null; recurrenceOk: number | null; recurrenceHeld: number };
  recurrence: { varying: string; text: string; start: { n: number; value: string }[]; formula: string | null } | null;
  predict: (params: Record<string, number>) => { closed?: string; recurrence?: string };
}

/** Points with the largest params held out: the last fifth by the sum of the params, at least 2. */
export function heldOutSplit(points: Point[]): [number[], number[]] {
  const order = points.map((_, i) => i).sort((a, b) => {
    const sa = Object.values(points[a].params).reduce((s, x) => s + x, 0), sb = Object.values(points[b].params).reduce((s, x) => s + x, 0);
    return sa - sb;
  });
  const k = Math.max(2, Math.floor(points.length / 5));
  return [order.slice(0, points.length - k), order.slice(points.length - k)];
}

function evalPython(expr: string, params: Record<string, number>): V | null {
  try { return parseFormula(expr)(params); } catch { return null; }
}

export function guess(points: Point[], maxSize = 9): Guess {
  const names = points.length ? Object.keys(points[0].params) : [];
  const [train, held] = heldOutSplit(points);
  const bySize = points.length ? enumerate(names, points.map((p) => p.params), maxSize) : [];
  const trial = points.length ? closedFormOn(bySize, points, train) : null;
  const closedOk = trial ? held.filter((i) => evalPython(trial.formula, points[i].params) === points[i].value).length : null;
  const closed = points.length ? closedFormOn(bySize, points, points.map((_, i) => i)) : null;
  // A recurrence along the one param that varies (others fixed): use the longest run of consecutive values.
  let rec: Guess['recurrence'] = null, recurrenceOk: number | null = null, recurrenceHeld = 0, recFull: Recurrence | null = null, base: Point[] = [];
  const varying = names.filter((n) => new Set(points.map((p) => p.params[n])).size > 1);
  if (varying.length === 1) {
    const v = varying[0];
    base = [...points].sort((a, b) => a.params[v] - b.params[v]);
    const consecutive = base.every((p, i) => i === 0 || p.params[v] === base[i - 1].params[v] + 1);
    if (consecutive) {
      const k = Math.max(2, Math.floor(base.length / 5));
      recurrenceHeld = k;
      const fit = recurrence(base.slice(0, base.length - k).map((p) => p.value), v);
      if (fit) {
        const s = base.slice(0, base.length - k).map((p) => p.value);
        recurrenceOk = 0;
        for (const p of base.slice(base.length - k)) { const nx = fit.next(s); if (nx === p.value) recurrenceOk++; s.push(p.value); }
      }
      recFull = recurrence(base.map((p) => p.value), v);
      if (recFull) rec = { varying: v, text: recFull.text, start: base.slice(0, recFull.order).map((p) => ({ n: p.params[v], value: p.value.toString() })), formula: recurrenceFormula(recFull, base.map((p) => p.value), base[0].params[v], v) };
    }
  }
  const predict = (params: Record<string, number>) => {
    const out: { closed?: string; recurrence?: string } = {};
    if (closed) { const x = evalPython(closed.formula, params); if (x !== null) out.closed = x.toString(); }
    if (recFull && rec && names.every((n) => n === rec!.varying || params[n] === base[0].params[n])) {
      const v = rec.varying, s = base.map((p) => p.value);
      let n = base[base.length - 1].params[v];
      if (params[v] <= n) out.recurrence = base.find((p) => p.params[v] === params[v])?.value.toString();
      else {
        while (n < params[v]) { const nx = recFull.next(s); if (nx === null) break; s.push(nx); n++; }
        if (n === params[v]) out.recurrence = s[s.length - 1].toString();
      }
    }
    return out;
  };
  return { closed, heldOut: { idx: held, closedOk, recurrenceOk, recurrenceHeld }, recurrence: rec, predict };
}
