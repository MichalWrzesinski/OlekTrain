import { describe, expect, it } from "vitest";
import { EMPTY_LAYOUT } from "./board";
import { RANDOM_MAPS } from "./presets";
import { decodeLayout, encodeLayout } from "./saved-layout";

const place = (items: unknown[]) => JSON.stringify({ version: 1, items });

describe("saved layout", () => {
  it("round-trips every ready map", () => {
    for (const map of RANDOM_MAPS) {
      const layout = map.make();
      const restored = decodeLayout(encodeLayout(layout));
      expect(restored?.items.map(({ defId, x, y }) => [defId, x, y])).toEqual(
        layout.items.map(({ defId, x, y }) => [defId, x, y]),
      );
    }
  });

  it("treats nothing, an empty board or anything invalid as no saved layout", () => {
    expect(decodeLayout(null)).toBeNull();
    expect(decodeLayout("")).toBeNull();
    expect(decodeLayout("{")).toBeNull();
    expect(decodeLayout(encodeLayout(EMPTY_LAYOUT))).toBeNull();
    expect(decodeLayout(JSON.stringify({ version: 2, items: [["pine", 0, 0]] }))).toBeNull();
    expect(decodeLayout(place([["rocket", 0, 0]]))).toBeNull();
    expect(decodeLayout(place([["pine", 25, 0]]))).toBeNull();
    expect(decodeLayout(place([["pine", 0.5, 0]]))).toBeNull();
    expect(
      decodeLayout(
        place([
          ["pine", 3, 3],
          ["leaf", 3, 3],
        ]),
      ),
    ).toBeNull();
    expect(decodeLayout(place([["pine", 3, 3]]))?.items).toHaveLength(1);
  });
});
