/**
 * When the girl calls out to the approaching train (owner request 2026-12-06): once as the
 * locomotive comes within `GREETING_DISTANCE` of her, then not again for `GREETING_COOLDOWN`
 * seconds, so a slow pass or a train circling close by never repeats the call in a loop.
 */

/** Board units between the locomotive and the girl's cell centre that count as "approaching". */
export const GREETING_DISTANCE = 2.5;

/** Seconds after a greeting before the next one may play. */
export const GREETING_COOLDOWN = 4;

export class GreetingGate {
  private near = false;
  private wait = 0;

  /**
   * Advance by `seconds`. `distance` is from the locomotive to the girl (null when either is
   * missing). True when the greeting should play now: the train is moving, it has just come
   * within range, and the cooldown has run out. Coming within range during the cooldown is
   * skipped, not queued.
   */
  update(seconds: number, distance: number | null, running: boolean): boolean {
    this.wait = Math.max(0, this.wait - seconds);
    const near = distance !== null && distance <= GREETING_DISTANCE;
    const play = running && near && !this.near && this.wait === 0;
    this.near = near;
    if (play) this.wait = GREETING_COOLDOWN;
    return play;
  }

  /** Forget the last approach, for a new Jedź session. */
  reset(): void {
    this.near = false;
    this.wait = 0;
  }
}
