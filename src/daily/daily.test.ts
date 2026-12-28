import { describe, expect, it } from 'vitest';
import { countTokens } from '@anthropic-ai/tokenizer';
import data from '@anthropic-ai/tokenizer/dist/cjs/claude.json';
import { PROBLEMS } from './problems';
import { SLOTS, problemOfDay, dayNumber, dateOf } from './schedule';
import { grade, chars } from './grade';
import { Tokenizer, type TokenizerData } from './tokens';
import { minifyGFL } from '../inverse/charCount';

describe('hand-written problems', () => {
  for (const p of PROBLEMS) {
    it(`${p.id}: the judge fails the start and passes the answer`, () => {
      const a = grade(p, p.answer);
      expect(a.lines.join('\n') + (a.pass ? '' : ' (answer failed)')).not.toContain('answer failed');
      expect(grade(p, p.start).pass).toBe(false);
      expect(chars(p.answer)).toBeGreaterThan(chars(p.start) - 200);
    }, 60_000);
  }

  it('every problem is in the schedule once', () => {
    const named = SLOTS.filter((s): s is string => typeof s === 'string');
    expect(new Set(named).size).toBe(named.length);
    expect(named.sort()).toEqual(PROBLEMS.map((p) => p.id).sort());
  });
});

describe('schedule', () => {
  it('counts days from 2026-12-27', () => {
    expect(dayNumber('2026-12-27')).toBe(1);
    expect(dayNumber('2027-01-01')).toBe(6);
    expect(dateOf(6)).toBe('2027-01-01');
  });

  for (let n = 1; n <= SLOTS.length + 3; n++) {
    const slot = SLOTS[n - 1];
    if (typeof slot === 'string') continue;
    it(`day ${n}: the generated edit fails its start and passes its answer`, () => {
      const p = problemOfDay(n);
      expect(p.kind).toBe('edit');
      expect(problemOfDay(n).start).toBe(p.start);
      expect(grade(p, p.answer).pass).toBe(true);
      expect(grade(p, p.start).pass).toBe(false);
    }, 60_000);
  }
});

describe('tokens', () => {
  it('counts like the published tokenizer', () => {
    const t = new Tokenizer(data as TokenizerData);
    for (const p of PROBLEMS) for (const s of [p.start, p.answer, minifyGFL(p.answer)]) expect(t.count(s)).toBe(countTokens(s));
    for (const s of ['', 'hello world', '한국어 문장 테스트', '  spaces\n\n\ttabs ', '(sphere :radius .5)']) expect(t.count(s)).toBe(countTokens(s));
  });
});

describe('notes and streak', () => {
  const fake = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it('keeps notes and counts solved days in a row', async () => {
    const { addNote, loadNotes, removeNote, notesMarkdown, saveAttempt, streak } = await import('./notes');
    const s = fake();
    addNote(s, { at: '2026-12-27T10:00:00Z', day: 1, problem: 'sit-ball', title: '공', text: 'center를 쓰려면\n길다' });
    addNote(s, { at: '2026-12-28T10:00:00Z', day: 2, problem: 'snowman', title: '눈사람', text: 'b' });
    expect(loadNotes(s)).toHaveLength(2);
    expect(notesMarkdown(loadNotes(s))).toContain('center를 쓰려면 길다');
    expect(removeNote(s, '2026-12-28T10:00:00Z')).toHaveLength(1);
    for (const d of [1, 2, 4]) saveAttempt(s, d, { code: '', solved: true, gaveUp: false });
    expect(streak(s, 4)).toBe(1);
    expect(streak(s, 3)).toBe(2);
    expect(streak(s, 5)).toBe(1);
  });
});
