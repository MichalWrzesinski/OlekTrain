import { layoutFrom, type Layout } from "./board";

type Entry = readonly [string, number, number];

/** Entries of a rectangular loop of four curves joined by straights; footprint w × h cells. */
export function loopEntries(x: number, y: number, w: number, h: number): Entry[] {
  const right = x + w - 2;
  const bottom = y + h - 2;
  const entries: Entry[] = [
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
  return entries;
}

/** A rectangular loop of four curves joined by straights; footprint w × h cells. */
export function loopLayout(x: number, y: number, w: number, h: number): Layout {
  return layoutFrom(loopEntries(x, y, w, h));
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

const without = (entries: readonly Entry[], drop: readonly Entry[]) =>
  entries.filter(([id, x, y]) => !drop.some(([d, dx, dy]) => d === id && dx === x && dy === y));

/** A wooded square of trees inside each loop: oak, two pines across two rows, oak. */
const grove = (x: number): Entry[] => [
  ["leaf", x + 1, 3],
  ["leaf", x + 2, 3],
  ["leaf", x, 4],
  ["pine", x + 1, 4],
  ["pine", x + 2, 4],
  ["leaf", x + 3, 4],
  ["leaf", x, 5],
  ["pine", x + 1, 5],
  ["pine", x + 2, 5],
  ["leaf", x + 3, 5],
  ["leaf", x + 1, 6],
  ["leaf", x + 2, 6],
];

/**
 * Medium (owner's sketch, 2026-12-05): two 8 × 8 loops at the ends of the board joined by a
 * link between their inner sides, a station above and below each loop and a grove in each.
 */
const TWIN_LOOPS: readonly Entry[] = [
  ...without(loopEntries(0, 1, 8, 8), [["straight-v", 7, 5]]),
  ...without(loopEntries(12, 1, 8, 8), [["straight-v", 12, 5]]),
  // Each link turnout replaces the lower straight of a loop's inner side.
  ["turnout-v-rn", 7, 5],
  ["straight-h", 9, 5],
  ["turnout-v-rm", 11, 5],
  ["station-h", 2, 0],
  ["station-h", 15, 0],
  ["station-h", 2, 9],
  ["station-h", 15, 9],
  ...grove(2),
  ...grove(14),
];

/**
 * Medium (owner's picture, 2026-12-05): one winding line with no turnouts. Two lobes sit on a
 * long bottom straight, and two hairpins rise from them to the top edge. There is a station at
 * each side and woods along the edges and inside the lobes.
 */
const SERPENTINES: readonly Entry[] = [
  // Left lobe, from the bottom-left corner clockwise.
  ["curve-ne", 1, 8],
  ["straight-v", 1, 6],
  ["curve-es", 1, 4],
  ["curve-sw", 3, 4],
  ["curve-ne", 4, 6],
  ["straight-h", 6, 7],
  ["curve-wn", 8, 6],
  ["curve-sw", 8, 4],
  ["straight-h1", 7, 4],
  // Left hairpin, the dip in the middle and the right hairpin.
  ["curve-ne", 5, 3],
  ["straight-v1", 5, 2],
  ["curve-es", 5, 0],
  ["curve-sw", 7, 0],
  ["curve-ne", 8, 2],
  ["curve-wn", 10, 2],
  ["curve-es", 11, 0],
  ["curve-sw", 13, 0],
  ["straight-v1", 14, 2],
  ["curve-wn", 13, 3],
  ["straight-h1", 12, 4],
  // Right lobe, mirroring the left one.
  ["curve-es", 10, 4],
  ["curve-ne", 10, 6],
  ["straight-h", 12, 7],
  ["curve-wn", 14, 6],
  ["curve-es", 15, 4],
  ["curve-sw", 17, 4],
  ["straight-v", 18, 6],
  ["curve-wn", 17, 8],
  ...[3, 5, 7, 9, 11, 13, 15].map((x): Entry => ["straight-h", x, 9]),
  ["station-v", 0, 6],
  ["station-v", 19, 6],
  ...(
    [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [9, 0],
      [10, 0],
      [15, 0],
      [16, 0],
      [17, 0],
      [18, 0],
      [19, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
      [9, 1],
      [10, 1],
      [16, 1],
      [17, 1],
      [18, 1],
      [19, 1],
      [0, 2],
      [1, 2],
      [18, 2],
      [19, 2],
      [0, 3],
      [19, 3],
      [0, 4],
      [19, 4],
      [0, 5],
      [19, 5],
      [6, 5],
      [7, 5],
      [12, 5],
      [13, 5],
      [6, 6],
      [7, 6],
      [12, 6],
      [13, 6],
      [0, 9],
      [19, 9],
    ] as const
  ).map(([x, y]): Entry => ["pine", x, y]),
];

/** Ready-made maps offered by Losuj (and by Start without a saved layout). */
export const RANDOM_MAPS: readonly { readonly name: string; readonly make: () => Layout }[] = [
  { name: "Dwie mijanki", make: () => layoutFrom(TWO_PASSING_LOOPS) },
  { name: "Serpentyny", make: () => layoutFrom(SERPENTINES) },
  { name: "Węzeł z przejazdami", make: () => layoutFrom(CROSSOVER_JUNCTION) },
  { name: "Wielki węzeł", make: () => layoutFrom(GRAND_JUNCTION) },
  { name: "Dwie pętle", make: () => layoutFrom(TWIN_LOOPS) },
];

/** Index of the ready map that `layout` is, unchanged; null for any other board. */
export function readyMapIndex(layout: Layout): number | null {
  const key = (items: Layout["items"]) =>
    items.map(({ defId, x, y }) => `${defId}@${String(x)},${String(y)}`).join(";");
  const wanted = key(layout.items);
  const index = RANDOM_MAPS.findIndex((map) => key(map.make().items) === wanted);
  return index < 0 ? null : index;
}

/** Choose a map index different from `previous`. */
export function chooseMap(previous: number | null, random: () => number): number {
  const available = RANDOM_MAPS.map((_, index) => index).filter((index) => index !== previous);
  const pick = available[Math.min(Math.floor(random() * available.length), available.length - 1)];
  if (pick === undefined) throw new Error("No map available");
  return pick;
}
