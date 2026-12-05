/** Locomotive pose on the board: centre (x, y) and unit tangent (tx, ty) pointing forward. */
export interface LocomotivePose {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

/** A world-space point: x = board x, y = height, z = board y. */
export type WorldPoint = readonly [x: number, y: number, z: number];

/** First-person view from just in front of the locomotive, looking ahead along the line. */
export const CAB = {
  /** Eye distance ahead of the locomotive centre (its front is 0.23 ahead). */
  ahead: 0.3,
  /** Eye height above the ground (the rail top is 0.075, the locomotive about 0.33). */
  height: 0.3,
  /** The camera aims at a ground point this far ahead, which tilts the view slightly down. */
  lookAhead: 2.6,
  /** Time constant for turning with the track, so curves and switches feel smooth. */
  headingLagSeconds: 0.08,
} as const;

/**
 * First-person camera rig, kept free of Three.js. The eye rides just in front of the
 * locomotive; the viewing direction follows the track tangent with a short lag. A reversal
 * (the locomotive moves to the other end of the consist) turns the view at once.
 */
export class CabCamera {
  private heading: { x: number; y: number } | null = null;
  private pose: LocomotivePose | null = null;

  /** Advance by `seconds`; returns true while the view is still turning towards the track. */
  update(seconds: number, pose: LocomotivePose | null): boolean {
    this.pose = pose ? { ...pose } : null;
    if (!pose) {
      this.heading = null;
      return false;
    }
    const goal = { x: pose.tx, y: pose.ty };
    const current = this.heading;
    if (!current || current.x * goal.x + current.y * goal.y < 0) {
      this.heading = goal;
      return false;
    }
    const k = 1 - Math.exp(-Math.max(0, seconds) / CAB.headingLagSeconds);
    const x = current.x + (goal.x - current.x) * k;
    const y = current.y + (goal.y - current.y) * k;
    const length = Math.hypot(x, y) || 1;
    this.heading = { x: x / length, y: y / length };
    return Math.hypot(this.heading.x - goal.x, this.heading.y - goal.y) > 1e-3;
  }

  /** Eye and aim point in world space; null before the first pose. */
  get view(): { eye: WorldPoint; target: WorldPoint } | null {
    const pose = this.pose;
    const heading = this.heading;
    if (!pose || !heading) return null;
    const eyeX = pose.x + pose.tx * CAB.ahead;
    const eyeY = pose.y + pose.ty * CAB.ahead;
    return {
      eye: [eyeX, CAB.height, eyeY],
      target: [eyeX + heading.x * CAB.lookAhead, 0, eyeY + heading.y * CAB.lookAhead],
    };
  }

  reset(): void {
    this.heading = null;
    this.pose = null;
  }
}
