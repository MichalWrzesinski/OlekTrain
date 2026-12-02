import { footprint, type Layout, type PlacedItem } from "./board";
import { definition } from "./catalogue";
import type { Frame } from "./geometry";
import { linkSection, placedTracks } from "./network";

export type PlatformEdge = "north" | "south" | "east" | "west";

/** Rail centre-line samples of every link of every placed piece (both turnout legs). */
export function sampleTracks(layout: Layout, spacing = 0.13): Frame[] {
  return placedTracks(layout).flatMap((track) =>
    track.def.links.flatMap((link) => {
      const section = linkSection(track, link);
      const steps = Math.ceil(section.length / spacing);
      return Array.from({ length: steps + 1 }, (_, i) => section.sample(i / steps));
    }),
  );
}

/**
 * Long platform edges of a station that have a track running alongside within the adjacent
 * row or column (OT-05). Horizontal stations use north/south, vertical ones east/west. The
 * evidence is rail geometry: perpendicular track or track one empty row away does not count.
 */
export function platformEdges(item: PlacedItem, samples: readonly Frame[]): Set<PlatformEdge> {
  const box = footprint(item);
  const vertical = box.h > box.w;
  const [near, far]: [PlatformEdge, PlatformEdge] = vertical
    ? ["east", "west"]
    : ["north", "south"];
  const edges = new Set<PlatformEdge>();
  for (const { x, y, tx, ty } of samples) {
    const along = vertical ? y - box.y : x - box.x;
    const across = vertical ? box.x + 1 - x : y - box.y;
    const tangent = vertical ? ty : tx;
    if (along < 0.12 || along > 2.88 || Math.abs(tangent) < 0.75) continue;
    if (across >= -0.88 && across < 0) edges.add(near);
    if (across > 1 && across <= 1.88) edges.add(far);
  }
  return edges;
}

/** Edges for every station in the layout, keyed by placed uid. */
export function stationEdges(layout: Layout): Map<number, Set<PlatformEdge>> {
  const stations = layout.items.filter((item) => {
    const def = definition(item.defId);
    return def.category === "scenery" && def.kind === "station";
  });
  const result = new Map<number, Set<PlatformEdge>>();
  if (stations.length === 0) return result;
  const samples = sampleTracks(layout);
  for (const station of stations) result.set(station.uid, platformEdges(station, samples));
  return result;
}
