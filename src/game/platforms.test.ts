import { describe, expect, it } from "vitest";
import { layoutFrom } from "./board";
import { stationEdges } from "./platforms";

const edgesOf = (entries: Parameters<typeof layoutFrom>[0]) => {
  const layout = layoutFrom(entries);
  const station = layout.items.find((item) => item.defId.startsWith("station"));
  if (!station) throw new Error("station expected");
  return [...(stationEdges(layout).get(station.uid) ?? [])].sort();
};

describe("platform safety lines (OT-05)", () => {
  it("shows no line without an adjoining track", () => {
    expect(edgesOf([["station-h", 5, 5]])).toEqual([]);
  });

  it("marks north, south and both for a horizontal platform", () => {
    expect(
      edgesOf([
        ["station-h", 5, 5],
        ["straight-h", 5, 4],
      ]),
    ).toEqual(["north"]);
    expect(
      edgesOf([
        ["station-h", 5, 5],
        ["straight-h", 6, 6],
      ]),
    ).toEqual(["south"]);
    expect(
      edgesOf([
        ["station-h", 5, 5],
        ["straight-h", 4, 4],
        ["straight-h", 6, 6],
      ]),
    ).toEqual(["north", "south"]);
  });

  it("marks east and west for a vertical platform", () => {
    expect(
      edgesOf([
        ["station-v", 5, 2],
        ["straight-v", 6, 3],
      ]),
    ).toEqual(["east"]);
    expect(
      edgesOf([
        ["station-v", 5, 2],
        ["straight-v", 4, 2],
      ]),
    ).toEqual(["west"]);
  });

  it("marks both edges of a vertical platform and ignores perpendicular track beside it", () => {
    expect(
      edgesOf([
        ["station-v", 5, 2],
        ["straight-v", 4, 2],
        ["straight-v", 6, 3],
      ]),
    ).toEqual(["east", "west"]);
    expect(
      edgesOf([
        ["station-v", 5, 2],
        ["straight-h", 6, 3],
      ]),
    ).toEqual([]);
  });

  it("ignores perpendicular track and track separated by an empty row", () => {
    expect(
      edgesOf([
        ["station-h", 5, 5],
        ["straight-v", 6, 3],
      ]),
    ).toEqual([]);
    expect(
      edgesOf([
        ["station-h", 5, 5],
        ["straight-h", 5, 3],
      ]),
    ).toEqual([]);
    expect(
      edgesOf([
        ["station-v", 5, 2],
        ["straight-v", 7, 2],
      ]),
    ).toEqual([]);
  });

  it("uses the curve geometry: a curve end turning away from the platform does not count", () => {
    // curve-es at (3,2) has centre (5,4): its horizontal end runs at y 2.5 (an empty row above
    // the station) and the part reaching row 3 is nearly vertical.
    expect(
      edgesOf([
        ["station-h", 4, 4],
        ["curve-es", 3, 2],
      ]),
    ).toEqual([]);
    // A straight continuing from it along row 3 does count.
    expect(
      edgesOf([
        ["station-h", 4, 4],
        ["curve-es", 3, 2],
        ["straight-h", 5, 3],
      ]),
    ).toEqual(["north"]);
  });
});
