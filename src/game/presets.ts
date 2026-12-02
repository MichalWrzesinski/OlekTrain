import { layoutFrom, type Layout } from "./board";

/** A rectangular loop of four curves joined by straights; footprint w × h cells. */
export function loopLayout(x: number, y: number, w: number, h: number): Layout {
  const right = x + w - 2;
  const bottom = y + h - 2;
  const entries: [string, number, number][] = [
    ["curve-es", x, y],
    ["curve-sw", right, y],
    ["curve-wn", right, bottom],
    ["curve-ne", x, bottom],
  ];
  for (let column = x + 2; column < right; column += 2) {
    entries.push(["straight-h", column, y], ["straight-h", column, bottom + 1]);
  }
  for (let row = y + 2; row < bottom; row += 2) {
    entries.push(["straight-v", x, row], ["straight-v", right + 1, row]);
  }
  return layoutFrom(entries);
}

/** The three ready-to-drive loops offered by Start: 10 × 6, 14 × 8 and 18 × 10. */
export const PRESETS: readonly (() => Layout)[] = [
  () => loopLayout(5, 2, 10, 6),
  () => loopLayout(3, 1, 14, 8),
  () => loopLayout(1, 0, 18, 10),
];

/** Choose a preset index different from `previous` (null on the first Start of a run). */
export function choosePreset(previous: number | null, random: () => number): number {
  const available = PRESETS.map((_, index) => index).filter((index) => index !== previous);
  const pick = available[Math.min(Math.floor(random() * available.length), available.length - 1)];
  if (pick === undefined) throw new Error("No preset available");
  return pick;
}

/** Small deterministic PRNG (mulberry32) for tests and reproducible sessions. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
