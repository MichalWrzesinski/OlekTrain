import { BOARD_COLUMNS, BOARD_ROWS, occupantAt, type Layout } from "./board";
import { definition } from "./catalogue";
import { freeCells, type Cell } from "./figure";

/**
 * Random ambient events in Jedź (owner request 2026-12-05): purely visual, they never touch the
 * simulation. A balloon or a plane with a banner crosses the sky, a flock of birds flies over,
 * a hare sits by the line until the train comes, butterflies flutter round a tree.
 */
export type AmbientKind = "balloon" | "birds" | "hare" | "plane" | "butterflies";
export type Season = "summer" | "winter";

export const AMBIENT_KINDS: readonly AmbientKind[] = [
  "balloon",
  "birds",
  "hare",
  "plane",
  "butterflies",
];

/** Seconds before the first event after entering Jedź, and between events. */
export const AMBIENT_TIMING = {
  firstMin: 3,
  firstMax: 6,
  gapMin: 6,
  gapMax: 14,
} as const;

/** Each entry into Jedź is summer or winter with equal chance. */
export function chooseSeason(random: () => number): Season {
  return random() < 0.5 ? "summer" : "winter";
}

const pick = <T>(items: readonly T[], random: () => number): T | undefined =>
  items[Math.min(Math.floor(random() * items.length), items.length - 1)];

/**
 * Decides when the next event starts and which one. One event at a time; the next waits for the
 * current one to finish plus a random gap, and never repeats the previous kind. Butterflies only
 * come out in summer.
 */
export class AmbientDirector {
  private wait: number;
  private previous: AmbientKind | null = null;

  constructor(
    private readonly random: () => number,
    private readonly season: Season,
  ) {
    this.wait = this.between(AMBIENT_TIMING.firstMin, AMBIENT_TIMING.firstMax);
  }

  /** Advance by `seconds`; `busy` while an event is still showing. Returns an event to start. */
  update(seconds: number, busy: boolean): AmbientKind | null {
    if (busy) return null;
    this.wait -= Math.max(0, seconds);
    if (this.wait > 0) return null;
    const allowed = AMBIENT_KINDS.filter(
      (kind) => kind !== this.previous && !(kind === "butterflies" && this.season === "winter"),
    );
    const kind = pick(allowed, this.random) ?? null;
    this.previous = kind;
    this.wait = this.between(AMBIENT_TIMING.gapMin, AMBIENT_TIMING.gapMax);
    return kind;
  }

  /** Seconds until the next event may start (while none is showing). */
  get remaining(): number {
    return Math.max(0, this.wait);
  }

  /** The event just returned could not be placed: pick another one straight away. */
  skip(): void {
    this.wait = 0;
  }

  private between(min: number, max: number): number {
    return min + this.random() * (max - min);
  }
}

const isTrack = (layout: Layout, x: number, y: number) => {
  const item = occupantAt(layout, x, y);
  return item !== undefined && definition(item.defId).category === "track";
};

/** How far from the locomotive (board units) the hare sits, so it does not pop up beside it. */
export const HARE_CLEARANCE = 2.5;

const same = (cell: Cell | null, x: number, y: number) => cell?.x === x && cell.y === y;

/**
 * A free cell next to a track (sharing an edge), where the hare sits; null if none. It skips
 * `avoid` (the girl's cell) and cells within `HARE_CLEARANCE` of `locomotive` (board point).
 */
export function hareCell(
  layout: Layout,
  random: () => number,
  avoid: Cell | null,
  locomotive: { readonly x: number; readonly y: number } | null = null,
): Cell | null {
  const near = freeCells(layout).filter(
    ({ x, y }) =>
      !same(avoid, x, y) &&
      !(
        locomotive && Math.hypot(x + 0.5 - locomotive.x, y + 0.5 - locomotive.y) < HARE_CLEARANCE
      ) &&
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx = 0, dy = 0]) => isTrack(layout, x + dx, y + dy)),
  );
  return pick(near, random) ?? null;
}

/**
 * Where butterflies gather: a broadleaf tree if there is one, otherwise a free cell other than
 * `avoid` (the girl's cell).
 */
export function butterflyCell(
  layout: Layout,
  random: () => number,
  avoid: Cell | null = null,
): Cell | null {
  const trees = layout.items.filter((item) => item.defId === "leaf");
  const tree = pick(trees, random);
  if (tree) return { x: tree.x, y: tree.y };
  const free = freeCells(layout).filter(({ x, y }) => !same(avoid, x, y));
  return pick(free, random) ?? { x: Math.floor(BOARD_COLUMNS / 2), y: Math.floor(BOARD_ROWS / 2) };
}
