import { layoutFrom, type Layout } from "./board";

/**
 * The player's board as stored between app runs: a versioned list of [defId, x, y] in placement
 * order. Decoding rebuilds the layout through the normal placement rules, so anything stale or
 * tampered with (unknown pieces, overlaps, out-of-bounds cells) is rejected as a whole.
 */
const VERSION = 1;

export function encodeLayout(layout: Layout): string {
  return JSON.stringify({
    version: VERSION,
    items: layout.items.map((item) => [item.defId, item.x, item.y]),
  });
}

/** The stored layout, or null when there is none worth loading (missing, invalid or empty). */
export function decodeLayout(text: string | null): Layout | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data !== "object" || data === null) return null;
    const { version, items } = data as { version?: unknown; items?: unknown };
    if (version !== VERSION || !Array.isArray(items) || items.length === 0) return null;
    const entries = items.map((entry: unknown): [string, number, number] => {
      if (!Array.isArray(entry) || entry.length !== 3) throw new Error("bad entry");
      const [defId, x, y] = entry as unknown[];
      if (typeof defId !== "string" || !Number.isInteger(x) || !Number.isInteger(y)) {
        throw new Error("bad entry");
      }
      return [defId, x as number, y as number];
    });
    return layoutFrom(entries);
  } catch {
    return null;
  }
}
