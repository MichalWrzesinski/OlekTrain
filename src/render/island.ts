import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";

/**
 * Island contour from docs/design/assets/wyspa-z-gory.svg (viewBox 1000 × 562.8).
 * The prototype draws the 20 × 10 board at left 145, top 103.9 with 35.5 px cells, which maps the
 * SVG into board units so both cameras show the same island around the same coordinates.
 */
const OUTLINE =
  "M173 49C218 37 258 45 301 32c64-18 118 9 171 4 55-5 94-17 156-5 49 9 108 4 155 17 45 12 77 19 105 53 34 42 32 69 44 117 8 32 24 60 19 100-4 38-25 55-32 89-11 45-36 75-78 90-48 18-88 4-127 20-30 12-91 8-138 10-62 2-107-7-173-2-46 4-85-2-126-14-53-16-93-2-137-20-42-17-62-49-67-88-5-45-25-66-24-113 1-45 17-70 23-111C81 117 114 66 173 49Z";
const MEADOW =
  "M181 62C221 52 262 59 306 47c63-18 113 9 166 4 52-5 86-17 153-5 47 8 103 3 154 16 42 11 68 18 98 50 31 34 29 60 39 107 7 28 24 61 19 96-3 34-23 51-31 86-9 37-30 70-68 82-47 15-90 5-127 19-28 10-86 7-134 9-57 2-111-6-171-2-45 3-81 0-124-12-52-15-93-2-134-18-36-14-55-41-57-79-3-45-24-64-23-111 1-41 16-68 21-105 9-64 43-107 94-122Z";

const PLAN = { left: 145, top: 103.9, cell: 35.5 };

export const PALETTE = {
  meadow: 0x9bc93e,
  meadowEdge: 0x6f9e2e,
  sandstone: 0xe0aa5e,
  sandstoneDark: 0xa8733c,
  rock: 0x8f7a5c,
  snow: 0xf3f7fa,
  snowEdge: 0xd2dfe8,
} as const;

function contour(path: string, segments = 160): THREE.Vector2[] {
  const data = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`,
  );
  const shape = data.paths[0]?.toShapes()[0];
  if (!shape) throw new Error("Island outline could not be parsed");
  return shape
    .getSpacedPoints(segments)
    .slice(0, -1)
    .map((p) => new THREE.Vector2((p.x - PLAN.left) / PLAN.cell, (p.y - PLAN.top) / PLAN.cell));
}

/** Shape in the XZ plane expressed as a 2D shape over (x, -z) for ExtrudeGeometry. */
function shapeOf(points: readonly THREE.Vector2[], scale = 1, centre = new THREE.Vector2(10, 5)) {
  return new THREE.Shape(
    points.map(
      (p) =>
        new THREE.Vector2(
          centre.x + (p.x - centre.x) * scale,
          -(centre.y + (p.y - centre.y) * scale),
        ),
    ),
  );
}

/** Radial, deterministic jitter around the board centre so lower rock looks hewn. */
function roughen(geometry: THREE.BufferGeometry, amount: number, seed: number): void {
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) - 10;
    const z = position.getZ(i) - 5;
    const y = position.getY(i);
    const angle = Math.atan2(z, x);
    const factor =
      1 +
      amount *
        (Math.sin(angle * 7 + seed * 1.7) +
          0.6 * Math.sin(angle * 17 + seed) +
          0.4 * Math.sin(y * 3.1 + angle * 5));
    position.setXYZ(i, 10 + x * factor, y, 5 + z * factor);
  }
  position.needsUpdate = true;
}

/** Floating island: grass top at y = 0, sandstone cliff and a tapering rocky underside. */
export function createIsland(): THREE.Group {
  const group = new THREE.Group();
  group.name = "island";
  const outline = contour(OUTLINE);
  const meadow = contour(MEADOW);

  // Golden sandstone cliff with a grey band, tapering into a hanging rock (the owner's island
  // illustration, removed before 1.0.0; in git history at f805c64). Lower layers are roughened deterministically.
  const strata: { scale: number; depth: number; color: number; rough: number }[] = [
    { scale: 1, depth: 0.9, color: PALETTE.sandstone, rough: 0 },
    { scale: 0.985, depth: 1.1, color: 0xd39450, rough: 0.03 },
    { scale: 0.95, depth: 1.2, color: 0x9a907c, rough: 0.045 },
    { scale: 0.88, depth: 1.3, color: 0xc98a45, rough: 0.06 },
    { scale: 0.76, depth: 1.4, color: PALETTE.sandstoneDark, rough: 0.08 },
    { scale: 0.58, depth: 1.4, color: PALETTE.rock, rough: 0.11 },
    { scale: 0.34, depth: 1.2, color: 0x8a6a48, rough: 0.15 },
  ];
  let top = -0.14;
  const layers = strata.map((layer) => {
    const placed = { ...layer, top };
    top -= layer.depth;
    return placed;
  });
  layers.forEach((layer, index) => {
    const geometry = new THREE.ExtrudeGeometry(shapeOf(outline, layer.scale), {
      depth: layer.depth,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.18,
      bevelSegments: 2,
      curveSegments: 4,
    });
    // Shape plane XY holds (x, -z); rotating by -90° about X maps it onto XZ with extrusion
    // pointing up, so shift it down to hang below `top`.
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, layer.top - layer.depth, 0);
    if (layer.rough > 0) roughen(geometry, layer.rough, index);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.95, flatShading: true }),
    );
    group.add(mesh);
  });

  const grass = new THREE.Mesh(
    new THREE.ShapeGeometry(shapeOf(meadow), 8).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: PALETTE.meadow, roughness: 1, side: THREE.DoubleSide }),
  );
  grass.position.y = 0;
  grass.name = "meadow";
  group.add(grass);

  const rim = new THREE.Mesh(
    new THREE.ShapeGeometry(shapeOf(outline), 8).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: PALETTE.meadowEdge,
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
  rim.position.y = -0.015;
  rim.name = "meadow-rim";
  group.add(rim);
  return group;
}

/** Green meadow in summer, snow in winter. */
export function setIslandWinter(island: THREE.Object3D, winter: boolean): void {
  const paint = (name: string, summer: number, snow: number) => {
    const target = island.getObjectByName(name);
    if (target instanceof THREE.Mesh && target.material instanceof THREE.MeshStandardMaterial) {
      target.material.color.set(winter ? snow : summer);
    }
  };
  paint("meadow", PALETTE.meadow, PALETTE.snow);
  paint("meadow-rim", PALETTE.meadowEdge, PALETTE.snowEdge);
}
