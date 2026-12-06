import { describe, expect, it } from "vitest";
import { SHEEP_MOTION, SHEEP_SPOTS, SheepFlock } from "./sheep";

describe("sheep in the pens (TASK-054)", () => {
  it("puts five sheep in each pen, inside its fence, moving gently", () => {
    const flock = new SheepFlock([
      { x: 5, y: 5 },
      { x: 12, y: 3 },
    ]);
    const start = flock.positions;
    expect(start).toHaveLength(SHEEP_SPOTS.length * 2);
    flock.update(3);
    const later = flock.positions;
    let moved = 0;
    later.forEach((sheep, i) => {
      const pen = i < SHEEP_SPOTS.length ? { x: 5, y: 5 } : { x: 12, y: 3 };
      expect(Math.abs(sheep.x - pen.x)).toBeLessThan(0.6);
      expect(Math.abs(sheep.y - pen.y)).toBeLessThan(0.6);
      const before = start[i];
      if (!before) throw new Error("missing sheep");
      const step = Math.hypot(sheep.x - before.x, sheep.y - before.y);
      expect(step).toBeLessThanOrEqual(SHEEP_MOTION.shuffle * 2 + 1e-9);
      if (step > 1e-4 || Math.abs(sheep.heading - before.heading) > 1e-4) moved++;
    });
    expect(moved).toBe(later.length);
  });
});
