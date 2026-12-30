/**
 * A set of positions that hands out an index for each new one, without
 * building a string per position. Searches spent half their time on
 * `s.join(',')` and string hashing (day 16); positions are fixed-length rows
 * of numbers, so they live in one growing Float64Array and an open-addressing
 * table of indexes.
 */
export class StateIndex {
  readonly width: number;
  private rows: Float64Array;
  private table: Int32Array;
  private mask: number;
  size = 0;

  constructor(width: number, capacity = 1024) {
    this.width = width;
    let cap = 16;
    while (cap < capacity * 2) cap *= 2;
    this.table = new Int32Array(cap).fill(-1);
    this.mask = cap - 1;
    this.rows = new Float64Array(Math.max(1, width) * capacity);
  }

  private hash(s: readonly number[]): number {
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < this.width; i++) {
      // Low 32 bits of whole numbers; fractions and huge values only collide more, `equal` keeps it exact.
      h = Math.imul(h ^ (s[i] | 0), 0x01000193);
    }
    return (h ^ (h >>> 15)) & this.mask;
  }

  private equal(row: number, s: readonly number[]): boolean {
    const base = row * this.width;
    for (let i = 0; i < this.width; i++) if (this.rows[base + i] !== s[i]) return false;
    return true;
  }

  /** The index of `s`, or -1 if it is not in the set. */
  indexOf(s: readonly number[]): number {
    for (let slot = this.hash(s); ; slot = (slot + 1) & this.mask) {
      const row = this.table[slot];
      if (row === -1) return -1;
      if (this.equal(row, s)) return row;
    }
  }

  /** Adds `s` if new. Returns its index and whether it was new (as `-1 - index` when it was already there). */
  add(s: readonly number[]): number {
    if (s.length !== this.width) throw new Error(`A position of ${s.length} values in a set of width ${this.width}`);
    let slot = this.hash(s);
    for (; ; slot = (slot + 1) & this.mask) {
      const row = this.table[slot];
      if (row === -1) break;
      if (this.equal(row, s)) return -1 - row;
    }
    const row = this.size++;
    if (row * this.width + this.width > this.rows.length) {
      const bigger = new Float64Array(this.rows.length * 2);
      bigger.set(this.rows);
      this.rows = bigger;
    }
    this.rows.set(s, row * this.width);
    this.table[slot] = row;
    if (this.size * 2 > this.table.length) this.grow();
    return row;
  }

  private grow(): void {
    const table = new Int32Array(this.table.length * 2).fill(-1);
    this.table = table;
    this.mask = table.length - 1;
    const row = new Array<number>(this.width);
    for (let r = 0; r < this.size; r++) {
      for (let i = 0; i < this.width; i++) row[i] = this.rows[r * this.width + i];
      let slot = this.hash(row);
      while (table[slot] !== -1) slot = (slot + 1) & this.mask;
      table[slot] = r;
    }
  }
}
