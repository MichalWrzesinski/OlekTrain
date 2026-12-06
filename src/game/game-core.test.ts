import { describe, expect, it } from "vitest";
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  EMPTY_LAYOUT,
  clearLayout,
  clickCell,
  editAt,
  footprint,
  layoutFrom,
  occupantAt,
  placementAnchor,
  placementFor,
} from "./board";
import { CURVES, SCENERY, STRAIGHTS, TURNOUTS, definition, trackDefinition } from "./catalogue";
import { buildNetwork, traversal, type PlacedTrack } from "./network";
import { RANDOM_MAPS, chooseMap, loopLayout, readyMapIndex, seededRandom } from "./presets";
import { exitName, selectRoute } from "./route";

describe("catalogue", () => {
  it("has the agreed variants and footprints", () => {
    expect(STRAIGHTS.map((d) => [d.w, d.h])).toEqual([
      [2, 1],
      [1, 2],
      [1, 1],
      [1, 1],
    ]);
    expect(CURVES).toHaveLength(4);
    expect(CURVES.every((d) => d.w === 2 && d.h === 2)).toBe(true);
    expect(TURNOUTS).toHaveLength(8);
    expect(new Set(TURNOUTS.map((d) => d.id)).size).toBe(8);
    expect(SCENERY.map((d) => [d.kind, d.w, d.h])).toEqual([
      ["pine", 1, 1],
      ["leaf", 1, 1],
      ["house", 1, 1],
      ["pen", 2, 2],
      ["station", 3, 1],
      ["station", 1, 3],
    ]);
  });

  it("defines the base turnout ports from the brief", () => {
    const base = trackDefinition("turnout-h-fn");
    expect(base.ports).toEqual({ common: [0, 0.5], straight: [2, 0.5], branch: [1.5, 2] });
  });

  it("keeps every port on the half-cell edge lattice of its footprint", () => {
    for (const def of [...STRAIGHTS, ...CURVES, ...TURNOUTS]) {
      for (const [x, y] of Object.values(def.ports)) {
        const onEdge = x === 0 || y === 0 || x === def.w || y === def.h;
        expect(onEdge, `${def.id} ${x},${y}`).toBe(true);
        expect((x * 2) % 1, def.id).toBe(0);
        expect((y * 2) % 1, def.id).toBe(0);
      }
    }
  });
});

describe("board editing", () => {
  it("puts the footprint round the clicked cell and keeps it on the board", () => {
    const anchor = (id: string, px: number, py: number) => placementAnchor(definition(id), px, py);
    // A cell's centre anchors one- and two-cell items on that cell, as before.
    expect(anchor("pine", 3.5, 4.5)).toEqual({ x: 3, y: 4 });
    expect(anchor("straight-h", 3.5, 4.5)).toEqual({ x: 3, y: 4 });
    expect(anchor("curve-ne", 3.5, 4.5)).toEqual({ x: 3, y: 4 });
    // Anywhere in a cell gives the same anchor, so the preview does not flicker.
    expect(anchor("curve-ne", 3.01, 4.99)).toEqual({ x: 3, y: 4 });
    expect(anchor("straight-h", 3.99, 4.01)).toEqual({ x: 3, y: 4 });
    // A 3 × 1 station is centred on the clicked cell.
    expect(anchor("station-h", 5.5, 2.5)).toEqual({ x: 4, y: 2 });
    // Near the edges the footprint slides back onto the board.
    expect(anchor("straight-h", BOARD_COLUMNS - 0.5, 0.5)).toEqual({ x: BOARD_COLUMNS - 2, y: 0 });
    expect(anchor("station-v", 0.5, BOARD_ROWS - 0.5)).toEqual({ x: 0, y: BOARD_ROWS - 3 });
    expect(anchor("curve-ne", 0.1, 0.1)).toEqual({ x: 0, y: 0 });
    // The point always lies inside the footprint.
    for (const id of ["pine", "straight-h", "straight-v", "curve-ne", "station-h", "station-v"]) {
      const def = definition(id);
      for (let px = 0.05; px < BOARD_COLUMNS; px += 0.3) {
        for (let py = 0.05; py < BOARD_ROWS; py += 0.3) {
          const { x, y } = placementAnchor(def, px, py);
          expect(px >= x && px < x + def.w && py >= y && py < y + def.h).toBe(true);
        }
      }
    }
  });

  it("removes what is under the point, otherwise places round it", () => {
    const placed = editAt(EMPTY_LAYOUT, 19.5, 0.5, "straight-h");
    expect(placed.outcome).toMatchObject({ kind: "placed", item: { x: 18, y: 0 } });
    // A curve from (17, 0) would cover columns 17–18, overlapping the straight.
    const overlap = editAt(placed.layout, 17.5, 0.5, "curve-ne");
    // ...so it slides to the fitting footprint that still covers the clicked cell.
    expect(overlap.outcome.kind).toBe("placed");
    expect(overlap.layout.items.at(-1)).toMatchObject({ defId: "curve-ne", x: 16, y: 0 });
    const curve = editAt(placed.layout, 16.5, 1.5, "curve-ne");
    expect(curve.outcome).toMatchObject({ kind: "placed", item: { x: 16, y: 1 } });
    const removed = editAt(curve.layout, 18.2, 0.7, "pine");
    expect(removed.outcome).toMatchObject({ kind: "removed", item: { defId: "straight-h" } });
    expect(editAt(EMPTY_LAYOUT, 2.5, 2.5, null).outcome.kind).toBe("none");
    // A 2 × 2 item drops into a 2 × 2 gap from whichever of its cells is clicked.
    const walls = layoutFrom([
      ["pine", 4, 2],
      ["pine", 4, 3],
      ["pine", 1, 1],
      ["pine", 2, 1],
      ["pine", 3, 1],
    ]);
    const station = SCENERY.find((def) => def.w === 2 && def.h === 2);
    if (station) {
      expect(placementFor(walls, station, 3.5, 3.5)).toEqual({ x: 2, y: 3, fits: true });
    }
  });

  it("places with the clicked cell as the top-left anchor", () => {
    const { layout, outcome } = clickCell(EMPTY_LAYOUT, 3, 4, "curve-ne");
    expect(outcome.kind).toBe("placed");
    expect(occupantAt(layout, 4, 5)?.defId).toBe("curve-ne");
    expect(occupantAt(layout, 5, 5)).toBeUndefined();
  });

  it("rejects out-of-bounds and overlapping placements without changing the layout", () => {
    const outOfBounds = clickCell(EMPTY_LAYOUT, BOARD_COLUMNS - 1, 0, "straight-h");
    expect(outOfBounds.outcome.kind).toBe("rejected");
    expect(outOfBounds.layout).toBe(EMPTY_LAYOUT);
    const bottom = clickCell(EMPTY_LAYOUT, 0, BOARD_ROWS - 2, "station-v");
    expect(bottom.outcome.kind).toBe("rejected");

    const tree = clickCell(EMPTY_LAYOUT, 5, 5, "pine").layout;
    const overlap = clickCell(tree, 4, 5, "straight-h");
    expect(overlap.outcome.kind).toBe("rejected");
    expect(overlap.layout).toBe(tree);
  });

  it("removes a whole item when any occupied cell is clicked, even with a tool selected", () => {
    const station = clickCell(EMPTY_LAYOUT, 2, 2, "station-h").layout;
    const removed = clickCell(station, 4, 2, "pine");
    expect(removed.outcome.kind).toBe("removed");
    expect(removed.layout.items).toHaveLength(0);
    // The click performs one action; the next click can place in the cleared area.
    const placed = clickCell(removed.layout, 4, 2, "pine");
    expect(placed.outcome.kind).toBe("placed");
  });

  it("clears tracks and scenery", () => {
    const layout = layoutFrom([
      ["pine", 0, 0],
      ["straight-h", 2, 0],
    ]);
    expect(clearLayout(layout).items).toHaveLength(0);
  });
});

function tracksOf(layout: ReturnType<typeof layoutFrom>): PlacedTrack[] {
  return buildNetwork(layout).tracks.slice();
}

describe("track connectivity", () => {
  it("joins the 4 × 4 loop of four curves into a closed route", () => {
    const layout = layoutFrom([
      ["curve-es", 0, 0],
      ["curve-sw", 2, 0],
      ["curve-wn", 2, 2],
      ["curve-ne", 0, 2],
    ]);
    const network = buildNetwork(layout);
    expect(network.ports.every((port) => network.neighbour(port))).toBe(true);
    const route = selectRoute(network, new Map());
    expect(route?.closed).toBe(true);
    expect(route?.steps).toHaveLength(4);
    expect(route?.length).toBeCloseTo(4 * ((1.5 * Math.PI) / 2));
  });

  it("does not join a straight end to the side of a perpendicular track", () => {
    // Horizontal straight ends at (2, 0.5); the adjacent vertical straight's ports are at
    // (2.5, 0) and (2.5, 2), so the pieces touch without a rail connection. (The tangent check
    // in buildNetwork is a safeguard: catalogue ports always point straight out of their edge.)
    const layout = layoutFrom([
      ["straight-h", 0, 0],
      ["straight-v", 2, 0],
    ]);
    const network = buildNetwork(layout);
    expect(network.ports.some((port) => network.neighbour(port))).toBe(false);
  });

  it("closes rectangular loops of the prototype footprints", () => {
    const loops = [loopLayout(5, 2, 10, 6), loopLayout(3, 1, 14, 8), loopLayout(1, 0, 18, 10)];
    const sizes = loops.map((layout) => {
      const boxes = layout.items.map(footprint);
      const left = Math.min(...boxes.map((b) => b.x));
      const top = Math.min(...boxes.map((b) => b.y));
      const right = Math.max(...boxes.map((b) => b.x + b.w));
      const bottom = Math.max(...boxes.map((b) => b.y + b.h));
      const route = selectRoute(buildNetwork(layout), new Map());
      expect(route?.closed).toBe(true);
      expect(route?.steps).toHaveLength(layout.items.length);
      return [right - left, bottom - top];
    });
    expect(sizes).toEqual([
      [10, 6],
      [14, 8],
      [18, 10],
    ]);
  });

  it("reports section lengths consistent with the geometry", () => {
    const layout = loopLayout(0, 0, 6, 4);
    const route = selectRoute(buildNetwork(layout), new Map());
    if (!route) throw new Error("route expected");
    const sum = route.steps.reduce(
      (total, step) => total + traversal(step.entry.track, step.entry.name, step.exit.name).length,
      0,
    );
    expect(route.length).toBeCloseTo(sum);
  });
});

describe("route selection", () => {
  it("disables driving on an empty board", () => {
    expect(selectRoute(buildNetwork(EMPTY_LAYOUT), new Map())).toBeNull();
  });

  it("drives a single straight as an open route", () => {
    const route = selectRoute(buildNetwork(layoutFrom([["straight-h", 4, 4]])), new Map());
    expect(route?.closed).toBe(false);
    expect(route?.length).toBeCloseTo(2);
  });

  it("prefers a closed loop over a longer open route", () => {
    const layout = layoutFrom([
      ["straight-h", 0, 9],
      ["straight-h", 2, 9],
      ["straight-h", 4, 9],
      ["straight-h", 6, 9],
      ["straight-h", 8, 9],
      ["straight-h", 10, 9],
      ["curve-es", 0, 0],
      ["curve-sw", 2, 0],
      ["curve-wn", 2, 2],
      ["curve-ne", 0, 2],
    ]);
    expect(selectRoute(buildNetwork(layout), new Map())?.closed).toBe(true);
  });

  it("chooses the longest open route, ties broken by placement order", () => {
    const layout = layoutFrom([
      ["straight-h", 0, 0],
      ["straight-h", 0, 4],
      ["straight-h", 2, 4],
      ["straight-h", 0, 8],
      ["straight-h", 2, 8],
    ]);
    const route = selectRoute(buildNetwork(layout), new Map());
    expect(route?.length).toBeCloseTo(4);
    expect(route?.steps[0]?.entry.track.item.y).toBe(4);
  });
});

describe("turnouts", () => {
  const all = TURNOUTS.map((def) => tracksOf(layoutFrom([[def.id, 0, 0]]))[0]);

  it("follows the setting from common and returns to common from either leg", () => {
    const [base] = tracksOf(layoutFrom([["turnout-h-fn", 0, 0]]));
    if (!base) throw new Error("turnout expected");
    const network = buildNetwork(layoutFrom([["turnout-h-fn", 0, 0]]));
    const [placed] = network.tracks;
    if (!placed) throw new Error("turnout expected");
    const common = network.portOf(placed, "common");
    expect(exitName(common, new Map())).toBe("straight");
    expect(exitName(common, new Map([[placed.item.uid, "branch"]]))).toBe("branch");
    expect(exitName(network.portOf(placed, "branch"), new Map())).toBe("common");
    expect(exitName(network.portOf(placed, "straight"), new Map())).toBe("common");
  });

  it("produces eight distinct variants whose branch is a true quarter circle", () => {
    const shapes = new Set<string>();
    for (const track of all) {
      if (!track) throw new Error("turnout expected");
      shapes.add(JSON.stringify(track.def.ports));
      const branch = traversal(track, "common", "branch");
      expect(branch.length).toBeCloseTo((1.5 * Math.PI) / 2);
      const start = branch.sample(0);
      const straight = traversal(track, "common", "straight").sample(0);
      // Branch and straight leave the common port with the same tangent.
      expect(start.tx).toBeCloseTo(straight.tx);
      expect(start.ty).toBeCloseTo(straight.ty);
    }
    expect(shapes.size).toBe(8);
  });
});

describe("turnouts in a layout", () => {
  const layout = layoutFrom([
    ["straight-h", 2, 4],
    ["turnout-h-fn", 4, 4],
    ["straight-h", 6, 4],
    ["straight-v", 5, 6],
  ]);

  it("pairs common, straight and branch ports with neighbouring pieces", () => {
    const network = buildNetwork(layout);
    const turnout = network.tracks[1];
    if (!turnout) throw new Error("turnout expected");
    for (const name of ["common", "straight", "branch"] as const) {
      expect(network.neighbour(network.portOf(turnout, name)), name).toBeDefined();
    }
  });

  it("selects the longest open route through a turnout whatever its setting", () => {
    // From the branch end the train always reaches common, so the longest route
    // (straight 2 + branch arc + vertical 2) wins for both settings; the setting only decides
    // the exit when entering from common, which the drive simulation tests cover.
    const network = buildNetwork(layout);
    const uid = network.tracks[1]?.item.uid ?? 0;
    for (const setting of ["straight", "branch"] as const) {
      const route = selectRoute(network, new Map([[uid, setting]]));
      const legs = route?.steps
        .filter((step) => step.entry.track.item.uid === uid)
        .map((step) => [step.entry.name, step.exit.name].sort().join("-"));
      expect(legs, setting).toEqual(["branch-common"]);
      expect(route?.length).toBeCloseTo(4 + (1.5 * Math.PI) / 2);
    }
  });
});

describe("one-cell straights", () => {
  it("close an odd gap between two-cell straights", () => {
    const layout = layoutFrom([
      ["straight-h", 0, 0],
      ["straight-h1", 2, 0],
      ["straight-h", 3, 0],
      ["straight-v", 6, 1],
      ["straight-v1", 6, 3],
      ["straight-v", 6, 4],
    ]);
    const network = buildNetwork(layout);
    const joined = network.ports.filter((port) => network.neighbour(port)).length;
    // Horizontal run: 2 joints (4 ports); vertical run: 2 joints (4 ports).
    expect(joined).toBe(8);
  });
});

describe("Losuj maps", () => {
  for (const map of RANDOM_MAPS) {
    it(`${map.name} is a valid, fully connected network with scenery`, () => {
      const layout = map.make();
      const network = buildNetwork(layout);
      expect(network.ports.filter((port) => !network.neighbour(port))).toEqual([]);
      // One piece of track: every track is reached from the first through its joints.
      const reached = new Set([network.ports[0]?.track]);
      for (let grew = true; grew;) {
        grew = false;
        for (const port of network.ports) {
          const next = network.neighbour(port)?.track;
          if (reached.has(port.track) && next && !reached.has(next)) {
            reached.add(next);
            grew = true;
          }
        }
      }
      expect(reached.size).toBe(new Set(network.ports.map((port) => port.track)).size);
      // Every setting of the map's turnouts gives a closed route.
      const turnoutIds = layout.items
        .filter((item) => item.defId.startsWith("turnout-"))
        .map((item) => item.uid);
      for (let mask = 0; mask < 2 ** turnoutIds.length; mask++) {
        const settings = new Map(
          turnoutIds.map((uid, bit) => [uid, mask & (1 << bit) ? "branch" : "straight"] as const),
        );
        expect(selectRoute(network, settings)?.closed, String(mask)).toBe(true);
      }
      const kinds = layout.items.map((item) => definition(item.defId).kind);
      const count = (kind: string) => kinds.filter((k) => k === kind).length;
      expect(count("station")).toBeGreaterThanOrEqual(2);
      expect(count("turnout")).toBeGreaterThanOrEqual(2);
      expect(count("pine") + count("leaf")).toBeGreaterThanOrEqual(10);
    });
  }

  it("offers exactly the owner's three maps (2026-12-05)", () => {
    expect(RANDOM_MAPS.map(({ name }) => name)).toEqual([
      "Serpentyny",
      "Dwie pętle",
      "Mijanki z łącznikami",
    ]);
  });

  it("Mijanki z łącznikami joins its two passing loops by two C-shaped links", () => {
    const map = RANDOM_MAPS.find(({ name }) => name === "Mijanki z łącznikami");
    if (!map) throw new Error("map expected");
    const layout = map.make();
    const turnouts = layout.items.filter((item) => item.defId.startsWith("turnout-"));
    expect(turnouts).toHaveLength(8);
    // In each link the branch of an upper turnout meets the branch of a lower one.
    const network = buildNetwork(layout);
    const links = network.ports.filter(
      (port) =>
        port.name === "branch" &&
        (port.track.item.y === 3 || port.track.item.y === 5) &&
        network.neighbour(port)?.name === "branch",
    );
    expect(
      links.map((port) => `${String(port.track.item.x)},${String(port.track.item.y)}`).sort(),
    ).toEqual(["11,3", "11,5", "7,3", "7,5"]);
    expect(layout.items.filter((item) => item.defId === "station-h")).toHaveLength(2);
    expect(layout.items.filter((item) => item.defId === "house")).toHaveLength(7);
  });

  it("Serpentyny joins its lobes across the middle by two turnouts, as in the owner's picture", () => {
    const map = RANDOM_MAPS.find(({ name }) => name === "Serpentyny");
    if (!map) throw new Error("map expected");
    const layout = map.make();
    const network = buildNetwork(layout);
    const tracks = layout.items.filter((item) => definition(item.defId).category === "track");
    expect(tracks).toHaveLength(35);
    const turnouts = tracks.filter((item) => item.defId.startsWith("turnout-"));
    expect(turnouts.map(({ defId, x, y }) => `${defId}@${String(x)},${String(y)}`)).toEqual([
      "turnout-h-fm@8,6",
      "turnout-h-rm@10,6",
    ]);
    // The middle link: the straight ends of the two turnouts meet each other.
    const ids = new Set(turnouts.map((item) => item.uid));
    const straights = network.ports.filter(
      (port) => port.name === "straight" && ids.has(port.track.item.uid),
    );
    expect(straights.map((port) => network.neighbour(port)?.name)).toEqual([
      "straight",
      "straight",
    ]);
    // Both on branch: the whole winding line (35 pieces); both straight: the short cut across
    // the middle leaves the lobes' inner curves and the hairpins out (21 pieces).
    const both = (setting: "straight" | "branch") =>
      selectRoute(network, new Map([...ids].map((uid) => [uid, setting] as const)));
    expect(both("branch")?.steps).toHaveLength(35);
    expect(both("straight")?.steps).toHaveLength(21);
    expect(both("straight")?.closed).toBe(true);
    expect(layout.items.filter((item) => item.defId === "station-v")).toHaveLength(2);
    expect(layout.items.filter((item) => item.defId === "pine")).toHaveLength(36);
    // Owner's picture of 2026-12-06: a sheep pen between the hairpins.
    expect(layout.items.filter((item) => item.defId === "house")).toHaveLength(4);
    expect(layout.items.filter((item) => item.defId === "leaf")).toHaveLength(4);
    expect(layout.items.filter((item) => item.defId === "pen")).toEqual([
      expect.objectContaining({ x: 9, y: 0 }),
    ]);
  });

  it("Dwie pętle joins two 8 × 8 loops by one link, as in the owner's sketch", () => {
    const map = RANDOM_MAPS.find(({ name }) => name === "Dwie pętle");
    if (!map) throw new Error("map expected");
    const layout = map.make();
    const turnouts = layout.items.filter((item) => item.defId.startsWith("turnout-"));
    expect(turnouts.map(({ x, y }) => [x, y])).toEqual([
      [7, 5],
      [11, 5],
    ]);
    // The link runs from the branch of one turnout to the branch of the other.
    const network = buildNetwork(layout);
    const link = network.ports.filter(
      (port) => port.track.item.defId === "straight-h" && port.track.item.y === 5,
    );
    expect(link.map((port) => network.neighbour(port)?.name)).toEqual(["branch", "branch"]);
    expect(layout.items.filter((item) => item.defId === "station-h")).toHaveLength(2);
    expect(layout.items.filter((item) => item.defId === "house")).toHaveLength(6);
    // Owner's picture of 2026-12-06: two sheep pens in the left loop.
    expect(layout.items.filter((item) => item.defId === "pen").map(({ x, y }) => [x, y])).toEqual([
      [2, 2],
      [4, 2],
    ]);
  });

  it("recognises an unchanged ready map, but not an edited one", () => {
    RANDOM_MAPS.forEach((map, index) => {
      expect(readyMapIndex(map.make())).toBe(index);
    });
    const edited = RANDOM_MAPS[0]?.make();
    if (!edited) throw new Error("map expected");
    expect(readyMapIndex({ ...edited, items: edited.items.slice(1) })).toBeNull();
  });

  it("never repeats the previous map", () => {
    const random = seededRandom(7);
    let previous: number | null = null;
    const picks = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const pick = chooseMap(previous, random);
      expect(pick).not.toBe(previous);
      picks.add(pick);
      previous = pick;
    }
    expect(picks.size).toBe(RANDOM_MAPS.length);
  });
});
