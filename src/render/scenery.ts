import * as THREE from "three";
import type { Layout } from "../game/board";
import { definition } from "../game/catalogue";
import { stationEdges, type PlatformEdge } from "../game/platforms";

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
  needleShades.forEach((material, i) => {
    material.color.set((winter ? WINTER_NEEDLES : SUMMER_NEEDLES)[i] ?? 0xffffff);
  });
  leafShades.forEach((material, i) => {
    material.color.set((winter ? WINTER_LEAVES : SUMMER_LEAVES)[i] ?? 0xffffff);
  });
}
const sandstone = new THREE.MeshStandardMaterial({ color: 0xe2bd85, roughness: 0.9 });
const sandstoneSide = new THREE.MeshStandardMaterial({ color: 0x9a6d4b, roughness: 0.9 });
const walls = new THREE.MeshStandardMaterial({ color: 0xe1b284, roughness: 0.85 });
const windows = new THREE.MeshStandardMaterial({ color: 0x4e7982, roughness: 0.4 });
const door = new THREE.MeshStandardMaterial({ color: 0x775136, roughness: 0.8 });
const roof = new THREE.MeshStandardMaterial({
  color: 0xb65c36,
  roughness: 0.75,
  flatShading: true,
});
const ridgeCap = new THREE.MeshStandardMaterial({ color: 0xf0ac70, roughness: 0.7 });
const safetyLine = new THREE.MeshStandardMaterial({ color: 0xfffdf3, roughness: 0.6 });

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

/**
 * A small cottage on one cell, door and windows facing the viewer (+Z): white walls on a brown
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
 * Station on a 3 × 1 sandstone platform along local X (north is local -Z). White safety lines
 * mark long edges with an adjoining track (OT-05).
 */
function station(edges: ReadonlySet<PlatformEdge>, vertical: boolean): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.055, 0.86), sandstoneSide);
  base.position.y = 0.0275;
  group.add(base);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.01, 0.8), sandstone);
  deck.position.y = 0.06;
  group.add(deck);

  // Local -Z is north for a horizontal station; for the vertical one (rotated +90° about Y)
  // local -Z faces west (world -X) and +Z faces east.
  const sides: [PlatformEdge, number][] = vertical
    ? [
        ["west", -1],
        ["east", 1],
      ]
    : [
        ["north", -1],
        ["south", 1],
      ];
  for (const [edge, sign] of sides) {
    if (!edges.has(edge)) continue;
    const line = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.006, 0.066), safetyLine);
    line.position.set(0, 0.068, sign * 0.35);
    line.name = `platform-edge-${edge}`;
    group.add(line);
  }

  const house = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.27, 0.34), walls);
  house.position.y = 0.055 + 0.135;
  group.add(house);
  for (const [x, w, h, material] of [
    [-0.55, 0.25, 0.09, windows],
    [0, 0.24, 0.19, door],
    [0.55, 0.25, 0.09, windows],
  ] as const) {
    for (const z of [-0.171, 0.171]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), material);
      pane.position.set(x, material === door ? 0.055 + h / 2 : 0.24, z);
      group.add(pane);
    }
  }
  const gable = new THREE.Shape([
    new THREE.Vector2(-0.24, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0, 0.18),
  ]);
  const top = new THREE.Mesh(
    new THREE.ExtrudeGeometry(gable, { depth: 1.74, bevelEnabled: false }),
    roof,
  );
  top.rotation.y = Math.PI / 2;
  top.position.set(-0.87, 0.325, 0);
  group.add(top);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.02, 0.03), ridgeCap);
  ridge.position.y = 0.51;
  group.add(ridge);
  return group;
}

export function createSceneryMeshes(layout: Layout): THREE.Group {
  const group = new THREE.Group();
  group.name = "scenery";
  const edges = stationEdges(layout);
  for (const item of layout.items) {
    const def = definition(item.defId);
    if (def.category !== "scenery") continue;
    const vertical = def.h > def.w;
    const mesh =
      def.kind === "pine"
        ? pine()
        : def.kind === "leaf"
          ? leaf()
          : def.kind === "house"
            ? house()
            : station(edges.get(item.uid) ?? new Set(), vertical);
    mesh.position.set(item.x + def.w / 2, 0, item.y + def.h / 2);
    if (vertical) mesh.rotation.y = Math.PI / 2;
    mesh.userData.uid = item.uid;
    group.add(mesh);
  }
  return group;
}
