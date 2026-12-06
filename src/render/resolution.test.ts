import { describe, expect, it } from "vitest";
import {
  FrameGovernor,
  MIN_SCALE,
  PIXEL_BUDGET,
  basePixelRatio,
  drawnPixelRatio,
} from "./resolution";

describe("canvas resolution (TASK-047)", () => {
  it("draws at the screen's ratio up to 2× while within the pixel budget", () => {
    expect(basePixelRatio(1, 1280, 800)).toBe(1);
    expect(basePixelRatio(2, 1024, 768)).toBe(2);
    expect(basePixelRatio(3, 844, 390)).toBe(2);
  });

  it("keeps a large Retina window within the pixel budget, never below 1×", () => {
    const ratio = basePixelRatio(2, 1728, 1117);
    expect(ratio).toBeLessThan(2);
    expect(1728 * 1117 * ratio * ratio).toBeLessThanOrEqual(PIXEL_BUDGET + 1);
    expect(basePixelRatio(2, 5000, 3000)).toBe(1);
    expect(basePixelRatio(0.5, 5000, 3000)).toBe(0.5);
  });

  it("steps down after a run of slow frames, and not for a smooth run", () => {
    const smooth = new FrameGovernor();
    for (let i = 0; i < 200; i++) expect(smooth.sample(1 / 60)).toBe(false);
    expect(smooth.scale).toBe(1);

    const slow = new FrameGovernor();
    let changed = 0;
    for (let i = 0; i < 60; i++) if (slow.sample(1 / 30)) changed++;
    expect(changed).toBe(1);
    expect(slow.scale).toBeLessThan(1);
  });

  it("ignores stalls and stops at its lowest scale", () => {
    const governor = new FrameGovernor();
    for (let i = 0; i < 50; i++) governor.sample(1);
    expect(governor.scale).toBe(1);
    for (let i = 0; i < 2000; i++) governor.sample(1 / 20);
    expect(governor.scale).toBe(MIN_SCALE);
    expect(drawnPixelRatio(2, MIN_SCALE)).toBeCloseTo(1.2);
    expect(drawnPixelRatio(1, MIN_SCALE)).toBe(1);
  });
});
