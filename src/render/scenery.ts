import * as THREE from "three";
import type { Layout } from "../game/board";
import { definition } from "../game/catalogue";

const bark = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 });
const needles = new THREE.MeshStandardMaterial({
  color: 0x4f8a2e,
  roughness: 0.85,
  flatShading: true,
});
const foliage = new THREE.MeshStandardMaterial({
  color: 0x86b83c,
  roughness: 0.85,
  flatShading: true,
});
const sandstone = new THREE.MeshStandardMaterial({ color: 0xe2bd85, roughness: 0.9 });
const walls = new THREE.MeshStandardMaterial({ color: 0xe8c08c, roughness: 0.85 });
const roof = new THREE.MeshStandardMaterial({ color: 0xb65c36, roughness: 0.8, flatShading: true });

function pine(): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 8), bark);
  trunk.position.y = 0.11;
  tree.add(trunk);
  [
    [0.38, 0.38, 0.3],
    [0.3, 0.32, 0.5],
    [0.2, 0.26, 0.68],
  ].forEach(([radius = 0, height = 0, y = 0]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 9), needles);
    cone.position.y = y;
    tree.add(cone);
  });
  return tree;
}

function leaf(): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.3, 8), bark);
  trunk.position.y = 0.15;
  tree.add(trunk);
  [
    [0, 0.45, 0, 0.27],
    [0.13, 0.38, 0.08, 0.2],
    [-0.12, 0.4, -0.06, 0.21],
    [0.02, 0.58, -0.04, 0.18],
  ].forEach(([x = 0, y = 0, z = 0, r = 0]) => {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), foliage);
    ball.position.set(x, y, z);
    tree.add(ball);
  });
  return tree;
}

/** Station on a 3 × 1 platform along local X; rotated for the vertical variant. */
function station(): THREE.Group {
  const group = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.06, 0.86), sandstone);
  deck.position.y = 0.03;
  group.add(deck);
  const house = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.34), walls);
  house.position.y = 0.2;
  group.add(house);
  const ridge = new THREE.Shape([
    new THREE.Vector2(-0.27, 0),
    new THREE.Vector2(0.27, 0),
    new THREE.Vector2(0, 0.2),
  ]);
  const top = new THREE.Mesh(
    new THREE.ExtrudeGeometry(ridge, { depth: 1.74, bevelEnabled: false }),
    roof,
  );
  top.rotation.y = Math.PI / 2;
  top.position.set(-0.87, 0.34, 0);
  group.add(top);
  return group;
}

export function createSceneryMeshes(layout: Layout): THREE.Group {
  const group = new THREE.Group();
  group.name = "scenery";
  for (const item of layout.items) {
    const def = definition(item.defId);
    if (def.category !== "scenery") continue;
    const mesh = def.kind === "pine" ? pine() : def.kind === "leaf" ? leaf() : station();
    mesh.position.set(item.x + def.w / 2, 0, item.y + def.h / 2);
    if (def.kind === "station" && def.h === 3) mesh.rotation.y = Math.PI / 2;
    group.add(mesh);
  }
  return group;
}
