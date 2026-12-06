import { describe, expect, it } from "vitest";
import {
  AMBIENT_KINDS,
  ambientKinds,
  AMBIENT_TIMING,
  AmbientDirector,
  butterflyCell,
  hasAmbientSound,
  soundStart,
  type AmbientKind,
} from "./ambient";
import { EMPTY_LAYOUT, layoutFrom, occupantAt } from "./board";
import { chooseSnowmanCell } from "./figure";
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

  for (const season of ["summer", "winter"] as const) {
    it(`never repeats an event twice in a row and shows every ${season} kind, and only those`, () => {
      const events = run(new AmbientDirector(seededRandom(2), season), 1200);
      expect(events.length).toBeGreaterThan(20);
      for (let i = 1; i < events.length; i++) {
        expect(events[i]?.kind).not.toBe(events[i - 1]?.kind);
      }
      expect(new Set(events.map((e) => e.kind))).toEqual(new Set(ambientKinds(season)));
    });
  }

  it("follows the seasons: butterflies and the balloon in summer, the sleigh in winter", () => {
    expect(ambientKinds("winter")).not.toContain("butterflies");
    expect(ambientKinds("summer")).not.toContain("sleigh");
    expect(ambientKinds("winter")).toContain("sleigh");
    // The owner's seasonal list: balloon in summer, birds in both.
    expect(ambientKinds("winter")).not.toContain("balloon");
    expect(ambientKinds("summer")).toContain("balloon");
    expect(ambientKinds("summer")).toContain("birds");
    expect(ambientKinds("winter")).toContain("birds");
    expect(new Set([...ambientKinds("summer"), ...ambientKinds("winter")])).toEqual(
      new Set(AMBIENT_KINDS),
    );
  });

  it("never schedules the removed hare", () => {
    const events = run(new AmbientDirector(seededRandom(9), "summer"), 1200);
    expect(events.map((e) => e.kind)).not.toContain("hare");
  });

  it("stands the winter snowman on a free cell, never the girl's", () => {
    const random = seededRandom(5);
    for (const map of RANDOM_MAPS) {
      const layout = map.make();
      for (let i = 0; i < 20; i++) {
        const girl = { x: 0, y: 9 };
        const cell = chooseSnowmanCell(layout, random, girl);
        if (!cell) throw new Error("cell expected");
        expect(occupantAt(layout, cell.x, cell.y)).toBeUndefined();
        expect(cell).not.toEqual(girl);
      }
    }
    // A full board leaves no room.
    const full = layoutFrom(
      Array.from({ length: 200 }, (_, i) => ["pine", i % 20, Math.floor(i / 20)] as const),
    );
    expect(chooseSnowmanCell(full, random, null)).toBeNull();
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

describe("fly-by sounds (TASK-044)", () => {
  it("are the plane, the sleigh and the birds", () => {
    expect(AMBIENT_KINDS.filter(hasAmbientSound)).toEqual(["birds", "plane", "sleigh"]);
  });

  it("start half the recording before the pass over the middle, never before the event", () => {
    expect(soundStart(7, 5)).toBe(4.5);
    expect(soundStart(2, 5)).toBe(0);
  });
});
