import * as THREE from "three";
import type { LocomotiveId, WagonId } from "../game/catalogue";

/**
 * Rolling-stock models ported from the design prototype's train-models.js (removed before 1.0.0; see git history). Model space follows the
 * prototype: x along the car (front +x), y across, z up, in board units. Vertices map to
 * Three.js local space as (x, z, y) so the car's front is local +X and up is +Y.
 */
type V3 = readonly [number, number, number];

export interface SmokeStyle {
  /** Emitter in model space (x along, y across, z up). */
  readonly source: V3;
  /** Tint over the puff texture (white keeps the sky clouds' colours). */
  readonly color: number;
  /** Cloud puffs per second while moving and at rest. */
  readonly active: number;
  readonly idle: number;
  /** Seconds a puff lives. */
  readonly life: number;
  /** Puff diameter at emission (board units). */
  readonly size: number;
  /** Diameter added per second as the puff billows out. */
  readonly growth: number;
}

class ModelBuilder {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly normals: number[] = [];

  face(vertices: readonly V3[], hex: string): void {
    const points = vertices.map(([x, y, z]) => new THREE.Vector3(x, z, y));
    const [a, b, c] = points;
    if (!a || !b || !c) return;
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (normal.lengthSq() === 0) return;
    normal.normalize();
    // Triangulate in the face plane (profiles may be concave).
    const u = new THREE.Vector3().subVectors(b, a).normalize();
    const v = new THREE.Vector3().crossVectors(normal, u);
    const flat = points.map((p) => {
      const d = new THREE.Vector3().subVectors(p, a);
      return new THREE.Vector2(d.dot(u), d.dot(v));
    });
    const triangles = THREE.ShapeUtils.triangulateShape(flat, []);
    const color = new THREE.Color(hex).convertSRGBToLinear();
    for (const triangle of triangles) {
      // Keep each triangle's winding consistent with the face normal.
      const [i, j, k] = triangle as [number, number, number];
      const [p, q, r] = [points[i], points[j], points[k]] as [
        THREE.Vector3,
        THREE.Vector3,
        THREE.Vector3,
      ];
      const n = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(r, p));
      const ordered = n.dot(normal) >= 0 ? [p, q, r] : [p, r, q];
      for (const point of ordered) {
        this.positions.push(point.x, point.y, point.z);
        this.normals.push(normal.x, normal.y, normal.z);
        this.colors.push(color.r, color.g, color.b);
      }
    }
  }

  prism(profile: readonly (readonly [number, number])[], left: number, right: number, hex: string) {
    const near = profile.map(([x, z]): V3 => [x, left, z]);
    const far = profile.map(([x, z]): V3 => [x, right, z]);
    this.face(near, hex);
    this.face([...far].reverse(), hex);
    near.forEach((point, i) => {
      const next = (i + 1) % near.length;
      const a = near[next];
      const c = far[i];
      const d = far[next];
      if (a && c && d) this.face([a, point, c, d], hex);
    });
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: string) {
    this.prism(
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
      y0,
      y1,
      hex,
    );
  }

  cylinder(axis: 0 | 1 | 2, centre: V3, radius: number, length: number, hex: string, sides = 8) {
    const ring = (offset: number) =>
      Array.from({ length: sides }, (_, i): V3 => {
        const angle = (2 * Math.PI * i) / sides;
        const vertex: [number, number, number] = [...centre];
        vertex[axis] += offset;
        const second = ((axis + 1) % 3) as 0 | 1 | 2;
        const third = ((axis + 2) % 3) as 0 | 1 | 2;
        vertex[second] += radius * Math.cos(angle);
        vertex[third] += radius * Math.sin(angle);
        return vertex;
      });
    const start = ring(-length / 2);
    const end = ring(length / 2);
    this.face([...start].reverse(), hex);
    this.face(end, hex);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const [a, b, c, d] = [start[i], start[next], end[next], end[i]];
      if (a && b && c && d) this.face([a, b, c, d], hex);
    }
  }

  chassis(axles: readonly number[], accent: string, length = 0.394, radius = 0.058) {
    const half = length / 2;
    this.box(-half, half, -0.128, 0.128, 0.069, 0.103, "#272a2c");
    this.box(-half, half, -0.135, 0.135, 0.1, 0.123, accent);
    for (const x of axles) {
      for (const side of [-1, 1]) {
        this.cylinder(1, [x, side * 0.116, radius], radius, 0.033, "#292d2e", 7);
        this.cylinder(1, [x, side * 0.136, radius], radius * 0.57, 0.009, "#929694", 6);
      }
    }
    for (const x of [-half, half])
      this.box(x - 0.012, x + 0.012, -0.025, 0.025, 0.067, 0.092, "#5a5148");
  }

  sideAccent(x0: number, x1: number, width: number, z0: number, z1: number, hex: string) {
    for (const side of [-1, 1]) {
      const y = side * width;
      this.box(x0, x1, y - 0.004, y + 0.004, z0, z1, hex);
    }
  }

  geometry(mirror = false): THREE.BufferGeometry {
    const positions = mirror
      ? this.positions.map((v, i) => (i % 3 === 1 ? v : -v))
      : this.positions;
    const normals = mirror ? this.normals.map((v, i) => (i % 3 === 1 ? v : -v)) : this.normals;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    return geometry;
  }
}

function steam(m: ModelBuilder) {
  m.chassis([-0.143, 0, 0.142], "#a12619", 0.438, 0.064);
  m.box(-0.219, -0.073, -0.129, 0.129, 0.121, 0.309, "#c72d1e");
  m.sideAccent(-0.188, -0.1, 0.13, 0.221, 0.28, "#355d78");
  m.sideAccent(-0.196, -0.092, 0.133, 0.284, 0.292, "#edb64a");
  m.prism(
    [
      [-0.235, 0.302],
      [-0.058, 0.302],
      [-0.073, 0.33],
      [-0.215, 0.33],
    ],
    -0.149,
    0.149,
    "#382b2b",
  );
  m.cylinder(0, [0.053, 0, 0.202], 0.088, 0.255, "#df4027", 12);
  for (const x of [-0.04, 0.08]) m.cylinder(0, [x, 0, 0.202], 0.091, 0.009, "#c79641", 10);
  m.cylinder(0, [0.183, 0, 0.202], 0.081, 0.025, "#403739", 10);
  m.cylinder(0, [0.201, 0, 0.21], 0.039, 0.015, "#eeb04c", 9);
  m.cylinder(0, [0.211, 0, 0.21], 0.025, 0.008, "#fff0a0", 8);
  m.cylinder(2, [0.127, 0, 0.311], 0.028, 0.084, "#413132", 8);
  m.cylinder(2, [0.127, 0, 0.357], 0.041, 0.018, "#a76c3d", 8);
  m.cylinder(2, [0.003, 0, 0.296], 0.033, 0.035, "#e9ab40", 8);
  m.prism(
    [
      [0.149, 0.049],
      [0.23, 0.049],
      [0.185, 0.127],
      [0.15, 0.127],
    ],
    -0.139,
    0.139,
    "#c32d22",
  );
  m.sideAccent(-0.15, 0.16, 0.149, 0.053, 0.071, "#c89948");
}

function electric(m: ModelBuilder) {
  m.chassis([-0.143, 0.143], "#1c4868", 0.417);
  m.prism(
    [
      [-0.219, 0.113],
      [0.23, 0.113],
      [0.225, 0.166],
      [0.147, 0.281],
      [-0.195, 0.281],
      [-0.219, 0.243],
    ],
    -0.131,
    0.131,
    "#287ec3",
  );
  m.prism(
    [
      [-0.182, 0.276],
      [0.14, 0.276],
      [0.118, 0.302],
      [-0.153, 0.302],
    ],
    -0.121,
    0.121,
    "#c3d8df",
  );
  m.sideAccent(-0.2, 0.212, 0.134, 0.143, 0.164, "#dceef6");
  m.sideAccent(-0.158, 0.068, 0.132, 0.216, 0.258, "#23475b");
  for (const x of [-0.126, -0.055, 0.02])
    m.sideAccent(x, x + 0.012, 0.136, 0.216, 0.257, "#6aadc8");
  m.prism(
    [
      [0.156, 0.267],
      [0.212, 0.182],
      [0.196, 0.199],
      [0.148, 0.269],
    ],
    -0.104,
    0.104,
    "#243f54",
  );
  m.box(0.212, 0.227, -0.091, 0.091, 0.13, 0.149, "#f7eac0");
  m.box(-0.09, 0.04, -0.055, 0.055, 0.304, 0.323, "#4e646d");
  m.prism(
    [
      [-0.071, 0.321],
      [-0.056, 0.321],
      [0.017, 0.369],
      [0.002, 0.369],
    ],
    -0.021,
    0.021,
    "#64777b",
  );
  m.prism(
    [
      [-0.069, 0.365],
      [-0.056, 0.365],
      [0.015, 0.321],
      [0.001, 0.321],
    ],
    -0.022,
    0.022,
    "#7f8e93",
  );
  m.box(-0.066, 0.019, -0.101, 0.101, 0.361, 0.372, "#363d40");
}

/** Built facing -x as in the prototype source; mirrored so the long hood leads (+x). */
function diesel(m: ModelBuilder) {
  m.chassis([-0.144, 0.139], "#375129", 0.414);
  m.box(-0.212, 0.221, -0.122, 0.122, 0.119, 0.176, "#688d36");
  m.box(-0.218, 0.076, -0.114, 0.114, 0.174, 0.249, "#64833a");
  m.box(0.078, 0.198, -0.136, 0.136, 0.176, 0.313, "#759344");
  m.box(0.067, 0.206, -0.145, 0.145, 0.307, 0.328, "#3b4e2f");
  m.sideAccent(-0.216, 0.197, 0.139, 0.147, 0.171, "#e3bd51");
  m.sideAccent(0.095, 0.176, 0.137, 0.233, 0.294, "#4e7883");
  m.box(0.197, 0.204, -0.101, 0.101, 0.233, 0.292, "#456b79");
  m.box(0.21, 0.229, -0.089, 0.089, 0.145, 0.169, "#d5c48d");
  for (let i = 0; i < 6; i++) {
    const x = -0.173 + i * 0.031;
    m.sideAccent(x, x + 0.014, 0.116, 0.191, 0.235, "#364a30");
  }
  m.box(-0.093, -0.04, -0.034, 0.034, 0.246, 0.28, "#383c37");
}

/** Painted like the blue electric locomotive (owner request 2026-12-05): blue body, navy
 * underframe, grey roof, a white stripe low on the side and windows in a dark band. */
function passenger(m: ModelBuilder) {
  m.chassis([-0.134, 0.134], "#1c4868");
  m.box(-0.201, 0.201, -0.123, 0.123, 0.119, 0.263, "#287ec3");
  m.prism(
    [
      [-0.206, 0.256],
      [0.206, 0.256],
      [0.189, 0.292],
      [-0.19, 0.292],
    ],
    -0.134,
    0.134,
    "#c3d8df",
  );
  m.sideAccent(-0.199, 0.199, 0.126, 0.143, 0.164, "#dceef6");
  m.sideAccent(-0.17, 0.145, 0.125, 0.184, 0.246, "#23475b");
  for (const x of [-0.16, -0.08, 0, 0.08]) {
    m.sideAccent(x, x + 0.059, 0.128, 0.19, 0.24, "#6aadc8");
    m.sideAccent(x + 0.005, x + 0.05, 0.131, 0.228, 0.237, "#c6e6f0");
  }
  m.sideAccent(0.149, 0.189, 0.125, 0.165, 0.248, "#243f54");
}

function tank(m: ModelBuilder) {
  m.chassis([-0.134, 0.134], "#775028");
  for (const x of [-0.124, 0.124]) m.box(x - 0.028, x + 0.028, -0.1, 0.1, 0.116, 0.16, "#836239");
  m.cylinder(0, [0, 0, 0.191], 0.1, 0.36, "#e8ac36", 12);
  for (const x of [-0.139, 0.139]) m.cylinder(0, [x, 0, 0.191], 0.103, 0.023, "#a17b36", 10);
  m.cylinder(2, [0.019, 0, 0.298], 0.034, 0.025, "#b2712a", 9);
  m.cylinder(2, [0.019, 0, 0.314], 0.038, 0.012, "#f4ce63", 9);
  for (const side of [-1, 1]) {
    const y = side * 0.106;
    for (const x of [-0.046, 0.032]) {
      m.box(x - 0.004, x + 0.004, y - 0.004, y + 0.004, 0.109, 0.264, "#674d32");
    }
    for (const z of [0.145, 0.186, 0.227]) {
      m.box(-0.046, 0.032, y - 0.004, y + 0.004, z, z + 0.008, "#8c7046");
    }
  }
}

function coal(m: ModelBuilder) {
  m.chassis([-0.133, 0.133], "#485b35");
  m.prism(
    [
      [-0.171, 0.115],
      [0.171, 0.115],
      [0.2, 0.229],
      [-0.2, 0.229],
    ],
    -0.128,
    0.128,
    "#5a803b",
  );
  m.box(-0.21, 0.21, -0.137, 0.137, 0.222, 0.239, "#3e5630");
  m.prism(
    [
      [-0.192, 0.239],
      [0.193, 0.239],
      [0.153, 0.283],
      [0.073, 0.269],
      [0.011, 0.301],
      [-0.057, 0.278],
      [-0.141, 0.288],
    ],
    -0.109,
    0.109,
    "#414548",
  );
  for (const x of [-0.14, -0.05, 0.04, 0.13])
    m.sideAccent(x, x + 0.014, 0.131, 0.133, 0.221, "#35552d");
  const lumps: V3[] = [
    [-0.125, -0.038, 0.269],
    [-0.06, 0.051, 0.269],
    [0.01, -0.05, 0.282],
    [0.093, 0.037, 0.27],
    [0.136, -0.039, 0.264],
  ];
  for (const lump of lumps) m.cylinder(2, lump, 0.04, 0.035, "#696765", 5);
}

export type VehicleId = LocomotiveId | WagonId;

const BUILDERS: Record<VehicleId, { build: (m: ModelBuilder) => void; mirror?: boolean }> = {
  steam: { build: steam },
  electric: { build: electric },
  diesel: { build: diesel, mirror: true },
  passenger: { build: passenger },
  tank: { build: tank },
  coal: { build: coal },
};

/**
 * Smoke (owner changes 2026-12-05): a few solid, roughly round and uneven puffs in the sky
 * clouds' colours, fully opaque when they leave the chimney and gone within about a second. Steam keeps three to
 * four puffs in view while running; the diesel a single small dark one; the electric none (OT-11).
 */
export const SMOKE: Partial<Record<VehicleId, SmokeStyle>> = {
  steam: {
    source: [0.127, 0, 0.371],
    color: 0xffffff,
    active: 3.2,
    idle: 1.6,
    life: 1.15,
    size: 0.15,
    growth: 0.14,
  },
  diesel: {
    // Prototype source (-0.067, 0, 0.286) mirrored with the model.
    source: [0.067, 0, 0.286],
    color: 0x45413e,
    active: 1.6,
    idle: 0.7,
    life: 0.9,
    size: 0.09,
    growth: 0.08,
  },
};

const cache = new Map<VehicleId, THREE.BufferGeometry>();

export function vehicleGeometry(id: VehicleId): THREE.BufferGeometry {
  let geometry = cache.get(id);
  if (!geometry) {
    const builder = new ModelBuilder();
    const { build, mirror } = BUILDERS[id];
    build(builder);
    geometry = builder.geometry(mirror);
    cache.set(id, geometry);
  }
  return geometry;
}

export const vehicleMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.6,
  metalness: 0.05,
  side: THREE.DoubleSide,
});
