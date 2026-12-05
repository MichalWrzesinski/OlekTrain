import type { Layout } from "../game/board";
import { decodeLayout, encodeLayout } from "../game/saved-layout";

/** Browser storage for the last board; storage may be unavailable (private mode, blocked). */
const KEY = "olektrain.layout";

export function loadLayout(): Layout | null {
  try {
    return decodeLayout(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

/** Remember the board; an empty board is forgotten, so the next Start picks a ready map. */
export function saveLayout(layout: Layout): void {
  try {
    if (layout.items.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, encodeLayout(layout));
  } catch {
    // Storage full or blocked: the game still works, only without the saved board.
  }
}
