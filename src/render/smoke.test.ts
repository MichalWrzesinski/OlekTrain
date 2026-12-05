import { describe, expect, it } from "vitest";
import { SMOKE } from "./rolling-stock";
import { seededRandom } from "../game/presets";
import { PUFF_RIM, PUFF_SEED, cloudOpacity, puffLumps } from "./train";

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

  it("draws puffs that fit in a circle and are uneven, like smoke", () => {
    // The shipped shapes first, then many more from the same generator.
    const random = seededRandom(PUFF_SEED);
    for (let shape = 0; shape < 200; shape++) {
      const lumps = puffLumps(random);
      for (const { x, y, r } of lumps) {
        // Including the rim, nothing reaches the edge of the texture.
        expect(Math.hypot(x - 0.5, y - 0.5) + r + PUFF_RIM).toBeLessThanOrEqual(0.5);
      }
      const rings = lumps.slice(1);
      expect(rings.length).toBeGreaterThanOrEqual(6);
      const radii = rings.map(({ r }) => r);
      expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.02);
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
