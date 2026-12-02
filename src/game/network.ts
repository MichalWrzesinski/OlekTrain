import type { PlacedItem, Layout } from "./board";
import { definition, type PortName, type TrackDefinition, type TrackLink } from "./catalogue";
import {
  latticeKey,
  nearlyEqual,
  quarterSection,
  reverseSection,
  straightSection,
  type Section,
  type Vec2,
} from "./geometry";

export interface PlacedTrack {
  readonly item: PlacedItem;
  readonly def: TrackDefinition;
}

/** One end of a placed piece. */
export interface Port {
  readonly track: PlacedTrack;
  readonly name: PortName;
  /** World position in board units. */
  readonly position: Vec2;
  /** Unit tangent pointing out of the piece. */
  readonly outward: Vec2;
}

export interface TrackNetwork {
  readonly tracks: readonly PlacedTrack[];
  readonly ports: readonly Port[];
  portOf(track: PlacedTrack, name: PortName): Port;
  /** The port of a neighbouring piece joined to this one, if any. */
  neighbour(port: Port): Port | undefined;
}

export function placedTracks(layout: Layout): PlacedTrack[] {
  const tracks: PlacedTrack[] = [];
  for (const item of layout.items) {
    const def = definition(item.defId);
    if (def.category === "track") tracks.push({ item, def });
  }
  return tracks;
}

/** Centre line of a link inside a placed piece, oriented from `link.from` to `link.to`. */
export function linkSection(track: PlacedTrack, link: TrackLink): Section {
  const origin: Vec2 = [track.item.x, track.item.y];
  const from = portPosition(track.def, link.from);
  const to = portPosition(track.def, link.to);
  return link.corner
    ? quarterSection(origin, from, to, link.corner)
    : straightSection(origin, from, to);
}

/** Section travelled from port `entry` to port `exit` of the same piece. */
export function traversal(track: PlacedTrack, entry: PortName, exit: PortName): Section {
  const link = track.def.links.find(
    (candidate) =>
      (candidate.from === entry && candidate.to === exit) ||
      (candidate.from === exit && candidate.to === entry),
  );
  if (!link) throw new Error(`No link ${entry}→${exit} in ${track.def.id}`);
  const section = linkSection(track, link);
  return link.from === entry ? section : reverseSection(section);
}

function portPosition(def: TrackDefinition, name: PortName): Vec2 {
  const position = def.ports[name];
  if (!position) throw new Error(`Port ${name} missing in ${def.id}`);
  return position;
}

function outwardTangent(track: PlacedTrack, name: PortName): Vec2 {
  const link = track.def.links.find(
    (candidate) => candidate.from === name || candidate.to === name,
  );
  if (!link) throw new Error(`Port ${name} has no link in ${track.def.id}`);
  const section = linkSection(track, link);
  if (link.from === name) {
    const frame = section.sample(0);
    return [-frame.tx, -frame.ty];
  }
  const frame = section.sample(1);
  return [frame.tx, frame.ty];
}

/**
 * Two ports connect when their world endpoints coincide and their outward tangents are
 * opposite (the rails continue smoothly). A point shared by more than two ports does not
 * connect anything.
 */
export function buildNetwork(layout: Layout): TrackNetwork {
  const tracks = placedTracks(layout);
  const ports: Port[] = [];
  const byTrack = new Map<PlacedTrack, Map<PortName, Port>>();
  const groups = new Map<string, Port[]>();
  for (const track of tracks) {
    const own = new Map<PortName, Port>();
    for (const name of Object.keys(track.def.ports) as PortName[]) {
      const local = portPosition(track.def, name);
      const port: Port = {
        track,
        name,
        position: [track.item.x + local[0], track.item.y + local[1]],
        outward: outwardTangent(track, name),
      };
      own.set(name, port);
      ports.push(port);
      const key = latticeKey(port.position);
      const group = groups.get(key);
      if (group) group.push(port);
      else groups.set(key, [port]);
    }
    byTrack.set(track, own);
  }

  const paired = new Map<Port, Port>();
  for (const group of groups.values()) {
    if (group.length !== 2) continue;
    const [a, b] = group as [Port, Port];
    const opposite = nearlyEqual(a.outward, [-b.outward[0], -b.outward[1]], 1e-3);
    if (!opposite || !nearlyEqual(a.position, b.position, 1e-3)) continue;
    paired.set(a, b);
    paired.set(b, a);
  }

  return {
    tracks,
    ports,
    portOf(track, name) {
      const port = byTrack.get(track)?.get(name);
      if (!port) throw new Error(`Port ${name} missing in placed ${track.def.id}`);
      return port;
    },
    neighbour: (port) => paired.get(port),
  };
}
