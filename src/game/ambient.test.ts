import { describe, expect, it } from "vitest";
import {
  AMBIENT_KINDS,
  AMBIENT_TIMING,
  AmbientDirector,
  butterflyCell,
  chooseSeason,
  HARE_CLEARANCE,
  hareCell,
  type AmbientKind,
} from "./ambient";
import { EMPTY_LAYOUT, layoutFrom, occupantAt } from "./board";
import { RANDOM_MAPS, seededRandom } from "./presets";

/** Run a director for `seconds` in 0.1 s frames; each event "shows" for `show` seconds. */
function run(director: AmbientDirector, seconds: number, show = 5) {
  const events: { at: number; kind: AmbientKind }[] = [];
  let busy = 0;
  for (let t = 0; t < seconds; t += 0.1) {
    busy = Math.max(0, busy - 0.1);
    const kind = director.update(0.1, busy > 0);
    if (kind) {
      events.push({ at: t, kind });
      busy = show;
    }
  }
  return events;
}

describe("ambient events", () => {
  it("starts the first event within a few seconds, then spaces them out", () => {
    const events = run(new AmbientDirector(seededRandom(1), "summer"), 120);
    const first = events[0];
    expect(first?.at).toBeGreaterThanOrEqual(AMBIENT_TIMING.firstMin - 0.2);
    expect(first?.at).toBeLessThanOrEqual(AMBIENT_TIMING.firstMax + 0.2);
    for (let i = 1; i < events.length; i++) {
      const gap = (events[i]?.at ?? 0) - (events[i - 1]?.at ?? 0);
      // The previous event shows for 5 s, then the gap runs.
      expect(gap).toBeGreaterThanOrEqual(5 + AMBIENT_TIMING.gapMin - 0.2);
      expect(gap).toBeLessThanOrEqual(5 + AMBIENT_TIMING.gapMax + 0.3);
    }
  });

  it("never repeats an event twice in a row and shows every kind in summer", () => {
    const events = run(new AmbientDirector(seededRandom(2), "summer"), 1200);
    for (let i = 1; i < events.length; i++) {
      expect(events[i]?.kind).not.toBe(events[i - 1]?.kind);
    }
    expect(new Set(events.map((e) => e.kind))).toEqual(new Set(AMBIENT_KINDS));
  });

  it("keeps butterflies for summer", () => {
    const events = run(new AmbientDirector(seededRandom(3), "winter"), 1200);
    expect(events.length).toBeGreaterThan(20);
    expect(events.some((e) => e.kind === "butterflies")).toBe(false);
  });

  it("chooses summer and winter about equally", () => {
    const random = seededRandom(4);
    const winters = Array.from({ length: 1000 }, () => chooseSeason(random)).filter(
      (season) => season === "winter",
    ).length;
    expect(winters).toBeGreaterThan(400);
    expect(winters).toBeLessThan(600);
  });

  it("puts the hare on a free cell next to a track, away from the girl", () => {
    const random = seededRandom(5);
    for (const map of RANDOM_MAPS) {
      const layout = map.make();
      for (let i = 0; i < 20; i++) {
        const avoid = { x: 0, y: 5 };
        const cell = hareCell(layout, random, avoid);
        if (!cell) throw new Error("cell expected");
        expect(occupantAt(layout, cell.x, cell.y)).toBeUndefined();
        expect(cell).not.toEqual(avoid);
        const neighbours = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([dx = 0, dy = 0]) => occupantAt(layout, cell.x + dx, cell.y + dy));
        expect(neighbours.some((item) => item && !["pine", "leaf"].includes(item.defId))).toBe(
          true,
        );
      }
    }
    expect(hareCell(EMPTY_LAYOUT, random, null)).toBeNull();
  });

  it("keeps the hare away from the locomotive", () => {
    const random = seededRandom(7);
    const layout = RANDOM_MAPS[0]?.make() ?? EMPTY_LAYOUT;
    const locomotive = { x: 10, y: 5 };
    for (let i = 0; i < 50; i++) {
      const cell = hareCell(layout, random, null, locomotive);
      if (!cell) throw new Error("cell expected");
      const distance = Math.hypot(cell.x + 0.5 - locomotive.x, cell.y + 0.5 - locomotive.y);
      expect(distance).toBeGreaterThanOrEqual(HARE_CLEARANCE);
    }
  });

  it("picks another event straight away when one is skipped, never the skipped kind", () => {
    const director = new AmbientDirector(seededRandom(8), "summer");
    let kind: AmbientKind | null = null;
    for (let t = 0; t < 10 && !kind; t += 0.1) kind = director.update(0.1, false);
    if (!kind) throw new Error("event expected");
    expect(director.remaining).toBeGreaterThanOrEqual(AMBIENT_TIMING.gapMin);
    director.skip();
    expect(director.remaining).toBe(0);
    const next = director.update(0.1, false);
    expect(next).not.toBeNull();
    expect(next).not.toBe(kind);
  });

  it("gathers butterflies round a broadleaf tree when there is one", () => {
    const random = seededRandom(6);
    const layout = layoutFrom([
      ["pine", 2, 2],
      ["leaf", 7, 3],
    ]);
    expect(butterflyCell(layout, random)).toEqual({ x: 7, y: 3 });
    expect(butterflyCell(EMPTY_LAYOUT, random)).not.toBeNull();
    // Without a broadleaf tree they keep off the girl's cell.
    const girl = { x: 4, y: 4 };
    for (let i = 0; i < 50; i++)
      expect(butterflyCell(EMPTY_LAYOUT, random, girl)).not.toEqual(girl);
  });
});
