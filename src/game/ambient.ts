import { BOARD_COLUMNS, BOARD_ROWS, type Layout } from "./board";
import { freeCells, type Cell } from "./figure";

/**
 * Random ambient events in Jedź (owner request 2026-12-05): purely visual, they never touch the
 * simulation. A balloon or a plane crosses the sky, a flock of birds flies over, butterflies
 * flutter round a tree, and in winter Santa's sleigh flies by. (The hare was removed on
 * 2026-12-05.)
 */
export type AmbientKind = "balloon" | "birds" | "plane" | "butterflies" | "sleigh";
export type Season = "summer" | "winter";

/**
 * The seasons in which each event can happen. The owner's list of 2026-12-05 sets the balloon
 * to summer, the sleigh to winter and the birds to both; the plane and the butterflies, which
 * the list does not mention, keep their earlier seasons.
 */
export const AMBIENT_SEASONS: Readonly<Record<AmbientKind, readonly Season[]>> = {
  balloon: ["summer"],
  birds: ["summer", "winter"],
  plane: ["summer", "winter"],
  butterflies: ["summer"],
  sleigh: ["winter"],
};

export const AMBIENT_KINDS = Object.keys(AMBIENT_SEASONS) as readonly AmbientKind[];

/** The events that can happen in `season`. */
export const ambientKinds = (season: Season): AmbientKind[] =>
  AMBIENT_KINDS.filter((kind) => AMBIENT_SEASONS[kind].includes(season));

/** Seconds before the first event after entering Jedź, and between events. */
export const AMBIENT_TIMING = {
  firstMin: 3,
  firstMax: 6,
  gapMin: 6,
  gapMax: 14,
} as const;

const pick = <T>(items: readonly T[], random: () => number): T | undefined =>
  items[Math.min(Math.floor(random() * items.length), items.length - 1)];

/**
 * Decides when the next event starts and which one. One event at a time; the next waits for the
 * current one to finish plus a random gap, and never repeats the previous kind. Only events of
 * the season come (`AMBIENT_SEASONS`).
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
    const allowed = ambientKinds(this.season).filter((kind) => kind !== this.previous);
    const kind = pick(allowed, this.random) ?? null;
    this.previous = kind;
    this.wait = this.between(AMBIENT_TIMING.gapMin, AMBIENT_TIMING.gapMax);
    return kind;
  }

  /** Seconds until the next event may start (while none is showing). */
  get remaining(): number {
    return Math.max(0, this.wait);
  }

  private between(min: number, max: number): number {
    return min + this.random() * (max - min);
  }
}

const same = (cell: Cell | null, x: number, y: number) => cell?.x === x && cell.y === y;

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

/**
 * Fly-bys with a sound (owner request 2026-12-06). Each recording plays once per pass, centred on
 * the moment the flier is over the middle of the board, so it swells and fades with the pass.
 */
export const AMBIENT_SOUNDS = ["plane", "sleigh", "birds"] as const;
export type AmbientSound = (typeof AMBIENT_SOUNDS)[number];

export const hasAmbientSound = (kind: AmbientKind): kind is AmbientSound =>
  (AMBIENT_SOUNDS as readonly AmbientKind[]).includes(kind);

/**
 * Seconds into an event when its sound should start: half the recording before `crossing` (when
 * the flier passes the board's middle), never before the event begins.
 */
export const soundStart = (crossing: number, length: number): number =>
  Math.max(0, crossing - length / 2);
