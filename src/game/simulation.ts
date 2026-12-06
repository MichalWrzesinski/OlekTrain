import type { Layout } from "./board";
import type { PortName } from "./catalogue";
import { offsetFrame, type Frame, type Section, type Vec2 } from "./geometry";
import { buildNetwork, traversal, type Port, type TrackNetwork } from "./network";
import { exitName, selectRoute, type Route } from "./route";

/** Board units per second. */
export const SPEED = 1.35;
/** Distance between consecutive car centres along the track. */
export const CAR_SPACING = 0.49;
export const LOCOMOTIVE_LENGTH = 0.46;
/** Integration sub-step. */
export const MAX_STEP = 0.04;
/** Longest frame gap simulated; longer gaps (stalls, background, resume) are capped. */
export const MAX_FRAME = 0.1;

/** Screen projection of a board point, used to make arrows screen-relative. */
export type Projector = (x: number, y: number) => Vec2;

/** -1 = left (or up on near-vertical track), 1 = right (or down). */
export type ScreenDirection = -1 | 1;

export type TurnoutSetting = "straight" | "branch";

/** How far ahead (board units) a facing turnout lights the turnout buttons. */
export const TURNOUT_LOOKAHEAD = 3.5;

/**
 * The next turnout ahead of the locomotive that the train will enter from its common port, so
 * the player can choose the way. `left` and `right` are the settings that lead to the driver's
 * left and right (the other way trails in and is never offered).
 */
export interface UpcomingTurnout {
  readonly uid: number;
  /** Distance from the locomotive centre to the turnout's common port. */
  readonly distance: number;
  readonly left: TurnoutSetting;
  readonly right: TurnoutSetting;
  readonly setting: TurnoutSetting;
}

interface Span {
  readonly entry: Port;
  readonly exit: Port;
  readonly section: Section;
  readonly start: number;
  readonly end: number;
}

export interface CarPose {
  readonly x: number;
  readonly y: number;
  /** Unit tangent pointing in the direction of travel. */
  readonly tx: number;
  readonly ty: number;
}

export type DriveEvent =
  | { readonly kind: "turnout-aligned"; readonly uid: number; readonly setting: TurnoutSetting }
  | { readonly kind: "end-of-track" };

export interface DriveLamps {
  readonly running: boolean;
  readonly locked: boolean;
  readonly selected: ScreenDirection;
}

/**
 * Deterministic drive simulation over a fixed layout. Time is injected through `advance`;
 * nothing here reads clocks, randomness, Three.js or the DOM.
 */
export class DriveSession {
  readonly turnouts = new Map<number, TurnoutSetting>();
  private trail: Span[];
  private position: number;
  private direction: 1 | -1;
  private choice: ScreenDirection;
  private running = false;
  private locked = false;
  private readonly events: DriveEvent[] = [];

  private constructor(
    readonly network: TrackNetwork,
    readonly route: Route,
    readonly cars: number,
    private readonly project: Projector,
    choice: ScreenDirection,
  ) {
    this.choice = choice;
    const { span, direction, position } = this.startingTrack();
    this.trail = [span];
    this.direction = direction;
    this.position = position;
    this.followHeading();
    const { entry, exit } = span;
    if (entry.name === "common" || exit.name === "common") {
      const leg = entry.name === "common" ? exit.name : entry.name;
      this.turnouts.set(entry.track.item.uid, leg === "branch" ? "branch" : "straight");
    }
  }

  /** Null when the board has no track (driving disabled). */
  static create(
    layout: Layout,
    options: { cars: number; project: Projector; choice?: ScreenDirection },
  ): DriveSession | null {
    const network = buildNetwork(layout);
    const route = selectRoute(network, new Map());
    if (!route) return null;
    return new DriveSession(network, route, options.cars, options.project, options.choice ?? 1);
  }

  get lamps(): DriveLamps {
    return { running: this.running, locked: this.locked, selected: this.choice };
  }

  /** Events since the previous call (for announcements). */
  drainEvents(): DriveEvent[] {
    return this.events.splice(0);
  }

  setTurnout(uid: number, setting: TurnoutSetting): void {
    this.turnouts.set(uid, setting);
  }

  turnoutSetting(uid: number): TurnoutSetting {
    return this.turnouts.get(uid) ?? "straight";
  }

  /**
   * The facing turnout ahead within `lookahead`, in the current direction of travel (also at
   * rest), or null. Pieces already under the train are never offered: their way is set.
   */
  upcomingTurnout(lookahead = TURNOUT_LOOKAHEAD): UpcomingTurnout | null {
    if (this.locked) return null;
    const forward = this.direction > 0;
    const boundary = forward ? this.trail.at(-1) : this.trail[0];
    if (!boundary) return null;
    let distance = forward ? boundary.end - this.position : this.position - boundary.start;
    let port = forward ? boundary.exit : boundary.entry;
    // Bounded walk: a closed loop with no facing turnout must not spin forever.
    for (let step = 0; step < 64 && distance <= lookahead; step++) {
      const entry = this.network.neighbour(port);
      if (!entry) return null;
      if (entry.name === "common") {
        const uid = entry.track.item.uid;
        // Board y grows down, so a positive cross product turns to the driver's right.
        const heading = traversal(entry.track, "common", "straight").sample(0);
        const away = traversal(entry.track, "common", "branch").sample(1);
        const branchRight = heading.tx * away.ty - heading.ty * away.tx > 0;
        return {
          uid,
          distance,
          left: branchRight ? "straight" : "branch",
          right: branchRight ? "branch" : "straight",
          setting: this.turnoutSetting(uid),
        };
      }
      const exit = this.network.portOf(entry.track, exitName(entry, this.turnouts));
      distance += traversal(entry.track, entry.name, exit.name).length;
      port = exit;
    }
    return null;
  }

  /**
   * Arrow lamp. The lit lamp is the sense of travel chosen when the train set off (owner change
   * 2026-12-06, TASK-056): it stays lit round loops even when the train heads the other way on
   * screen. The other lamp reverses the train, the lit one keeps it; either starts it at rest.
   */
  pressArrow(choice: ScreenDirection): void {
    if (this.locked) return;
    if (choice !== this.choice) {
      // Keep the consist on the same stretch of track; the locomotive leads the new direction.
      const span = (this.cars - 1) * CAR_SPACING;
      this.position -= span * this.direction;
      this.direction = this.direction > 0 ? -1 : 1;
      this.trimTrail();
      this.choice = choice;
    }
    this.running = true;
  }

  /** GO lamp: stops while moving, starts in the selected direction at rest. */
  pressGo(): void {
    if (this.locked) return;
    this.running = !this.running;
  }

  stop(): void {
    this.running = false;
  }

  /** Advance by `seconds` of active play time. */
  advance(seconds: number): void {
    if (!this.running || this.locked || seconds <= 0) return;
    let remaining = Math.min(seconds, MAX_FRAME);
    while (remaining > 0) {
      const step = Math.min(remaining, MAX_STEP);
      remaining -= step;
      this.position += step * SPEED * this.direction;
      if (this.extendTrail()) {
        this.running = false;
        this.locked = true;
        this.events.push({ kind: "end-of-track" });
        return;
      }
      this.trimTrail();
    }
  }

  /** Car poses, locomotive first, oriented in the direction of travel. */
  poses(): CarPose[] {
    return Array.from({ length: this.cars }, (_, index) => {
      const distance = this.position - index * CAR_SPACING * this.direction;
      const [x, y] = this.pointAt(this.trail, distance);
      const front = this.pointAt(this.trail, distance + 0.14 * this.direction);
      const rear = this.pointAt(this.trail, distance - 0.14 * this.direction);
      const dx = front[0] - rear[0];
      const dy = front[1] - rear[1];
      const length = Math.hypot(dx, dy) || 1;
      return { x, y, tx: dx / length, ty: dy / length };
    });
  }

  /** Returns true when the locomotive has run one length past an open end. */
  private extendTrail(): boolean {
    const forward = this.direction > 0;
    for (;;) {
      const boundary = forward ? this.trail.at(-1) : this.trail[0];
      if (!boundary) return false;
      const crossed = forward ? this.position >= boundary.end : this.position <= boundary.start;
      if (!crossed) return false;
      const approaching = this.network.neighbour(forward ? boundary.exit : boundary.entry);
      if (!approaching) {
        const limit = forward
          ? boundary.end + LOCOMOTIVE_LENGTH / 2
          : boundary.start - LOCOMOTIVE_LENGTH / 2;
        if ((this.position - limit) * this.direction < 0) return false;
        this.position = limit;
        return true;
      }
      const leaving = this.exitOf(approaching);
      if (forward) {
        this.trail.push(this.span(approaching, leaving, boundary.end));
      } else {
        const section = traversal(leaving.track, leaving.name, approaching.name);
        this.trail.unshift(this.span(leaving, approaching, boundary.start - section.length));
      }
    }
  }

  /** Exit port when the locomotive enters a piece; trailing turnouts align to the train. */
  private exitOf(entry: Port): Port {
    const uid = entry.track.item.uid;
    if (entry.name === "straight" || entry.name === "branch") {
      if (this.turnoutSetting(uid) !== entry.name) {
        this.turnouts.set(uid, entry.name);
        this.events.push({ kind: "turnout-aligned", uid, setting: entry.name });
      }
    }
    const name: PortName = exitName(entry, this.turnouts);
    return this.network.portOf(entry.track, name);
  }

  private span(entry: Port, exit: Port, start: number): Span {
    const section = traversal(entry.track, entry.name, exit.name);
    return { entry, exit, section, start, end: start + section.length };
  }

  private trimTrail(): void {
    const tail = this.position - (this.cars - 1) * CAR_SPACING * this.direction;
    const low = Math.min(tail, this.position);
    const high = Math.max(tail, this.position);
    while (this.trail.length > 1 && (this.trail[0]?.end ?? Infinity) < low) this.trail.shift();
    while (this.trail.length > 1 && (this.trail.at(-1)?.start ?? -Infinity) > high) {
      this.trail.pop();
    }
  }

  private pointAt(spans: readonly Span[], distance: number): Vec2 {
    const first = spans[0];
    const last = spans.at(-1);
    if (!first || !last) throw new Error("Empty trail");
    const bounded = Math.max(first.start, Math.min(distance, last.end));
    const span = spans.find(({ end }) => bounded < end) ?? last;
    const frame: Frame = span.section.sample((bounded - span.start) / span.section.length);
    // Beyond an open end the consist continues along the final tangent.
    return offsetFrame(frame, 0, distance - bounded);
  }

  /**
   * Light the lamp of the way the locomotive heads on screen when it sets off. On steep track
   * (more vertical than horizontal on screen) it keeps the lamp passed in (the last one lit).
   */
  private followHeading(): void {
    const [bx, by] = this.project(
      ...this.pointAt(this.trail, this.position - 0.24 * this.direction),
    );
    const [ax, ay] = this.project(...this.pointAt(this.trail, this.position));
    const dx = ax - bx;
    if (Math.abs(dx) > Math.abs(ay - by)) this.choice = dx < 0 ? -1 : 1;
  }

  /** Sign of screen motion when travelling forward along the trail at `distance`. */
  private screenAxis(spans: readonly Span[], distance: number): 1 | -1 {
    const [bx, by] = this.project(...this.pointAt(spans, distance - 0.12));
    const [ax, ay] = this.project(...this.pointAt(spans, distance + 0.12));
    const dx = ax - bx;
    const dy = ay - by;
    // Near-vertical track uses screen down as "right" instead of tiny convergence differences.
    const sign = Math.sign(Math.abs(dx) >= 0.2 * Math.abs(dy) ? dx : dy);
    return sign < 0 ? -1 : 1;
  }

  private startingTrack(): { span: Span; direction: 1 | -1; position: number } {
    const spans: Span[] = [];
    let length = 0;
    for (const step of this.route.steps) {
      const span = this.span(step.entry, step.exit, length);
      spans.push(span);
      length = span.end;
    }
    const offset = (this.cars - 1) * CAR_SPACING + 0.21;
    const begin = (span: Span, direction: 1 | -1) => ({
      span,
      direction,
      position: direction > 0 ? span.start + offset : span.end - offset,
    });
    const directionFor = (span: Span) =>
      (this.choice * this.screenAxis([span], (span.start + span.end) / 2)) as 1 | -1;
    const first = spans[0];
    const last = spans.at(-1);
    if (!first || !last) throw new Error("Empty route");
    if (this.route.closed) {
      const span =
        spans.find(({ section }) => {
          const { tx, ty } = section.sample(0.5);
          return Math.abs(tx) > 0.98 && Math.abs(ty) < 0.1;
        }) ?? first;
      return begin(span, directionFor(span));
    }
    if (directionFor(first) > 0) return begin(first, 1);
    if (directionFor(last) < 0) return begin(last, -1);
    return begin(first, -1);
  }
}
