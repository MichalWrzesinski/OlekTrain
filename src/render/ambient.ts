import * as THREE from "three";
import type { AmbientKind, Season } from "../game/ambient";
import type { Cell } from "../game/figure";

/**
 * Ambient events in Jedź, built from primitives in the toy style. Each event owns its objects
 * and an `update` that returns false when it is over; the view then disposes of it. Purely
 * visual: nothing here feeds back into the simulation.
 */

type Point = { readonly x: number; readonly y: number };

interface Running {
  readonly kind: AmbientKind;
  readonly object: THREE.Object3D;
  /** Advance by `seconds`; false once finished. `locomotive` is the board position or null. */
  update(seconds: number, locomotive: Point | null): boolean;
  dispose?(): void;
}

const toy = (color: number, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });

const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) =>
  new THREE.Mesh(geometry, material);

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Fade a whole object in and out by scaling: grow over the first `edge`, shrink over the last. */
function presence(t: number, total: number, edge = 0.6): number {
  const fadeIn = Math.min(1, t / edge);
  const fadeOut = Math.min(1, Math.max(0, (total - t) / edge));
  return smooth(Math.min(fadeIn, fadeOut));
}

// ---- 1. Hot-air balloon ------------------------------------------------------------------

function balloon(random: () => number): Running {
  const group = new THREE.Group();
  const colours = [0xd93623, 0xf4c542, 0x2676c4, 0xfffaf0];
  // Envelope: a lathe profile cut into eight coloured gores.
  const profile = [
    [0.0, -0.42],
    [0.12, -0.38],
    [0.3, -0.22],
    [0.48, 0.02],
    [0.55, 0.25],
    [0.5, 0.48],
    [0.34, 0.64],
    [0.0, 0.7],
  ].map(([r = 0, y = 0]) => new THREE.Vector2(r, y));
  const gores = 8;
  for (let i = 0; i < gores; i++) {
    const material = toy(colours[i % colours.length] ?? 0xffffff, 0.55);
    const gore = mesh(
      new THREE.LatheGeometry(profile, 4, (i / gores) * Math.PI * 2, (Math.PI * 2) / gores),
      material,
    );
    group.add(gore);
  }
  const basket = mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), toy(0x9a6a3a, 0.9));
  basket.position.y = -0.72;
  const rim = mesh(new THREE.BoxGeometry(0.23, 0.03, 0.23), toy(0x6b4524, 0.9));
  rim.position.y = -0.64;
  group.add(basket, rim);
  const rope = new THREE.MeshBasicMaterial({ color: 0x5b4632 });
  for (const [x, z] of [
    [-0.09, -0.09],
    [0.09, -0.09],
    [-0.09, 0.09],
    [0.09, 0.09],
  ] as const) {
    const line = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 4), rope);
    line.position.set(x * 1.1, -0.51, z * 1.1);
    group.add(line);
  }
  group.scale.setScalar(1.25);
  // Drifts slowly across the far sky, left to right, gently bobbing.
  // Over the far half of the island, below the top toolbar in the overview.
  const z = 1 + random() * 1.5;
  const height = 2.5 + random() * 0.3;
  const duration = 26;
  let t = 0;
  return {
    kind: "balloon",
    object: group,
    update(seconds) {
      t += seconds;
      const progress = t / duration;
      group.position.set(-3 + 26 * progress, height + Math.sin(t * 0.9) * 0.08, z);
      group.rotation.y = t * 0.15;
      // Grows in and shrinks out so it never pops at the edge of a zoomed-in view.
      group.scale.setScalar(1.25 * presence(t, duration, 1.5));
      return t < duration;
    },
  };
}

// ---- 2. Flock of birds -------------------------------------------------------------------

function birds(random: () => number): Running {
  const group = new THREE.Group();
  const body = toy(0x3b3f4a, 0.8);
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a5060,
    roughness: 0.8,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  // One wing: a swept triangle from the shoulder outwards (+X), flapping about the body axis.
  const wingShape = new THREE.BufferGeometry();
  wingShape.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, -0.04, 0, 0, 0.05, 0.2, 0, -0.06], 3),
  );
  wingShape.computeVertexNormals();
  const wings: { left: THREE.Object3D; right: THREE.Object3D; phase: number }[] = [];
  const count = 7;
  for (let i = 0; i < count; i++) {
    const bird = new THREE.Group();
    const torso = mesh(new THREE.SphereGeometry(0.045, 8, 6), body);
    torso.scale.set(0.7, 0.6, 1.6);
    const left = new THREE.Group();
    left.add(mesh(wingShape, wingMaterial));
    left.scale.x = -1;
    const right = new THREE.Group();
    right.add(mesh(wingShape, wingMaterial));
    bird.add(torso, left, right);
    // V formation, the leader at the front (heading -X after the turn below).
    const rank = Math.ceil(i / 2);
    const side = i % 2 === 0 ? 1 : -1;
    bird.position.set(rank * 0.32, (random() - 0.5) * 0.08, rank * side * 0.3);
    group.add(bird);
    wings.push({ left, right, phase: random() * Math.PI * 2 });
  }
  // Fly right to left across the sky; the birds' local +Z is their nose, so turn to -X.
  group.rotation.y = -Math.PI / 2;
  group.scale.setScalar(1.6);
  const z = 2 + random() * 1.5;
  const height = 2.1 + random() * 0.3;
  const duration = 10;
  let t = 0;
  return {
    kind: "birds",
    object: group,
    update(seconds) {
      t += seconds;
      group.position.set(24 - 30 * (t / duration), height + Math.sin(t * 1.3) * 0.12, z);
      for (const { left, right, phase } of wings) {
        const flap = Math.sin(t * 11 + phase) * 0.7;
        left.rotation.z = -flap;
        right.rotation.z = flap;
      }
      return t < duration;
    },
  };
}

// ---- 3. Hare by the line -----------------------------------------------------------------

function hare(cell: Cell, season: Season, random: () => number): Running {
  const group = new THREE.Group();
  // A white hare in winter, brown in summer.
  const fur = toy(season === "winter" ? 0xf3f1ec : 0xa47a55, 0.85);
  const light = toy(0xf6efe4, 0.85);
  const dark = toy(0x2a211c, 0.4);
  const body = mesh(new THREE.SphereGeometry(0.09, 12, 10), fur);
  body.scale.set(0.85, 0.85, 1.25);
  body.position.set(0, 0.09, 0);
  const head = mesh(new THREE.SphereGeometry(0.055, 12, 10), fur);
  head.position.set(0, 0.17, 0.1);
  const ears = [-1, 1].map((side) => {
    const ear = mesh(new THREE.CapsuleGeometry(0.016, 0.1, 4, 8), fur);
    ear.position.set(side * 0.025, 0.25, 0.08);
    ear.rotation.set(-0.25, 0, side * -0.18);
    return ear;
  });
  const tail = mesh(new THREE.SphereGeometry(0.03, 8, 6), light);
  tail.position.set(0, 0.11, -0.12);
  const eyes = [-1, 1].map((side) => {
    const eye = mesh(new THREE.SphereGeometry(0.01, 6, 6), dark);
    eye.position.set(side * 0.035, 0.185, 0.14);
    return eye;
  });
  const nose = mesh(new THREE.SphereGeometry(0.009, 6, 6), toy(0xe98aa8, 0.5));
  nose.position.set(0, 0.165, 0.155);
  group.add(body, head, ...ears, tail, ...eyes, nose);
  // Toy-sized, like the girl: big enough to spot from the overview.
  const size = 1.8;
  const home = { x: cell.x + 0.5, y: cell.y + 0.5 };
  group.position.set(home.x, 0, home.y);
  group.rotation.y = random() * Math.PI * 2;
  const stay = 14;
  let t = 0;
  // Once the train comes near, the hare bounds away from it and disappears.
  let fleeing: { t: number; dx: number; dy: number } | null = null;
  return {
    kind: "hare",
    object: group,
    update(seconds, locomotive) {
      t += seconds;
      if (!fleeing) {
        const near = locomotive && Math.hypot(locomotive.x - home.x, locomotive.y - home.y) < 1.8;
        if (near || t > stay) {
          const awayX = locomotive ? home.x - locomotive.x : Math.cos(group.rotation.y);
          const awayY = locomotive ? home.y - locomotive.y : Math.sin(group.rotation.y);
          const length = Math.hypot(awayX, awayY) || 1;
          fleeing = { t: 0, dx: awayX / length, dy: awayY / length };
          group.rotation.y = Math.atan2(fleeing.dx, fleeing.dy);
        } else {
          // Sitting: an ear twitch and a little sniff.
          const appear = Math.min(1, t / 0.4);
          group.scale.setScalar(size * smooth(appear));
          head.position.y = 0.17 + Math.sin(t * 9) * 0.004;
          const [first] = ears;
          if (first) first.rotation.x = -0.25 + Math.max(0, Math.sin(t * 2.3) - 0.85) * 1.6;
          return true;
        }
      }
      fleeing.t += seconds;
      const hops = fleeing.t * 3.2;
      const travel = fleeing.t * 1.6;
      group.position.set(
        home.x + fleeing.dx * travel,
        Math.abs(Math.sin(hops * Math.PI)) * 0.25,
        home.y + fleeing.dy * travel,
      );
      group.scale.setScalar(size * Math.max(0, 1 - Math.max(0, fleeing.t - 0.9) / 0.4));
      return fleeing.t < 1.3;
    },
  };
}

// ---- 4. Plane towing a banner ------------------------------------------------------------

function bannerTexture(text: string): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#fffaf0";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#d93623";
    context.lineWidth = 8;
    context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    context.fillStyle = "#c22d1c";
    context.font = "bold 54px 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, canvas.width / 2, canvas.height / 2 + 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Banner text, Polish UI copy. */
export const BANNER_TEXT = "Brawo maszynisto!";

function plane(random: () => number): Running {
  const group = new THREE.Group();
  const aircraft = new THREE.Group();
  const red = toy(0xd93623, 0.5);
  const cream = toy(0xfff4dc, 0.6);
  const grey = toy(0x3d3f48, 0.5);
  // Nose points +X (direction of flight).
  const fuselage = mesh(new THREE.CapsuleGeometry(0.07, 0.36, 6, 12), red);
  fuselage.rotation.z = Math.PI / 2;
  const wing = mesh(new THREE.BoxGeometry(0.16, 0.025, 0.7), cream);
  wing.position.set(0.04, 0.0, 0);
  const tailWing = mesh(new THREE.BoxGeometry(0.08, 0.02, 0.26), cream);
  tailWing.position.set(-0.22, 0.02, 0);
  const fin = mesh(new THREE.BoxGeometry(0.08, 0.12, 0.02), red);
  fin.position.set(-0.23, 0.08, 0);
  const cockpit = mesh(new THREE.SphereGeometry(0.05, 10, 8), toy(0x8bd6fa, 0.2));
  cockpit.position.set(0.04, 0.06, 0);
  const propeller = mesh(new THREE.BoxGeometry(0.012, 0.22, 0.03), grey);
  propeller.position.set(0.26, 0, 0);
  aircraft.add(fuselage, wing, tailWing, fin, cockpit, propeller);
  const texture = bannerTexture(BANNER_TEXT);
  const banner = mesh(
    new THREE.PlaneGeometry(2.4, 0.45),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, side: THREE.DoubleSide }),
  );
  // Trails behind the plane, facing the viewer (+Z) so it reads left to right.
  banner.position.set(-1.75, -0.05, 0);
  const towline = mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.3, 4),
    new THREE.MeshBasicMaterial({ color: 0x5b4632 }),
  );
  towline.rotation.z = Math.PI / 2;
  towline.position.set(-0.4, -0.02, 0);
  group.add(aircraft, banner, towline);
  // Large enough for the banner to read from the overview.
  group.scale.setScalar(1.8);
  const z = 0.5 + random();
  const height = 2.8 + random() * 0.3;
  const duration = 11;
  let t = 0;
  return {
    kind: "plane",
    object: group,
    update(seconds) {
      t += seconds;
      group.position.set(-7 + 34 * (t / duration), height + Math.sin(t * 1.7) * 0.06, z);
      propeller.rotation.x = t * 40;
      // The banner ripples a little.
      banner.rotation.y = Math.sin(t * 5) * 0.06;
      return t < duration;
    },
    dispose() {
      texture.dispose();
    },
  };
}

// ---- 5. Butterflies ----------------------------------------------------------------------

function butterflies(cell: Cell, random: () => number): Running {
  const group = new THREE.Group();
  const centre = { x: cell.x + 0.5, y: cell.y + 0.5 };
  group.position.set(centre.x, 0, centre.y);
  const colours = [0xf09a45, 0xf4d35e, 0x5fa8e8, 0xec7fa6, 0xffffff];
  const wing = new THREE.CircleGeometry(0.045, 12);
  const flock = colours.map((colour, index) => {
    const material = new THREE.MeshStandardMaterial({
      color: colour,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const bug = new THREE.Group();
    const wings = [-1, 1].map((side) => {
      const hinge = new THREE.Group();
      const upper = mesh(wing, material);
      upper.scale.set(1, 1.2, 1);
      upper.position.set(side * 0.045, 0.01, 0);
      const lower = mesh(wing, material);
      lower.scale.setScalar(0.7);
      lower.position.set(side * 0.035, -0.035, 0);
      hinge.add(upper, lower);
      // Wings lie flat (in XZ) and fold up about the body axis.
      hinge.rotation.x = -Math.PI / 2;
      return { hinge, side };
    });
    const body = mesh(new THREE.CapsuleGeometry(0.008, 0.05, 4, 6), toy(0x2a211c, 0.6));
    body.rotation.x = Math.PI / 2;
    bug.add(body, ...wings.map(({ hinge }) => hinge));
    group.add(bug);
    return {
      bug,
      wings,
      speed: 0.6 + random() * 0.5,
      phase: random() * Math.PI * 2,
      radius: 0.4 + random() * 0.4,
      height: 0.6 + random() * 0.5,
      flap: 14 + random() * 6,
      tilt: index * 0.7,
    };
  });
  const duration = 15;
  let t = 0;
  return {
    kind: "butterflies",
    object: group,
    update(seconds) {
      t += seconds;
      const scale = presence(t, duration, 0.8);
      for (const b of flock) {
        const a = t * b.speed + b.phase;
        // A wandering loop round the tree.
        const x = Math.cos(a) * b.radius + Math.sin(a * 2.3 + b.tilt) * 0.12;
        const z = Math.sin(a) * b.radius * 0.8 + Math.cos(a * 1.7) * 0.1;
        const y = b.height + Math.sin(a * 3.1) * 0.12;
        b.bug.position.set(x, y, z);
        b.bug.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2;
        b.bug.scale.setScalar(scale * 2);
        const fold = (Math.sin(t * b.flap + b.phase) * 0.5 + 0.5) * 1.2;
        for (const { hinge, side } of b.wings) hinge.rotation.z = side * fold;
      }
      return t < duration;
    },
  };
}

function disposeTree(object: THREE.Object3D): void {
  const seen = new Set<unknown>();
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const geometry = child.geometry as THREE.BufferGeometry;
    if (!seen.has(geometry)) {
      seen.add(geometry);
      geometry.dispose();
    }
    const materials = (
      Array.isArray(child.material) ? child.material : [child.material]
    ) as THREE.Material[];
    for (const material of materials) {
      if (!seen.has(material)) {
        seen.add(material);
        material.dispose();
      }
    }
  });
}

export interface AmbientStart {
  readonly kind: AmbientKind;
  /** Board cell for the hare or the butterflies. */
  readonly cell: Cell | null;
  readonly season: Season;
}

export class AmbientView {
  readonly group = new THREE.Group();
  private current: Running | null = null;

  constructor(private readonly random: () => number = Math.random) {
    this.group.name = "ambient";
  }

  /** The event now showing, or null. */
  get active(): AmbientKind | null {
    return this.current?.kind ?? null;
  }

  start({ kind, cell, season }: AmbientStart): void {
    this.clear();
    const r = this.random;
    let running: Running | null = null;
    if (kind === "balloon") running = balloon(r);
    else if (kind === "birds") running = birds(r);
    else if (kind === "plane") running = plane(r);
    else if (kind === "hare" && cell) running = hare(cell, season, r);
    else if (kind === "butterflies" && cell) running = butterflies(cell, r);
    if (!running) return;
    this.current = running;
    this.group.add(running.object);
    running.update(0, null);
  }

  update(seconds: number, locomotive: Point | null): void {
    const running = this.current;
    if (!running) return;
    if (!running.update(seconds, locomotive)) this.clear();
  }

  clear(): void {
    const running = this.current;
    if (!running) return;
    this.group.remove(running.object);
    disposeTree(running.object);
    running.dispose?.();
    this.current = null;
  }
}
