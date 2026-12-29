/**
 * Wiring diagrams for the first five levels, and how each one compiles to GFL.
 *
 * A wire carries a GFL shape. A box is a GFL context with one hole: putting a
 * box on a wire wraps the shape in that context, so following boxes left to
 * right is composing arrows, and the compiled program is just the nesting.
 * Two wires side by side are a pair of shapes; a merge box takes both.
 * A crossing swaps the two wires and adds nothing to the program.
 * A loop feeds the last shape back through its body and keeps every copy.
 */

export interface BoxDef {
  id: string;
  label: string;
  /** Wraps a GFL shape. */
  wrap: (shape: string) => string;
}

const v = (x: number, y: number, z: number) => `[${x} ${y} ${z}]`;
export const move = (id: string, label: string, x: number, y: number, z: number): BoxDef =>
  ({ id, label, wrap: (s) => `(translate :offset ${v(x, y, z)} ${s})` });
export const paintBox = (id: string, label: string, color: string): BoxDef =>
  ({ id, label, wrap: (s) => `(material :color "${color}" ${s})` });
export const grow = (id: string, label: string, factor: number): BoxDef =>
  ({ id, label, wrap: (s) => `(scale :factor ${factor} ${s})` });
export const identity: BoxDef = { id: 'id', label: '그대로', wrap: (s) => s };

export type MergeOp = 'union' | 'subtract';

export interface DiagramSpec {
  /** One or two input wires: a label and the GFL shape it starts with. */
  inputs: { label: string; shape: string; thumb?: string }[];
  palette: BoxDef[];
  /** Two-wire levels end in a merge box. */
  merge?: { op: MergeOp; label: string };
  /** Offers a crossing between the two wires, with boxes allowed after it. */
  cross?: boolean;
  /** Offers a feedback loop on the single wire. */
  loop?: { maxPasses: number };
  /** The shape the output must draw. */
  target: string;
  /** GFL camera for this level's pictures; the front view when absent. */
  camera?: string;
}

/** Where boxes sit: segment [wire][0] is before the crossing, [wire][1] after it. Loop levels use `body`. */
export interface DiagramState {
  boxes: string[][][];
  crossings: number;
  body: string[];
  passes: number;
}

export function emptyState(spec: DiagramSpec): DiagramState {
  return { boxes: spec.inputs.map(() => [[], []]), crossings: 0, body: [], passes: 1 };
}

const byId = (spec: DiagramSpec, id: string): BoxDef => {
  const b = spec.palette.find((p) => p.id === id) ?? (id === 'id' ? identity : undefined);
  if (!b) throw new Error(`unknown box ${id}`);
  return b;
};

const apply = (spec: DiagramSpec, ids: string[], shape: string) => ids.reduce((s, id) => byId(spec, id).wrap(s), shape);

/** The GFL shape the diagram outputs. */
export function compile(spec: DiagramSpec, st: DiagramState): string {
  if (spec.loop) {
    let last = apply(spec, st.boxes[0][0], spec.inputs[0].shape);
    const copies = [last];
    for (let i = 0; i < st.passes; i++) {
      last = apply(spec, st.body, last);
      copies.push(last);
    }
    return copies.length === 1 ? copies[0] : `(union ${copies.join(' ')})`;
  }
  let wires = spec.inputs.map((w, i) => apply(spec, st.boxes[i][0], w.shape));
  if (wires.length === 2 && st.crossings % 2 === 1) wires = [wires[1], wires[0]];
  wires = wires.map((s, i) => apply(spec, st.boxes[i][1], s));
  if (wires.length === 1) return wires[0];
  return `(${spec.merge?.op ?? 'union'} ${wires[0]} ${wires[1]})`;
}

/** Boxes and loop passes are what cost something; wires and crossings are free. */
export function cost(spec: DiagramSpec, st: DiagramState): { boxes: number; crossings: number; runs: number } {
  const placed = st.boxes.flat(2).length + st.body.length;
  const runs = st.boxes.flat(2).length + st.body.length * (spec.loop ? st.passes : 0);
  return { boxes: placed, crossings: st.crossings, runs };
}
