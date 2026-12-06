/** A point on the board plane (board x, board y = world x, world z). */
export interface BoardPoint {
  x: number;
  y: number;
}

/** Follow-camera tuning: how close the close-up is and how fast the camera moves. */
export const FOLLOW = {
  /** Close-up distance as a share of the overview distance (same angle, ~5.3× closer). */
  closeUp: 0.189,
  /** Seconds for a full zoom in or out. */
  zoomSeconds: 0.9,
  /** Time constant of the lag behind the train, so speed changes and turns stay smooth. */
  lagSeconds: 0.3,
  /** Time constant of the locomotive's velocity estimate (steadies the lead compensation). */
  velocitySeconds: 0.15,
  /**
   * The aim never strays further than this from the locomotive (board units), so the locomotive
   * stays near the middle of the close-up even when it reverses or turns sharply.
   */
  maxOffset: 0.35,
} as const;

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/**
 * Jedź camera rig, kept free of Three.js so it can be tested on its own. While the train runs
 * the camera zooms in on the locomotive and follows it; when it stops the view stays as it was
 * (owner change 2026-12-06, like Cała mapa and Z lokomotywy), and only a mode change or Buduj
 * brings back the whole board.
 * Only the aim point and the distance change: the viewing angle stays the prototype's, so
 * screen directions (and the screen-relative arrows) keep their meaning.
 *
 * The locomotive is the subject (owner change 2026-12-05): the aim point is the middle of the
 * screen and follows the locomotive, with the smoothing lag compensated by leading along its
 * velocity, so the locomotive stays in the middle and the half of the screen ahead of it shows
 * where it is going, whichever way it runs (also down the board, towards the viewer).
 */
export class FollowCamera {
  private blend = 0;
  private focus: BoardPoint | null = null;
  private last: BoardPoint | null = null;
  private velocity: BoardPoint = { x: 0, y: 0 };
  /** After a hold: glide to the locomotive (which may have moved, e.g. reversed) before clamping. */
  private catchingUp = false;

  constructor(private readonly overview: BoardPoint) {}

  /**
   * Advance by `seconds`. `locomotive` is the locomotive's board position (null without a train);
   * `follow` asks for the close-up; once it has been asked for, the camera holds its view while
   * it is not (the train has stopped), finishing a zoom that was under way. Returns true while
   * the camera still has to move without the train moving.
   */
  update(seconds: number, locomotive: BoardPoint | null, follow: boolean): boolean {
    const dt = Math.max(0, seconds);
    const hold = !follow && this.blend > 0;
    if (hold) {
      // The velocity estimate is stale after a stop; start it afresh when the train runs again.
      this.last = null;
      this.velocity = { x: 0, y: 0 };
      this.catchingUp = true;
    }
    if (locomotive && !hold) {
      if (this.last && dt > 0) {
        const k = 1 - Math.exp(-dt / FOLLOW.velocitySeconds);
        this.velocity = {
          x: this.velocity.x + ((locomotive.x - this.last.x) / dt - this.velocity.x) * k,
          y: this.velocity.y + ((locomotive.y - this.last.y) / dt - this.velocity.y) * k,
        };
      }
      this.last = { ...locomotive };
      if (!this.focus || this.blend === 0) {
        this.focus = { ...locomotive };
      } else {
        // A lagging filter on a point moving at constant velocity trails it by velocity × lag;
        // aiming that far ahead keeps the locomotive itself in the middle.
        const goal = {
          x: locomotive.x + this.velocity.x * FOLLOW.lagSeconds,
          y: locomotive.y + this.velocity.y * FOLLOW.lagSeconds,
        };
        const k = 1 - Math.exp(-dt / FOLLOW.lagSeconds);
        const next = {
          x: this.focus.x + (goal.x - this.focus.x) * k,
          y: this.focus.y + (goal.y - this.focus.y) * k,
        };
        const dx = next.x - locomotive.x;
        const dy = next.y - locomotive.y;
        const away = Math.hypot(dx, dy);
        if (away <= FOLLOW.maxOffset) this.catchingUp = false;
        const scale = away > FOLLOW.maxOffset && !this.catchingUp ? FOLLOW.maxOffset / away : 1;
        this.focus = { x: locomotive.x + dx * scale, y: locomotive.y + dy * scale };
      }
    }
    const goal = (follow || hold) && this.focus ? 1 : 0;
    const step = Math.max(0, seconds) / FOLLOW.zoomSeconds;
    this.blend =
      goal > this.blend ? Math.min(goal, this.blend + step) : Math.max(goal, this.blend - step);
    return this.blend !== goal;
  }

  /** True when the camera is away from the overview (it moves with the train). */
  get engaged(): boolean {
    return this.blend > 0;
  }

  /** Aim point on the board and distance factor (1 = overview, FOLLOW.closeUp = close-up). */
  get view(): { target: BoardPoint; distance: number } {
    const t = smoothstep(this.blend);
    const focus = this.focus ?? this.overview;
    return {
      target: {
        x: this.overview.x + (focus.x - this.overview.x) * t,
        y: this.overview.y + (focus.y - this.overview.y) * t,
      },
      distance: 1 + (FOLLOW.closeUp - 1) * t,
    };
  }

  /** Jump back to the overview (mode changes, Buduj, reduced motion turned on). */
  reset(): void {
    this.blend = 0;
    this.focus = null;
    this.last = null;
    this.velocity = { x: 0, y: 0 };
    this.catchingUp = false;
  }
}
