/**
 * Drawing-buffer resolution (TASK-047). Two limits keep the frame rate smooth on large Retina
 * screens, where Safari on a MacBook stuttered while iPhones and iPads did not:
 *
 * - a pixel budget: the canvas never draws more than `PIXEL_BUDGET` device pixels, whatever the
 *   window size (a full-screen 16" MacBook Pro window at 2× is about 7.7 million);
 * - a frame governor: while the Jedź loop runs, a run of slow frames steps the resolution down
 *   (never below `MIN_SCALE` of the starting ratio, nor below 1×), once per app run, without
 *   stepping back up, so the picture does not pump.
 */

/** Highest device-pixel ratio drawn (3× phones draw at 2×). */
export const MAX_PIXEL_RATIO = 2;

/** Most device pixels the canvas draws (about 2560 × 1640). */
export const PIXEL_BUDGET = 4_200_000;

/** Steps the governor takes down from the starting ratio, and the lowest it goes. */
export const SCALE_STEP = 0.85;
export const MIN_SCALE = 0.6;

/** A frame slower than this counts as slow (below about 40 fps). */
export const SLOW_FRAME = 0.025;

/** Seconds of running frames judged at a time, and the share of slow ones that steps down. */
export const SAMPLE_SECONDS = 1.5;
export const SLOW_SHARE = 0.3;

/** Gaps longer than this are stalls (tab switch, resume), not frames, and are ignored. */
const STALL = 0.25;

/** The pixel ratio for a canvas of `width` × `height` CSS pixels on a `deviceRatio` screen. */
export function basePixelRatio(deviceRatio: number, width: number, height: number): number {
  const budget = Math.sqrt(PIXEL_BUDGET / Math.max(1, width * height));
  const ratio = Math.min(deviceRatio, MAX_PIXEL_RATIO, budget);
  // Never below 1× unless the screen itself is.
  return Math.max(ratio, Math.min(1, deviceRatio));
}

/** The ratio actually drawn: the base ratio times the governor's scale, kept at 1× or more. */
export function drawnPixelRatio(base: number, scale: number): number {
  return Math.max(base * scale, Math.min(1, base));
}

/** Watches frame intervals while the scene animates and lowers the resolution when slow. */
export class FrameGovernor {
  scale = 1;
  private elapsed = 0;
  private frames = 0;
  private slow = 0;

  /**
   * Record one frame interval in seconds (0 for the first frame of a run). True when the
   * scale has just changed and the canvas should be resized.
   */
  sample(seconds: number): boolean {
    if (seconds <= 0 || seconds > STALL || this.scale <= MIN_SCALE) return false;
    this.elapsed += seconds;
    this.frames++;
    if (seconds > SLOW_FRAME) this.slow++;
    if (this.elapsed < SAMPLE_SECONDS) return false;
    const tooSlow = this.slow / this.frames > SLOW_SHARE;
    this.elapsed = this.frames = this.slow = 0;
    if (!tooSlow) return false;
    this.scale = Math.max(MIN_SCALE, this.scale * SCALE_STEP);
    return true;
  }
}
