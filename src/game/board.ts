import { definition, type ItemDefinition } from "./catalogue";

export const BOARD_COLUMNS = 20;
export const BOARD_ROWS = 10;

/** An item placed on the board. `x`, `y` is the top-left anchor cell. */
export interface PlacedItem {
  readonly uid: number;
  readonly defId: string;
  readonly x: number;
  readonly y: number;
}

/** Tracks and scenery share one occupancy space; order is placement order. */
export interface Layout {
  readonly items: readonly PlacedItem[];
  readonly nextUid: number;
}

export const EMPTY_LAYOUT: Layout = { items: [], nextUid: 1 };

export function footprint(item: PlacedItem): { x: number; y: number; w: number; h: number } {
  const { w, h } = definition(item.defId);
  return { x: item.x, y: item.y, w, h };
}

export function occupantAt(layout: Layout, x: number, y: number): PlacedItem | undefined {
  return layout.items.find((item) => {
    const box = footprint(item);
    return x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;
  });
}

export function insideBoard(x: number, y: number, w = 1, h = 1): boolean {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x + w <= BOARD_COLUMNS &&
    y + h <= BOARD_ROWS
  );
}

export function canPlace(layout: Layout, def: ItemDefinition, x: number, y: number): boolean {
  if (!insideBoard(x, y, def.w, def.h)) return false;
  return !layout.items.some((other) => {
    const box = footprint(other);
    return x < box.x + box.w && x + def.w > box.x && y < box.y + box.h && y + def.h > box.y;
  });
}

export type EditOutcome =
  | { readonly kind: "placed"; readonly item: PlacedItem }
  | { readonly kind: "removed"; readonly item: PlacedItem }
  | { readonly kind: "rejected" }
  | { readonly kind: "none" };

/**
 * One click on cell (x, y): removes the occupant if any (even with a tool selected); otherwise
 * places the selected item with (x, y) as its top-left anchor. Invalid placements leave the
 * layout unchanged.
 */
export function clickCell(
  layout: Layout,
  x: number,
  y: number,
  selectedId: string | null,
): { layout: Layout; outcome: EditOutcome } {
  if (!insideBoard(x, y)) return { layout, outcome: { kind: "none" } };
  const occupant = occupantAt(layout, x, y);
  if (occupant) {
    return {
      layout: { ...layout, items: layout.items.filter((item) => item !== occupant) },
      outcome: { kind: "removed", item: occupant },
    };
  }
  if (selectedId === null) return { layout, outcome: { kind: "none" } };
  const def = definition(selectedId);
  if (!canPlace(layout, def, x, y)) return { layout, outcome: { kind: "rejected" } };
  const item: PlacedItem = { uid: layout.nextUid, defId: def.id, x, y };
  return {
    layout: { items: [...layout.items, item], nextUid: layout.nextUid + 1 },
    outcome: { kind: "placed", item },
  };
}

/**
 * Top-left cell for placing `def` when the pointer is at board point (`px`, `py`) (owner request
 * 2026-12-05: click anywhere in the highlighted area). The footprint always covers the cell under
 * the pointer, centred on it where the size is odd (a 3 × 1 station) and extending right and down
 * where it is even, and slides back onto the board at the edges. It changes only when the pointer
 * crosses a cell edge, so the preview does not flicker.
 */
export function placementAnchor(
  def: ItemDefinition,
  px: number,
  py: number,
): { x: number; y: number } {
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  return {
    x: clamp(Math.floor(px) - Math.floor((def.w - 1) / 2), BOARD_COLUMNS - def.w),
    y: clamp(Math.floor(py) - Math.floor((def.h - 1) / 2), BOARD_ROWS - def.h),
  };
}

/**
 * Where `def` goes for the pointer at (`px`, `py`): the `placementAnchor` footprint when it fits,
 * else the fitting footprint that still covers the cell under the pointer and lies nearest to it,
 * so a 2 × 2 item drops into a 2 × 2 gap whichever of its cells is clicked. With no fit the
 * preferred footprint is returned and placement is rejected.
 */
export function placementFor(
  layout: Layout,
  def: ItemDefinition,
  px: number,
  py: number,
): { x: number; y: number; fits: boolean } {
  const preferred = placementAnchor(def, px, py);
  if (canPlace(layout, def, preferred.x, preferred.y)) return { ...preferred, fits: true };
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  let best: { x: number; y: number; fits: boolean } | null = null;
  let bestDistance = Infinity;
  for (let y = Math.max(cy - def.h + 1, 0); y <= Math.min(cy, BOARD_ROWS - def.h); y += 1) {
    for (let x = Math.max(cx - def.w + 1, 0); x <= Math.min(cx, BOARD_COLUMNS - def.w); x += 1) {
      const distance = Math.abs(x - preferred.x) + Math.abs(y - preferred.y);
      if (distance < bestDistance && canPlace(layout, def, x, y)) {
        best = { x, y, fits: true };
        bestDistance = distance;
      }
    }
  }
  return best ?? { ...preferred, fits: false };
}

/**
 * One click in Buduj at board point (`px`, `py`): an item under the point is removed; otherwise
 * the selected item is placed with its footprint round the point (`placementFor`).
 */
export function editAt(
  layout: Layout,
  px: number,
  py: number,
  selectedId: string | null,
): { layout: Layout; outcome: EditOutcome } {
  const x = Math.floor(px);
  const y = Math.floor(py);
  if (!insideBoard(x, y)) return { layout, outcome: { kind: "none" } };
  if (occupantAt(layout, x, y) || selectedId === null) return clickCell(layout, x, y, selectedId);
  const def = definition(selectedId);
  const anchor = placementFor(layout, def, px, py);
  if (!anchor.fits) return { layout, outcome: { kind: "rejected" } };
  return clickCell(layout, anchor.x, anchor.y, selectedId);
}

export function clearLayout(layout: Layout): Layout {
  return { items: [], nextUid: layout.nextUid };
}

/** Build a layout from (defId, x, y) triples, validating every placement. */
export function layoutFrom(entries: readonly (readonly [string, number, number])[]): Layout {
  let layout = EMPTY_LAYOUT;
  for (const [defId, x, y] of entries) {
    const next = clickCell(layout, x, y, defId);
    if (next.outcome.kind !== "placed") {
      throw new Error(`Invalid placement of ${defId} at ${x},${y}`);
    }
    layout = next.layout;
  }
  return layout;
}
