import { describe, expect, it } from "vitest";
import { SMOKE } from "./rolling-stock";
import { cloudOpacity } from "./train";

describe("cloud smoke", () => {
  it("leaves the chimney fully opaque and fades to nothing", () => {
    expect(cloudOpacity(0)).toBe(1);
    expect(cloudOpacity(0.25)).toBe(1);
    expect(cloudOpacity(0.65)).toBeCloseTo(0.5, 5);
    expect(cloudOpacity(1)).toBe(0);
    for (let p = 0; p < 1; p += 0.05) {
      expect(cloudOpacity(p + 0.05)).toBeLessThanOrEqual(cloudOpacity(p));
    }
  });

  it("keeps three to four steam clouds in view while running, fewer at rest", () => {
    const steam = SMOKE.steam;
    if (!steam) throw new Error("steam smoke expected");
    const running = steam.active * steam.life;
    expect(running).toBeGreaterThanOrEqual(3);
    expect(running).toBeLessThanOrEqual(4);
    expect(steam.idle * steam.life).toBeLessThan(running);
    expect(SMOKE.electric).toBeUndefined();
  });
});
