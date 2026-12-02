import type { PortName } from "./catalogue";
import type { Port, TrackNetwork } from "./network";

/** Turnout settings by placed item uid; missing means straight. */
export type TurnoutState = ReadonlyMap<number, "straight" | "branch">;

/** Exit port when entering a piece through `entry`, given current turnout settings. */
export function exitName(entry: Port, turnouts: TurnoutState): PortName {
  switch (entry.name) {
    case "a":
      return "b";
    case "b":
      return "a";
    case "common":
      return turnouts.get(entry.track.item.uid) ?? "straight";
    case "straight":
    case "branch":
      return "common";
  }
}

export interface RouteStep {
  readonly entry: Port;
  readonly exit: Port;
}

export interface Route {
  readonly steps: readonly RouteStep[];
  readonly closed: boolean;
  readonly length: number;
}

function trace(network: TrackNetwork, first: Port, turnouts: TurnoutState): Route {
  const visited = new Set<Port>();
  const steps: RouteStep[] = [];
  let length = 0;
  let entry: Port | undefined = first;
  while (entry && !visited.has(entry)) {
    visited.add(entry);
    const exit = network.portOf(entry.track, exitName(entry, turnouts));
    steps.push({ entry, exit });
    length += stepLength(entry, exit);
    entry = network.neighbour(exit);
  }
  return { steps, closed: entry === first, length };
}

function stepLength(entry: Port, exit: Port): number {
  // Straight links: endpoint distance; quarter circles: radius·π/2 where radius = |Δx| = |Δy|.
  const dx = Math.abs(exit.position[0] - entry.position[0]);
  const dy = Math.abs(exit.position[1] - entry.position[1]);
  const curved = entry.outward[0] * exit.outward[0] + entry.outward[1] * exit.outward[1] > -0.5;
  return curved ? (Math.max(dx, dy) * Math.PI) / 2 : Math.hypot(dx, dy);
}

/**
 * Route used when entering Drive: the first closed loop found in placement order, otherwise the
 * longest open route traced from a free end (ties: first in placement order). Null when the
 * board has no track.
 */
export function selectRoute(network: TrackNetwork, turnouts: TurnoutState): Route | null {
  for (const port of network.ports) {
    const route = trace(network, port, turnouts);
    if (route.closed) return route;
  }
  let longest: Route | null = null;
  for (const port of network.ports) {
    if (network.neighbour(port)) continue;
    const route = trace(network, port, turnouts);
    if (!longest || route.length > longest.length + 1e-9) longest = route;
  }
  const first = network.ports[0];
  return longest ?? (first ? trace(network, first, turnouts) : null);
}
