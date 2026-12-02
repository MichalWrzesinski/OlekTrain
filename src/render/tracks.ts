import * as THREE from "three";
import type { Layout } from "../game/board";
import { offsetFrame, type Frame, type Section } from "../game/geometry";
import { linkSection, placedTracks } from "../game/network";

/** Fixed track dimensions in board units (prototype `trackDimensions`). */
export const TRACK = {
  gauge: 0.24,
  railWidth: 0.065,
  railHeight: 0.045,
  sleeperWidth: 0.47,
  sleeperLength: 0.105,
  sleeperHeight: 0.03,
  sleeperSpacing: 0.23,
} as const;

class GeometryBuilder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];

  /** Adds a quad; faces never point downwards, so a downward winding is reversed. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void {
    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(d, a))
      .normalize();
    const order = normal.y < -1e-3 ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    if (normal.y < -1e-3) normal.negate();
    for (const v of order) {
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(normal.x, normal.y, normal.z);
    }
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    return geometry;
  }
}

const at = ([x, z]: readonly [number, number], y: number) => new THREE.Vector3(x, y, z);

/** Box aligned to the frame: `across` and `along` half sizes, from y0 to y1. */
function frameBox(
  out: GeometryBuilder,
  frame: Frame,
  halfAcross: number,
  halfAlong: number,
  y0: number,
  y1: number,
) {
  const corners = [
    offsetFrame(frame, -halfAcross, -halfAlong),
    offsetFrame(frame, halfAcross, -halfAlong),
    offsetFrame(frame, halfAcross, halfAlong),
    offsetFrame(frame, -halfAcross, halfAlong),
  ];
  const top = corners.map((c) => at(c, y1));
  const bottom = corners.map((c) => at(c, y0));
  const [t0, t1, t2, t3] = top as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  out.quad(t0, t3, t2, t1);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const [a, b, c, d] = [bottom[i], bottom[j], top[j], top[i]] as THREE.Vector3[];
    if (a && b && c && d) out.quad(a, b, c, d);
  }
}

function rail(out: GeometryBuilder, section: Section, centre: number, y0: number, y1: number) {
  const steps = Math.max(2, Math.ceil(section.length / 0.06));
  const half = TRACK.railWidth / 2;
  let previous: { l: [number, number]; r: [number, number] } | null = null;
  for (let i = 0; i <= steps; i++) {
    const frame = section.sample(i / steps);
    const current = {
      l: offsetFrame(frame, centre - half) as [number, number],
      r: offsetFrame(frame, centre + half) as [number, number],
    };
    if (previous) {
      out.quad(at(previous.l, y1), at(current.l, y1), at(current.r, y1), at(previous.r, y1));
      out.quad(at(previous.l, y0), at(current.l, y0), at(current.l, y1), at(previous.l, y1));
      out.quad(at(previous.r, y1), at(current.r, y1), at(current.r, y0), at(previous.r, y0));
    }
    previous = current;
  }
}

function sleepers(out: GeometryBuilder, section: Section, skip: (frame: Frame) => boolean) {
  const count = Math.max(1, Math.round(section.length / TRACK.sleeperSpacing));
  for (let i = 0; i < count; i++) {
    const frame = section.sample((i + 0.5) / count);
    if (skip(frame)) continue;
    frameBox(
      out,
      frame,
      TRACK.sleeperWidth / 2,
      TRACK.sleeperLength / 2,
      0.002,
      TRACK.sleeperHeight,
    );
  }
}

const sleeperMaterial = new THREE.MeshStandardMaterial({
  color: 0x8a5428,
  roughness: 0.9,
  side: THREE.DoubleSide,
});
const railMaterial = new THREE.MeshStandardMaterial({
  color: 0xc9ccc4,
  roughness: 0.35,
  metalness: 0.6,
  side: THREE.DoubleSide,
});

/** Rails and individual sleepers for every placed piece, in world units (x, z = board x, y). */
export function createTrackMeshes(layout: Layout): THREE.Group {
  const sleeperGeometry = new GeometryBuilder();
  const railGeometry = new GeometryBuilder();
  for (const track of placedTracks(layout)) {
    const sections = track.def.links.map((link) => linkSection(track, link));
    const [main] = sections;
    if (!main) continue;
    const origin = main.sample(0);
    sections.forEach((section, index) => {
      // On a turnout, the branch skips sleepers already laid under the straight leg.
      const skip =
        index === 0
          ? () => false
          : ({ x, y }: Frame) =>
              Math.abs((x - origin.x) * origin.ty - (y - origin.y) * origin.tx) < 0.22;
      sleepers(sleeperGeometry, section, skip);
      for (const centre of [-TRACK.gauge / 2, TRACK.gauge / 2]) {
        rail(
          railGeometry,
          section,
          centre,
          TRACK.sleeperHeight,
          TRACK.sleeperHeight + TRACK.railHeight,
        );
      }
    });
  }
  const group = new THREE.Group();
  group.name = "tracks";
  group.add(new THREE.Mesh(sleeperGeometry.build(), sleeperMaterial));
  group.add(new THREE.Mesh(railGeometry.build(), railMaterial));
  return group;
}
