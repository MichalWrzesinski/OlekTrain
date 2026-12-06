import type { Season } from "./ambient";

/**
 * Snow and rain in Jedź (owner request 2026-12-06, TASK-054): purely visual, drawn as a 2D layer
 * over the view and under the controls. In winter snow falls for 10 s with 20 s breaks; in
 * summer rain falls for 10 s far less often, about once a minute.
 */
export type Precipitation = "snow" | "rain";

export const WEATHER: Readonly<
  Record<
    Season,
    {
      readonly kind: Precipitation;
      /** Seconds before the first fall after entering Jedź. */
      readonly first: number;
      /** Seconds a fall lasts. */
      readonly fall: number;
      /** Seconds between falls (a random length between the two). */
      readonly gapMin: number;
      readonly gapMax: number;
    }
  >
> = {
  winter: { kind: "snow", first: 4, fall: 10, gapMin: 20, gapMax: 20 },
  summer: { kind: "rain", first: 20, fall: 10, gapMin: 45, gapMax: 55 },
};

/** Seconds a fall takes to build up and to die away, within its length. */
export const WEATHER_FADE = 1.5;

/** Times the falls of one Jedź session. */
export class WeatherClock {
  readonly kind: Precipitation;
  private wait: number;
  /** Seconds into the current fall, or null between falls. */
  private falling: number | null = null;

  constructor(
    private readonly random: () => number,
    private readonly season: Season,
  ) {
    this.kind = WEATHER[season].kind;
    this.wait = WEATHER[season].first;
  }

  /** Advance by `seconds`. */
  update(seconds: number): void {
    let left = Math.max(0, seconds);
    const timing = WEATHER[this.season];
    while (left > 0) {
      if (this.falling === null) {
        const step = Math.min(left, this.wait);
        this.wait -= step;
        left -= step;
        if (this.wait <= 0) this.falling = 0;
      } else {
        const step = Math.min(left, timing.fall - this.falling);
        this.falling += step;
        left -= step;
        if (this.falling >= timing.fall) {
          this.falling = null;
          this.wait = timing.gapMin + this.random() * (timing.gapMax - timing.gapMin);
        }
      }
    }
  }

  /** How hard it falls now, 0 (dry) to 1, building up and dying away at the ends. */
  get intensity(): number {
    if (this.falling === null) return 0;
    const fall = WEATHER[this.season].fall;
    const edge = Math.min(this.falling, fall - this.falling) / WEATHER_FADE;
    return Math.max(0, Math.min(1, edge));
  }

  /** True while a fall is under way (the view keeps animating). */
  get active(): boolean {
    return this.falling !== null;
  }

  /** Seconds until the next fall starts (between falls). */
  get remaining(): number {
    return this.falling === null ? Math.max(0, this.wait) : 0;
  }
}
