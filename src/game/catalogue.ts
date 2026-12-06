import type { Vec2 } from "./geometry";

/** Port names. Plain pieces use `a`/`b`; turnouts use `common`/`straight`/`branch`. */
export type PortName = "a" | "b" | "common" | "straight" | "branch";

/** A drivable connection inside one piece. `corner` makes it a quarter circle. */
export interface TrackLink {
  readonly from: PortName;
  readonly to: PortName;
  readonly corner?: Vec2;
}

export type TrackKind = "straight" | "curve" | "turnout";

export interface TrackDefinition {
  readonly id: string;
  readonly category: "track";
  readonly kind: TrackKind;
  readonly label: string;
  readonly w: number;
  readonly h: number;
  /** Port positions in local board units relative to the piece's top-left corner. */
  readonly ports: Readonly<Partial<Record<PortName, Vec2>>>;
  readonly links: readonly TrackLink[];
}

export type SceneryKind = "pine" | "leaf" | "station" | "house" | "pen";

export interface SceneryDefinition {
  readonly id: string;
  readonly category: "scenery";
  readonly kind: SceneryKind;
  readonly label: string;
  readonly w: number;
  readonly h: number;
}

export type ItemDefinition = TrackDefinition | SceneryDefinition;

function plain(
  id: string,
  kind: "straight" | "curve",
  label: string,
  w: number,
  h: number,
  a: Vec2,
  b: Vec2,
  corner?: Vec2,
): TrackDefinition {
  return {
    id,
    category: "track",
    kind,
    label,
    w,
    h,
    ports: { a, b },
    links: [corner ? { from: "a", to: "b", corner } : { from: "a", to: "b" }],
  };
}

export const STRAIGHTS: readonly TrackDefinition[] = [
  plain("straight-h", "straight", "Tor poziomy", 2, 1, [0, 0.5], [2, 0.5]),
  plain("straight-v", "straight", "Tor pionowy", 1, 2, [0.5, 0], [0.5, 2]),
  // One-cell pieces close odd gaps that two-cell straights and curves cannot.
  plain("straight-h1", "straight", "Krótki tor poziomy", 1, 1, [0, 0.5], [1, 0.5]),
  plain("straight-v1", "straight", "Krótki tor pionowy", 1, 1, [0.5, 0], [0.5, 1]),
];

export const CURVES: readonly TrackDefinition[] = [
  plain("curve-ne", "curve", "Łuk północ–wschód", 2, 2, [0.5, 0], [2, 1.5], [0.5, 1.5]),
  plain("curve-es", "curve", "Łuk wschód–południe", 2, 2, [2, 0.5], [0.5, 2], [0.5, 0.5]),
  plain("curve-sw", "curve", "Łuk południe–zachód", 2, 2, [1.5, 2], [0, 0.5], [1.5, 0.5]),
  plain("curve-wn", "curve", "Łuk zachód–północ", 2, 2, [0, 1.5], [1.5, 0], [1.5, 1.5]),
];

/**
 * Base turnout (horizontal, entered from the left, branch down): common (0, 0.5), straight
 * (2, 0.5), branch (1.5, 2). Mirrors along and across the main line and the transpose give
 * all eight variants.
 */
function turnout(vertical: boolean, reverse: boolean, flip: boolean): TrackDefinition {
  const orient = ([x, y]: Vec2): Vec2 => {
    const along = reverse ? 2 - x : x;
    const across = flip ? 2 - y : y;
    return vertical ? [across, along] : [along, across];
  };
  const entry = vertical ? (reverse ? "od dołu" : "od góry") : reverse ? "od prawej" : "od lewej";
  const branch = vertical ? (flip ? "w lewo" : "w prawo") : flip ? "w górę" : "w dół";
  const id = `turnout-${vertical ? "v" : "h"}-${reverse ? "r" : "f"}${flip ? "m" : "n"}`;
  return {
    id,
    category: "track",
    kind: "turnout",
    label: `Zwrotnica ${vertical ? "pionowa" : "pozioma"}, ${entry}, odnoga ${branch}`,
    w: 2,
    h: 2,
    ports: { common: orient([0, 0.5]), straight: orient([2, 0.5]), branch: orient([1.5, 2]) },
    links: [
      { from: "common", to: "straight" },
      { from: "common", to: "branch", corner: orient([1.5, 0.5]) },
    ],
  };
}

export const TURNOUTS: readonly TrackDefinition[] = [false, true].flatMap((vertical) =>
  [false, true].flatMap((reverse) => [false, true].map((flip) => turnout(vertical, reverse, flip))),
);

export const SCENERY: readonly SceneryDefinition[] = [
  { id: "pine", category: "scenery", kind: "pine", label: "Choinka", w: 1, h: 1 },
  { id: "leaf", category: "scenery", kind: "leaf", label: "Drzewo liściaste", w: 1, h: 1 },
  { id: "house", category: "scenery", kind: "house", label: "Dom", w: 1, h: 1 },
  // Owner request 2026-12-06 (TASK-054): a small fenced pen with sheep, 2 × 2 cells.
  { id: "pen", category: "scenery", kind: "pen", label: "Zagroda z owcami", w: 2, h: 2 },
  {
    id: "station-h",
    category: "scenery",
    kind: "station",
    label: "Dworzec z peronem poziomo",
    w: 3,
    h: 1,
  },
  {
    id: "station-v",
    category: "scenery",
    kind: "station",
    label: "Dworzec z peronem pionowo",
    w: 1,
    h: 3,
  },
];

const ALL: readonly ItemDefinition[] = [...STRAIGHTS, ...CURVES, ...TURNOUTS, ...SCENERY];
const BY_ID = new Map(ALL.map((item) => [item.id, item]));

export function definition(id: string): ItemDefinition {
  const item = BY_ID.get(id);
  if (!item) throw new Error(`Unknown catalogue item: ${id}`);
  return item;
}

export function trackDefinition(id: string): TrackDefinition {
  const item = definition(id);
  if (item.category !== "track") throw new Error(`Not a track piece: ${id}`);
  return item;
}

export type LocomotiveId = "steam" | "electric" | "diesel";
export type WagonId = "passenger" | "tank" | "coal";

export const LOCOMOTIVES: readonly { readonly id: LocomotiveId; readonly label: string }[] = [
  { id: "steam", label: "Czerwony parowóz" },
  { id: "electric", label: "Niebieski elektrowóz" },
  { id: "diesel", label: "Zielony spalinowóz" },
];

export const WAGONS: readonly { readonly id: WagonId; readonly label: string }[] = [
  { id: "passenger", label: "Niebieski wagon osobowy" },
  { id: "tank", label: "Żółta cysterna" },
  { id: "coal", label: "Zielona węglarka" },
];

export interface Consist {
  readonly locomotive: LocomotiveId;
  readonly wagons: readonly [WagonId, WagonId, WagonId];
}

export const DEFAULT_CONSIST: Consist = {
  locomotive: "steam",
  wagons: ["passenger", "tank", "coal"],
};
