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

type Entry = readonly [string, number, number];

/** Outer 18 × 10 ring without its top and bottom runs (those carry each map's turnouts). */
const RING_CORNERS: readonly Entry[] = [
  ["curve-es", 1, 0],
  ["curve-sw", 17, 0],
  ["curve-wn", 17, 8],
  ["curve-ne", 1, 8],
];
const RING_SIDES: readonly Entry[] = [
  ["straight-v", 1, 2],
  ["straight-v", 1, 4],
  ["straight-v", 1, 6],
  ["straight-v", 18, 2],
  ["straight-v", 18, 4],
  ["straight-v", 18, 6],
];

/** Top and bottom runs of the ring, each with a passing loop entered at columns 3 and 15. */
const PASSING_LOOPS: readonly Entry[] = [
  ["turnout-h-fn", 3, 0],
  ["straight-h", 5, 0],
  ["straight-h", 7, 0],
  ["straight-h", 9, 0],
  ["straight-h", 11, 0],
  ["straight-h", 13, 0],
  ["turnout-h-rn", 15, 0],
  ["curve-ne", 4, 2],
  ["curve-wn", 14, 2],
  ["turnout-h-fm", 3, 8],
  ["straight-h", 5, 9],
  ["straight-h", 7, 9],
  ["straight-h", 9, 9],
  ["straight-h", 11, 9],
  ["straight-h", 13, 9],
  ["turnout-h-rm", 15, 8],
  ["curve-es", 4, 6],
  ["curve-sw", 14, 6],
];

/** Medium: ring with two passing loops, stations along the lines and trees. */
const TWO_PASSING_LOOPS: readonly Entry[] = [
  ...RING_CORNERS,
  ...RING_SIDES,
  ...PASSING_LOOPS,
  ["straight-h", 6, 3],
  ["straight-h", 8, 3],
  ["straight-h", 10, 3],
  ["straight-h", 12, 3],
  ["straight-h", 6, 6],
  ["straight-h", 8, 6],
  ["straight-h", 10, 6],
  ["straight-h", 12, 6],
  ["station-h", 7, 1],
  ["station-h", 10, 8],
  ["station-v", 2, 4],
  ["station-v", 17, 3],
  ["pine", 6, 4],
  ["leaf", 7, 5],
  ["pine", 9, 4],
  ["leaf", 11, 5],
  ["pine", 12, 4],
  ["leaf", 13, 4],
  ["leaf", 3, 4],
  ["pine", 3, 6],
  ["pine", 2, 2],
  ["leaf", 16, 2],
  ["pine", 16, 4],
  ["leaf", 16, 7],
  ["pine", 11, 1],
  ["leaf", 12, 2],
  ["pine", 6, 8],
  ["leaf", 13, 8],
];

/** Very advanced: the passing loops joined by two crossovers, with one-cell straights. */
const CROSSOVER_JUNCTION: readonly Entry[] = [
  ...RING_CORNERS,
  ...RING_SIDES,
  ...PASSING_LOOPS,
  ["straight-h", 6, 3],
  ["turnout-h-fn", 8, 3],
  ["straight-h1", 10, 3],
  ["turnout-h-rn", 11, 3],
  ["straight-h1", 13, 3],
  ["straight-h", 6, 6],
  ["turnout-h-fm", 8, 5],
  ["straight-h1", 10, 6],
  ["turnout-h-rm", 11, 5],
  ["straight-h1", 13, 6],
  ["station-h", 7, 1],
  ["station-h", 10, 8],
  ["station-v", 2, 4],
  ["station-v", 17, 3],
  ["pine", 6, 4],
  ["leaf", 7, 5],
  ["pine", 10, 4],
  ["leaf", 10, 5],
  ["pine", 13, 5],
  ["leaf", 3, 4],
  ["pine", 3, 6],
  ["pine", 2, 2],
  ["leaf", 16, 2],
  ["pine", 16, 4],
  ["leaf", 16, 7],
  ["pine", 11, 1],
  ["leaf", 13, 1],
  ["pine", 6, 8],
  ["leaf", 13, 8],
];

/** Ring sides with a bypass on the inner side of each, built from vertical turnouts. */
const SIDE_BYPASSES: readonly Entry[] = [
  ["turnout-v-fn", 1, 2],
  ["straight-v", 1, 4],
  ["turnout-v-rn", 1, 6],
  ["curve-sw", 3, 3],
  ["curve-wn", 3, 5],
  ["turnout-v-fm", 17, 2],
  ["straight-v", 18, 4],
  ["turnout-v-rm", 17, 6],
  ["curve-es", 15, 3],
  ["curve-ne", 15, 5],
];

/** Medium: ring with a bypass on each side, stations and a wooded centre. */
const SIDE_BYPASS_RING: readonly Entry[] = [
  ...RING_CORNERS,
  ...SIDE_BYPASSES,
  ["straight-h", 3, 0],
  ["straight-h", 5, 0],
  ["straight-h", 7, 0],
  ["straight-h", 9, 0],
  ["straight-h", 11, 0],
  ["straight-h", 13, 0],
  ["straight-h", 15, 0],
  ["straight-h", 3, 9],
  ["straight-h", 5, 9],
  ["straight-h", 7, 9],
  ["straight-h1", 9, 9],
  ["straight-h1", 10, 9],
  ["straight-h", 11, 9],
  ["straight-h", 13, 9],
  ["straight-h", 15, 9],
  ["station-h", 7, 1],
  ["station-h", 10, 8],
  ["pine", 6, 3],
  ["leaf", 7, 4],
  ["pine", 8, 6],
  ["leaf", 9, 3],
  ["pine", 10, 5],
  ["leaf", 11, 3],
  ["pine", 12, 6],
  ["leaf", 13, 4],
  ["pine", 6, 6],
  ["leaf", 13, 7],
  ["pine", 3, 1],
  ["leaf", 16, 1],
  ["pine", 3, 8],
  ["leaf", 16, 8],
];

/** Very advanced: side bypasses, inner passing loops and a double crossover in the middle. */
const GRAND_JUNCTION: readonly Entry[] = [
  ...RING_CORNERS,
  ...SIDE_BYPASSES,
  ["straight-h", 3, 0],
  ["turnout-h-fn", 5, 0],
  ["straight-h", 7, 0],
  ["straight-h", 9, 0],
  ["straight-h", 11, 0],
  ["turnout-h-rn", 13, 0],
  ["straight-h", 15, 0],
  ["curve-ne", 6, 2],
  ["turnout-h-fn", 8, 3],
  ["turnout-h-rn", 10, 3],
  ["curve-wn", 12, 2],
  ["straight-h", 3, 9],
  ["turnout-h-fm", 5, 8],
  ["straight-h", 7, 9],
  ["straight-h", 9, 9],
  ["straight-h", 11, 9],
  ["turnout-h-rm", 13, 8],
  ["straight-h", 15, 9],
  ["curve-es", 6, 6],
  ["turnout-h-fm", 8, 5],
  ["turnout-h-rm", 10, 5],
  ["curve-sw", 12, 6],
  ["station-h", 8, 1],
  ["station-h", 9, 8],
  ["pine", 5, 3],
  ["leaf", 6, 4],
  ["pine", 7, 5],
  ["leaf", 13, 4],
  ["pine", 12, 5],
  ["leaf", 14, 6],
  ["pine", 11, 2],
  ["leaf", 8, 7],
  ["pine", 11, 7],
  ["leaf", 3, 2],
  ["pine", 16, 7],
];

/** Ready-made maps offered by Losuj: two medium and two very advanced networks. */
export const RANDOM_MAPS: readonly { readonly name: string; readonly make: () => Layout }[] = [
  { name: "Dwie mijanki", make: () => layoutFrom(TWO_PASSING_LOOPS) },
  { name: "Boczne objazdy", make: () => layoutFrom(SIDE_BYPASS_RING) },
  { name: "Węzeł z przejazdami", make: () => layoutFrom(CROSSOVER_JUNCTION) },
  { name: "Wielki węzeł", make: () => layoutFrom(GRAND_JUNCTION) },
];

/** Choose a map index different from `previous`. */
export function chooseMap(previous: number | null, random: () => number): number {
  const available = RANDOM_MAPS.map((_, index) => index).filter((index) => index !== previous);
  const pick = available[Math.min(Math.floor(random() * available.length), available.length - 1)];
  if (pick === undefined) throw new Error("No map available");
  return pick;
}
