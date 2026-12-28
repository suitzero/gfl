/**
 * What the page keeps in the browser: each day's attempt and the "막힌 곳"
 * notes. Everything lives in localStorage, so it stays in this browser on
 * this device only; the export buttons are how notes leave it.
 */

export interface Attempt {
  code: string;
  solved: boolean;
  gaveUp: boolean;
  /** Length of the solving answer, when solved. */
  chars?: number;
  tokens?: number;
  solvedAt?: string;
}

export interface Note {
  /** ISO time the note was written. */
  at: string;
  day: number;
  problem: string;
  title: string;
  text: string;
}

const PREFIX = 'gfl-daily:v1:';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function read<T>(store: Store, key: string, fallback: T): T {
  try {
    const raw = store.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const write = (store: Store, key: string, value: unknown) => store.setItem(PREFIX + key, JSON.stringify(value));

export const loadAttempt = (store: Store, day: number) => read<Attempt | null>(store, `day:${day}`, null);
export const saveAttempt = (store: Store, day: number, a: Attempt) => write(store, `day:${day}`, a);

export const loadNotes = (store: Store) => read<Note[]>(store, 'notes', []);
export function addNote(store: Store, note: Note): Note[] {
  const notes = [...loadNotes(store), note];
  write(store, 'notes', notes);
  return notes;
}
export function removeNote(store: Store, at: string): Note[] {
  const notes = loadNotes(store).filter((n) => n.at !== at);
  write(store, 'notes', notes);
  return notes;
}

/** Days solved in a row, ending today, or yesterday if today is not solved yet. */
export function streak(store: Store, today: number): number {
  let day = loadAttempt(store, today)?.solved ? today : today - 1;
  let n = 0;
  while (day >= 1 && loadAttempt(store, day)?.solved) { n++; day--; }
  return n;
}

/** The notes as a Markdown list, oldest first: the language-improvement list. */
export function notesMarkdown(notes: readonly Note[]): string {
  const lines = notes.map((n) => `- ${n.at.slice(0, 10)} · ${n.day}일차 ${n.title} (\`${n.problem}\`): ${n.text.replace(/\s*\n\s*/g, ' ')}`);
  return ['# GFL 막힌 곳', '', ...lines, ''].join('\n');
}
