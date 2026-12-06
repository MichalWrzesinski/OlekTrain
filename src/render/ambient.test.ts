import { describe, expect, it } from "vitest";
import { soundStart } from "../game/ambient";
import { AmbientView } from "./ambient";

describe("fly-by crossing times (TASK-044)", () => {
  for (const kind of ["plane", "sleigh", "birds"] as const) {
    it(`${kind} is over the middle of the board at its crossing time`, () => {
      const view = new AmbientView(() => 0.5);
      view.start({ kind, cell: null });
      const crossing = view.timing?.crossing ?? -1;
      expect(crossing).toBeGreaterThan(0);
      // Its 5 s sound starts after the event does and ends before it is over.
      expect(soundStart(crossing, 5)).toBeGreaterThan(0);
      const object = view.group.children[0];
      // Advance in frames to the crossing.
      for (let t = 0; t < crossing - 1e-9; t += 1 / 60) view.update(Math.min(1 / 60, crossing - t));
      expect(view.timing?.elapsed).toBeCloseTo(crossing, 5);
      expect(object?.position.x).toBeCloseTo(10, 1);
      for (let t = 0; t < 2.5; t += 1 / 60) view.update(1 / 60);
      expect(view.active).toBe(kind);
    });
  }
});
