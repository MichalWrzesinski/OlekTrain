import { describe, expect, it } from "vitest";
import { WEATHER, WEATHER_FADE, WeatherClock } from "./weather";

/** Seconds of falling and of dry weather over `seconds`, sampled in frames. */
function record(clock: WeatherClock, seconds: number) {
  const changes: { at: number; active: boolean }[] = [];
  let active = clock.active;
  // Frames of 1/8 s add up exactly in binary floating point.
  for (let frame = 1; frame <= seconds * 8; frame++) {
    clock.update(1 / 8);
    if (clock.active !== active) {
      active = clock.active;
      changes.push({ at: frame / 8, active });
    }
  }
  return changes;
}

describe("weather (TASK-054)", () => {
  it("snows in winter for 10 s with 20 s breaks", () => {
    const clock = new WeatherClock(() => 0.5, "winter");
    expect(clock.kind).toBe("snow");
    const first = WEATHER.winter.first;
    expect(record(clock, 100)).toEqual([
      { at: first, active: true },
      { at: first + 10, active: false },
      { at: first + 30, active: true },
      { at: first + 40, active: false },
      { at: first + 60, active: true },
      { at: first + 70, active: false },
      { at: first + 90, active: true },
    ]);
  });

  it("rains in summer for 10 s about once a minute", () => {
    const clock = new WeatherClock(() => 0.5, "summer");
    expect(clock.kind).toBe("rain");
    const changes = record(clock, 200);
    const starts = changes.filter((c) => c.active).map((c) => c.at);
    expect(starts[0]).toBeCloseTo(WEATHER.summer.first, 5);
    for (let i = 1; i < starts.length; i++) {
      expect((starts[i] ?? 0) - (starts[i - 1] ?? 0)).toBeCloseTo(60, 5);
    }
    for (const stop of changes.filter((c) => !c.active)) {
      expect(starts).toContainEqual(stop.at - 10);
    }
  });

  it("builds up and dies away within a fall", () => {
    const clock = new WeatherClock(() => 0, "winter");
    clock.update(WEATHER.winter.first);
    expect(clock.intensity).toBe(0);
    clock.update(WEATHER_FADE / 2);
    expect(clock.intensity).toBeCloseTo(0.5, 5);
    clock.update(4);
    expect(clock.intensity).toBe(1);
    clock.update(10 - 4 - WEATHER_FADE / 2 - WEATHER_FADE / 2);
    expect(clock.intensity).toBeCloseTo(0.5, 5);
    expect(clock.remaining).toBe(0);
    clock.update(WEATHER_FADE / 2);
    expect(clock.active).toBe(false);
    expect(clock.remaining).toBeCloseTo(20, 5);
  });
});
