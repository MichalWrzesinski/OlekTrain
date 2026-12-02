/** Board-space geometry. One unit is one board cell; x grows right, y grows down (toward the viewer). */

export type Vec2 = readonly [number, number];

/** A point on a track centre line with its unit tangent in the direction of travel. */
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly tx: number;
  readonly ty: number;
}

/** A parametrised track centre line from t = 0 to t = 1. */
export interface Section {
  readonly length: number;
  sample(t: number): Frame;
}

export const EPSILON = 1e-6;

export function add(a: Vec2, b: Vec2): Vec2 {
  return [a[0] + b[0], a[1] + b[1]];
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return [a[0] - b[0], a[1] - b[1]];
}

export function nearlyEqual(a: Vec2, b: Vec2, epsilon = EPSILON): boolean {
  return Math.abs(a[0] - b[0]) < epsilon && Math.abs(a[1] - b[1]) < epsilon;
}

/** Stable key for a point on the half-cell port lattice. */
export function latticeKey([x, y]: Vec2): string {
  return `${Math.round(x * 2)},${Math.round(y * 2)}`;
}

export function straightSection(origin: Vec2, from: Vec2, to: Vec2): Section {
  const [dx, dy] = sub(to, from);
  const length = Math.hypot(dx, dy);
  const tx = dx / length;
  const ty = dy / length;
  return {
    length,
    sample: (t) => ({ x: origin[0] + from[0] + dx * t, y: origin[1] + from[1] + dy * t, tx, ty }),
  };
}

/**
 * Quarter circle from `from` to `to`. `corner` is the intersection of the end tangents; the
 * circle centre is the opposite corner of the square spanned by the two ends.
 */
export function quarterSection(origin: Vec2, from: Vec2, to: Vec2, corner: Vec2): Section {
  const centre: Vec2 = [from[0] + to[0] - corner[0], from[1] + to[1] - corner[1]];
  const [ax, ay] = sub(from, centre);
  const [bx, by] = sub(to, centre);
  const radius = Math.hypot(ax, ay);
  return {
    length: (radius * Math.PI) / 2,
    sample(t) {
      const angle = (t * Math.PI) / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return {
        x: origin[0] + centre[0] + ax * cos + bx * sin,
        y: origin[1] + centre[1] + ay * cos + by * sin,
        tx: (-ax * sin + bx * cos) / radius,
        ty: (-ay * sin + by * cos) / radius,
      };
    },
  };
}

/** Offset a frame sideways (`across`, positive to the right of travel) and along its tangent. */
export function offsetFrame(frame: Frame, across: number, along = 0): Vec2 {
  return [
    frame.x - across * frame.ty + along * frame.tx,
    frame.y + across * frame.tx + along * frame.ty,
  ];
}

export function reverseSection(section: Section): Section {
  return {
    length: section.length,
    sample(t) {
      const frame = section.sample(1 - t);
      return { x: frame.x, y: frame.y, tx: -frame.tx, ty: -frame.ty };
    },
  };
}
