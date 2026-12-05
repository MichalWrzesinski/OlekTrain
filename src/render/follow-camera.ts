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
} as const;

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/**
 * Jedź camera rig, kept free of Three.js so it can be tested on its own. While the train runs
 * the camera zooms in on the consist and follows it; at rest it returns to the whole board.
 * Only the aim point and the distance change: the viewing angle stays the prototype's, so
 * screen directions (and the screen-relative arrows) keep their meaning.
 */
export class FollowCamera {
  private blend = 0;
  private focus: BoardPoint | null = null;

  constructor(private readonly overview: BoardPoint) {}

  /**
   * Advance by `seconds`. `train` is the consist centre (null without a train); `follow` asks
   * for the close-up. Returns true while the camera still has to move without the train moving.
   */
  update(seconds: number, train: BoardPoint | null, follow: boolean): boolean {
    if (train) {
      if (!this.focus || this.blend === 0) {
        this.focus = { ...train };
      } else {
        const k = 1 - Math.exp(-Math.max(0, seconds) / FOLLOW.lagSeconds);
        this.focus = {
          x: this.focus.x + (train.x - this.focus.x) * k,
          y: this.focus.y + (train.y - this.focus.y) * k,
        };
      }
    }
    const goal = follow && this.focus ? 1 : 0;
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

  /** Jump back to the overview (mode changes). */
  reset(): void {
    this.blend = 0;
    this.focus = null;
  }
}

/** Centre of the consist from its car poses; null without cars. */
export function consistCentre(poses: readonly BoardPoint[]): BoardPoint | null {
  if (poses.length === 0) return null;
  const sum = poses.reduce((total, pose) => ({ x: total.x + pose.x, y: total.y + pose.y }), {
    x: 0,
    y: 0,
  });
  return { x: sum.x / poses.length, y: sum.y / poses.length };
}
