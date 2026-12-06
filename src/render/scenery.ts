import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Layout } from "../game/board";
import { definition } from "../game/catalogue";

const bark = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 });
const SUMMER_NEEDLES = [0x2f5a2a, 0x4f8a2e, 0x86ad3c] as const;
const SUMMER_LEAVES = [0x547d28, 0x8eb438, 0xc2d24e] as const;
// Winter: snow-covered foliage, darkest at the bottom layer so the trees keep their shape.
const WINTER_NEEDLES = [0xc9d6de, 0xe6eef3, 0xffffff] as const;
const WINTER_LEAVES = [0xd3dee6, 0xebf1f5, 0xffffff] as const;
const needleShades = SUMMER_NEEDLES.map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }),
);
const leafShades = SUMMER_LEAVES.map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }),
);

// House (owner request 2026-12-05): cream walls, a red tiled roof that turns snowy in winter.
const houseWalls = new THREE.MeshStandardMaterial({ color: 0xfbf3e4, roughness: 0.85 });
const houseRoof = new THREE.MeshStandardMaterial({
  color: 0xc8452c,
  roughness: 0.7,
  flatShading: true,
});
const HOUSE_ROOF = { summer: 0xc8452c, winter: 0xf4f8fb } as const;
const houseTrim = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.8 });
const houseWindow = new THREE.MeshStandardMaterial({
  color: 0xffd77a,
  emissive: 0x6b4a10,
  roughness: 0.35,
});
const chimneyBrick = new THREE.MeshStandardMaterial({ color: 0x9c4a32, roughness: 0.9 });

/** Green foliage in summer, white in winter (shared materials, so every tree follows). */
export function setSceneryWinter(winter: boolean): void {
  houseRoof.color.set(winter ? HOUSE_ROOF.winter : HOUSE_ROOF.summer);
  roof.color.set(winter ? STATION_ROOF.winter : STATION_ROOF.summer);
  canopy.color.set(winter ? CANOPY.winter : CANOPY.summer);
  needleShades.forEach((material, i) => {
    material.color.set((winter ? WINTER_NEEDLES : SUMMER_NEEDLES)[i] ?? 0xffffff);
  });
  leafShades.forEach((material, i) => {
    material.color.set((winter ? WINTER_LEAVES : SUMMER_LEAVES)[i] ?? 0xffffff);
  });
}
// Station (owner change 2026-12-05): a small hall with a clock tower and canopies on the platform.
const sandstone = new THREE.MeshStandardMaterial({ color: 0xe2bd85, roughness: 0.9 });
const sandstoneSide = new THREE.MeshStandardMaterial({ color: 0x9a6d4b, roughness: 0.9 });
const paving = new THREE.MeshStandardMaterial({ color: 0xcfa572, roughness: 0.9 });
const STATION_ROOF = { summer: 0xb65c36, winter: 0xf4f8fb } as const;
const roof = new THREE.MeshStandardMaterial({
  color: STATION_ROOF.summer,
  roughness: 0.75,
  flatShading: true,
});
const CANOPY = { summer: 0x3f7a55, winter: 0xeef4f8 } as const;
const canopy = new THREE.MeshStandardMaterial({ color: CANOPY.summer, roughness: 0.7 });
const iron = new THREE.MeshStandardMaterial({ color: 0x2f3b33, roughness: 0.6 });
const clockFace = new THREE.MeshStandardMaterial({ color: 0xfffbef, roughness: 0.5 });
const lampGlow = new THREE.MeshStandardMaterial({
  color: 0xffe39a,
  emissive: 0x8a6a1a,
  roughness: 0.4,
});
const bench = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.85 });

/** Spruce with three layered tiers of needles. */
function pine(): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.24, 8), bark);
  trunk.position.y = 0.12;
  tree.add(trunk);
  [
    [0.4, 0.36, 0.3],
    [0.31, 0.32, 0.5],
    [0.2, 0.28, 0.68],
  ].forEach(([radius = 0, height = 0, y = 0], index) => {
    const material = needleShades[index] ?? needleShades[0];
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 9), material);
    cone.position.y = y;
    cone.rotation.y = index * 0.4;
    tree.add(cone);
  });
  return tree;
}

/** Broadleaf tree with layered clumps of foliage, darker below and lighter on top. */
function leaf(): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 0.32, 8), bark);
  trunk.position.y = 0.16;
  tree.add(trunk);
  [
    [0, 0.42, 0, 0.27, 0],
    [0.14, 0.38, 0.08, 0.2, 0],
    [-0.13, 0.4, -0.05, 0.21, 0],
    [0.06, 0.53, -0.07, 0.2, 1],
    [-0.06, 0.56, 0.06, 0.18, 1],
    [0.01, 0.66, 0, 0.13, 2],
  ].forEach(([x = 0, y = 0, z = 0, r = 0, shade = 0]) => {
    const material = leafShades[shade] ?? leafShades[0];
    const clump = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), material);
    clump.position.set(x, y, z);
    tree.add(clump);
  });
  return tree;
}

// Sheep pen (owner request 2026-12-06, TASK-054): a wooden fence with a gate, sheep and a hay rack.
const fenceWood = new THREE.MeshStandardMaterial({ color: 0xa8743f, roughness: 0.9 });
const fencePost = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 });
const wool = new THREE.MeshStandardMaterial({
  color: 0xf7f3ea,
  roughness: 0.95,
  flatShading: true,
});
const sheepFace = new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.8 });
const hay = new THREE.MeshStandardMaterial({ color: 0xe8c45a, roughness: 0.95, flatShading: true });

/** One sheep facing +X: a fluffy body of lumps, a dark head with ears, four dark legs. */
function sheep(): THREE.Group {
  const group = new THREE.Group();
  const lumps: [number, number, number, number][] = [
    [0, 0.17, 0, 0.1],
    [0.07, 0.18, 0.03, 0.075],
    [-0.07, 0.18, -0.02, 0.075],
    [0.02, 0.22, -0.03, 0.07],
    [-0.04, 0.2, 0.04, 0.07],
    [0.08, 0.16, -0.04, 0.065],
  ];
  for (const [x, y, z, r] of lumps) {
    const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), wool);
    lump.position.set(x, y, z);
    group.add(lump);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), sheepFace);
  head.position.set(0.15, 0.2, 0);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), wool);
  crown.position.set(0.135, 0.245, 0);
  group.add(head, crown);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.04), sheepFace);
    ear.position.set(0.14, 0.225, side * 0.045);
    group.add(ear);
  }
  for (const [x, z] of [
    [0.06, 0.04],
    [0.06, -0.04],
    [-0.06, 0.04],
    [-0.06, -0.04],
  ] as const) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, 0.025), sheepFace);
    leg.position.set(x, 0.05, z);
    group.add(leg);
  }
  return group;
}

/**
 * A pen on 2 × 2 cells: a post-and-rail fence round the edge with an open gate at the front
 * (+Z), five sheep grazing inside and a hay rack at the back.
 */
function pen(): THREE.Group {
  const group = new THREE.Group();
  const half = 0.86;
  const gate = 0.22;
  // Posts every so often along each side, two rails between them (none across the gate).
  const side = (from: THREE.Vector2, to: THREE.Vector2, gap = 0) => {
    const length = from.distanceTo(to);
    const posts = Math.max(2, Math.round(length / 0.43) + 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const x = from.x + (to.x - from.x) * t;
      const z = from.y + (to.y - from.y) * t;
      if (gap && Math.abs(x) < gate - 0.01 && Math.abs(z - half) < 0.01) continue;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), fencePost);
      post.position.set(x, 0.13, z);
      group.add(post);
    }
    if (gap) {
      for (const x of [-gate, gate]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), fencePost);
        post.position.set(x, 0.15, half);
        group.add(post);
      }
    }
    const along = Math.atan2(to.y - from.y, to.x - from.x);
    const segments: [number, number][] = gap
      ? [
          [0, (length - gap) / 2],
          [(length + gap) / 2, length],
        ]
      : [[0, length]];
    for (const [a, b] of segments) {
      for (const height of [0.1, 0.2]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.035, 0.025), fenceWood);
        const middle = (a + b) / 2 / length;
        rail.position.set(
          from.x + (to.x - from.x) * middle,
          height,
          from.y + (to.y - from.y) * middle,
        );
        rail.rotation.y = -along;
        group.add(rail);
      }
    }
  };
  const corner = (x: number, z: number) => new THREE.Vector2(x * half, z * half);
  side(corner(-1, -1), corner(1, -1));
  side(corner(1, -1), corner(1, 1));
  side(corner(1, 1), corner(-1, 1), gate * 2);
  side(corner(-1, 1), corner(-1, -1));
  // The gate stands open, swung inwards from its post.
  const leaf = new THREE.Group();
  for (const height of [0.1, 0.2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(gate * 2 - 0.04, 0.03, 0.02), fenceWood);
    bar.position.set(gate - 0.02, height, 0);
    leaf.add(bar);
  }
  leaf.position.set(-gate, 0, half);
  leaf.rotation.y = 1.1;
  group.add(leaf);
  // A hay rack at the back.
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.16), fencePost);
  rack.position.set(-0.3, 0.09, -half + 0.16);
  const bale = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.13), hay);
  bale.position.set(-0.3, 0.17, -half + 0.16);
  for (const x of [-0.48, -0.12]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), fencePost);
    foot.position.set(x, 0.025, -half + 0.16);
    group.add(foot);
  }
  group.add(rack, bale);
  // Five sheep, each turned its own way.
  for (const [x, z, turn] of [
    [-0.32, -0.38, -1.4],
    [0.3, -0.42, 2.6],
    [0.42, 0.18, 0.4],
    [-0.38, 0.28, -0.3],
    [0.02, -0.02, 1.9],
  ] as const) {
    const animal = sheep();
    animal.position.set(x, 0, z);
    animal.rotation.y = turn;
    group.add(animal);
  }
  return group;
}

/**
 * A small cottage on one cell, door and windows facing the viewer (+Z): cream walls on a brown
 * plinth, a steep gable roof with eaves, glowing windows with frames, and a brick chimney.
 */
function house(): THREE.Group {
  const group = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.52), houseTrim);
  plinth.position.y = 0.02;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.46), houseWalls);
  body.position.y = 0.04 + 0.17;
  group.add(plinth, body);
  // Gable roof: a triangular prism along X with eaves overhanging the walls.
  const gable = new THREE.Shape([
    new THREE.Vector2(-0.31, 0),
    new THREE.Vector2(0.31, 0),
    new THREE.Vector2(0, 0.26),
  ]);
  const roofMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(gable, { depth: 0.66, bevelEnabled: false }),
    houseRoof,
  );
  roofMesh.rotation.y = Math.PI / 2;
  roofMesh.position.set(-0.33, 0.38, 0);
  group.add(roofMesh);
  // A cream gable on each roof end, just outside it and facing out, so the roof shows as a
  // red rim round it.
  const end = new THREE.Shape([
    new THREE.Vector2(-0.25, 0.015),
    new THREE.Vector2(0.25, 0.015),
    new THREE.Vector2(0, 0.21),
  ]);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(end), houseWalls);
    wall.rotation.y = (side * Math.PI) / 2;
    wall.position.set(side * 0.334, 0.38, 0);
    group.add(wall);
  }
  // Door and two windows on the front, one window on each side wall.
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.012), houseTrim);
  door.position.set(0, 0.04 + 0.1, 0.235);
  group.add(door);
  const pane = (x: number, z: number, turn: number) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.01), houseTrim);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.012), houseWindow);
    for (const part of [frame, glass]) {
      part.position.set(x, 0.25, z);
      part.rotation.y = turn;
      group.add(part);
    }
  };
  pane(-0.17, 0.233, 0);
  pane(0.17, 0.233, 0);
  pane(-0.283, 0, Math.PI / 2);
  pane(0.283, 0, Math.PI / 2);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), chimneyBrick);
  chimney.position.set(0.15, 0.56, -0.08);
  group.add(chimney);
  return group;
}

/**
 * Station on a 3 × 1 sandstone platform along local X, built like the house: a cream hall with
 * lit windows and doors on both long sides, a terracotta gable roof, a clock tower on the ridge,
 * green canopies on iron posts over both ends of the platform with benches under them, and a
 * lamp at each end. Roofs and canopies turn white in winter.
 */
function station(): THREE.Group {
  const group = new THREE.Group();
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const deckTop = 0.065;
  add(new THREE.BoxGeometry(2.86, 0.055, 0.86), sandstoneSide, 0, 0.0275, 0);
  add(new THREE.BoxGeometry(2.8, 0.01, 0.8), sandstone, 0, 0.06, 0);
  // A paved band round the hall.
  add(new THREE.BoxGeometry(1.4, 0.006, 0.5), paving, 0, deckTop + 0.003, 0);

  // Hall: plinth, cream walls, terracotta gable roof with cream gable ends.
  const wallTop = deckTop + 0.03 + 0.28;
  add(new THREE.BoxGeometry(1.16, 0.03, 0.38), houseTrim, 0, deckTop + 0.015, 0);
  add(new THREE.BoxGeometry(1.1, 0.28, 0.34), houseWalls, 0, deckTop + 0.03 + 0.14, 0);
  const gable = new THREE.Shape([
    new THREE.Vector2(-0.26, 0),
    new THREE.Vector2(0.26, 0),
    new THREE.Vector2(0, 0.17),
  ]);
  const top = add(
    new THREE.ExtrudeGeometry(gable, { depth: 1.24, bevelEnabled: false }),
    roof,
    -0.62,
    wallTop,
    0,
  );
  top.rotation.y = Math.PI / 2;
  const end = new THREE.Shape([
    new THREE.Vector2(-0.21, 0.012),
    new THREE.Vector2(0.21, 0.012),
    new THREE.Vector2(0, 0.14),
  ]);
  for (const side of [-1, 1]) {
    const wall = add(new THREE.ShapeGeometry(end), houseWalls, side * 0.624, wallTop, 0);
    wall.rotation.y = (side * Math.PI) / 2;
  }
  // Windows and a door on both long sides.
  for (const z of [-1, 1]) {
    const face = z * 0.171;
    for (const x of [-0.42, -0.21, 0.21, 0.42]) {
      add(new THREE.BoxGeometry(0.12, 0.12, 0.01), houseTrim, x, deckTop + 0.2, face);
      add(new THREE.BoxGeometry(0.09, 0.09, 0.012), houseWindow, x, deckTop + 0.2, face);
    }
    add(new THREE.BoxGeometry(0.13, 0.2, 0.012), houseTrim, 0, deckTop + 0.03 + 0.1, face);
  }
  // Clock tower on the ridge with a pyramid roof and a clock on both faces.
  const towerBase = wallTop + 0.08;
  add(new THREE.BoxGeometry(0.2, 0.22, 0.2), houseWalls, 0, towerBase + 0.11, 0);
  const cap = add(new THREE.ConeGeometry(0.17, 0.16, 4), roof, 0, towerBase + 0.22 + 0.08, 0);
  cap.rotation.y = Math.PI / 4;
  for (const z of [-1, 1]) {
    const dial = add(
      new THREE.CylinderGeometry(0.065, 0.065, 0.01, 20),
      clockFace,
      0,
      towerBase + 0.12,
      z * 0.104,
    );
    dial.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.01, 0.05, 0.006), iron, 0, towerBase + 0.14, z * 0.11);
    const hour = add(
      new THREE.BoxGeometry(0.035, 0.01, 0.006),
      iron,
      // Centred half its length from the dial centre along its own angle, so it turns on the pivot.
      0.0175 * Math.cos(0.3),
      towerBase + 0.12 + 0.0175 * Math.sin(0.3),
      z * 0.11,
    );
    hour.rotation.z = 0.3;
  }
  // Canopies over both ends of the platform, on iron posts along the middle, benches on iron legs under them.
  for (const side of [-1, 1]) {
    const middle = side * 0.98;
    add(new THREE.BoxGeometry(0.66, 0.025, 0.64), canopy, middle, deckTop + 0.33, 0);
    add(new THREE.BoxGeometry(0.66, 0.02, 0.02), iron, middle, deckTop + 0.31, 0.31);
    add(new THREE.BoxGeometry(0.66, 0.02, 0.02), iron, middle, deckTop + 0.31, -0.31);
    for (const x of [middle - 0.22, middle + 0.22]) {
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 6), iron, x, deckTop + 0.16, 0);
    }
    for (const z of [-0.17, 0.17]) {
      add(new THREE.BoxGeometry(0.2, 0.02, 0.06), bench, middle, deckTop + 0.06, z);
      for (const leg of [-0.08, 0.08]) {
        add(new THREE.BoxGeometry(0.014, 0.05, 0.05), iron, middle + leg, deckTop + 0.025, z);
      }
      add(new THREE.BoxGeometry(0.2, 0.06, 0.014), bench, middle, deckTop + 0.09, z * 0.82);
    }
    // A lamp at the platform end.
    add(new THREE.CylinderGeometry(0.012, 0.016, 0.34, 6), iron, side * 1.36, deckTop + 0.17, 0);
    add(new THREE.SphereGeometry(0.035, 10, 8), lampGlow, side * 1.36, deckTop + 0.36, 0);
  }
  return group;
}

type SceneryTemplate = "pine" | "leaf" | "house" | "pen" | "station-h" | "station-v";

/** All meshes of a template that share one material, merged in the template's frame. */
interface Part {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
}

/**
 * Each kind of scenery is built once from primitives and flattened into its parts. The parts'
 * geometries are shared by every board for the app's lifetime, so they are never disposed.
 */
const templates = new Map<SceneryTemplate, readonly Part[]>();

function build(kind: SceneryTemplate): THREE.Group {
  switch (kind) {
    case "pine":
      return pine();
    case "leaf":
      return leaf();
    case "house":
      return house();
    case "pen":
      return pen();
    case "station-h":
    case "station-v":
      return station();
  }
}

/** The template's meshes merged per material, each baked into the template's frame. */
function partsOf(kind: SceneryTemplate): readonly Part[] {
  let parts = templates.get(kind);
  if (!parts) {
    const root = build(kind);
    root.updateMatrixWorld(true);
    const pieces: { material: THREE.Material; geometries: THREE.BufferGeometry[] }[] = [];
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const material = object.material as THREE.Material;
      const source = object.geometry as THREE.BufferGeometry;
      const geometry = (source.index ? source.toNonIndexed() : source.clone()).applyMatrix4(
        object.matrixWorld,
      );
      source.dispose();
      for (const name of Object.keys(geometry.attributes)) {
        if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
      }
      let piece = pieces.find((other) => other.material === material);
      if (!piece) {
        piece = { material, geometries: [] };
        pieces.push(piece);
      }
      piece.geometries.push(geometry);
    });
    parts = pieces.map(({ material, geometries }) => {
      const geometry = mergeGeometries(geometries);
      geometries.forEach((piece) => {
        piece.dispose();
      });
      return { geometry, material };
    });
    templates.set(kind, parts);
  }
  return parts;
}

/**
 * All scenery of a board as one instanced mesh per template part and material (bark, each foliage
 * shade, house walls, roof, …), so a board full of trees costs a few dozen draw calls instead of one
 * per mesh. Rebuilt on every layout change; release it with `disposeScenery`.
 */
export function createSceneryMeshes(layout: Layout): THREE.Group {
  const group = new THREE.Group();
  group.name = "scenery";
  const placed = new Map<Part, THREE.Matrix4[]>();
  const order: Part[] = [];
  const placement = new THREE.Matrix4();
  for (const item of layout.items) {
    const def = definition(item.defId);
    if (def.category !== "scenery") continue;
    const vertical = def.h > def.w;
    const kind: SceneryTemplate =
      def.kind === "station" ? (vertical ? "station-v" : "station-h") : def.kind;
    placement.makeRotationY(vertical ? Math.PI / 2 : 0);
    placement.setPosition(item.x + def.w / 2, 0, item.y + def.h / 2);
    for (const part of partsOf(kind)) {
      let matrices = placed.get(part);
      if (!matrices) {
        matrices = [];
        placed.set(part, matrices);
        order.push(part);
      }
      matrices.push(placement.clone());
    }
  }
  for (const part of order) {
    const matrices = placed.get(part) ?? [];
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
    matrices.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

/** Free the per-board instance buffers; the shared template geometries and materials stay. */
export function disposeScenery(group: THREE.Group): void {
  group.traverse((object) => {
    if (object instanceof THREE.InstancedMesh) object.dispose();
  });
}
