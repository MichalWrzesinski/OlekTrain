import * as THREE from "three";
import type { AmbientKind } from "../game/ambient";
import { BOARD_COLUMNS } from "../game/board";
import type { Cell } from "../game/figure";

/**
 * Ambient events in Jedź, built from primitives in the toy style. Each event owns its objects
 * and an `update` that returns false when it is over; the view then disposes of it. Purely
 * visual: nothing here feeds back into the simulation.
 */

interface Running {
  readonly kind: AmbientKind;
  readonly object: THREE.Object3D;
  /** Advance by `seconds`; false once finished. */
  update(seconds: number): boolean;
  /** Seconds into the event when a fly-by passes the middle of the board (for its sound). */
  readonly crossing?: number;
}

/** World x of the middle of the board (board x = world X). */
const MIDDLE = BOARD_COLUMNS / 2;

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
    crossing: ((24 - MIDDLE) / 30) * duration,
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

// ---- 3. Plane -------------------------------------------------------------------------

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
  group.add(aircraft);
  // Big enough to spot from the overview; it flies alone (the banner was removed 2026-12-05).
  group.scale.setScalar(2.6);
  const z = 1 + random();
  const height = 2.4 + random() * 0.3;
  // From well off the left edge to well off the right edge of the overview (the view is about
  // ±17 units wide at the plane's depth, more on wider screens), so it never pops in or out.
  const duration = 14;
  let t = 0;
  return {
    kind: "plane",
    object: group,
    crossing: ((MIDDLE + 14) / 48) * duration,
    update(seconds) {
      t += seconds;
      group.position.set(-14 + 48 * (t / duration), height + Math.sin(t * 1.7) * 0.06, z);
      // A gentle rock of the wings.
      aircraft.rotation.x = Math.sin(t * 1.3) * 0.08;
      propeller.rotation.x = t * 40;
      return t < duration;
    },
  };
}

// ---- 4. Santa's sleigh with reindeer (winter) ----------------------------------------------

/** One reindeer, nose +X; returns the group and its legs for the gallop. */
function reindeer(lead: boolean) {
  const group = new THREE.Group();
  const fur = toy(0x8a5a33, 0.8);
  const pale = toy(0xe9d6b8, 0.85);
  const antler = toy(0x5b3a1e, 0.8);
  const body = mesh(new THREE.CapsuleGeometry(0.05, 0.14, 4, 10), fur);
  body.rotation.z = Math.PI / 2;
  const neck = mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.09, 8), fur);
  neck.position.set(0.1, 0.06, 0);
  neck.rotation.z = -0.6;
  const head = mesh(new THREE.SphereGeometry(0.038, 10, 8), fur);
  head.scale.set(1.35, 0.9, 0.9);
  head.position.set(0.14, 0.11, 0);
  const nose = mesh(
    new THREE.SphereGeometry(lead ? 0.017 : 0.012, 8, 6),
    lead ? toy(0xff2a1f, 0.3) : toy(0x2a211c, 0.4),
  );
  nose.position.set(0.19, 0.105, 0);
  const tail = mesh(new THREE.SphereGeometry(0.02, 6, 5), pale);
  tail.position.set(-0.12, 0.02, 0);
  group.add(body, neck, head, nose, tail);
  for (const side of [-1, 1]) {
    const beam = mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.08, 5), antler);
    beam.position.set(0.12, 0.17, side * 0.025);
    beam.rotation.set(side * 0.5, 0, 0.3);
    const tine = mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.04, 5), antler);
    tine.position.set(0.14, 0.19, side * 0.04);
    tine.rotation.set(side * 0.2, 0, -0.6);
    group.add(beam, tine);
  }
  const legs = [-1, 1].flatMap((end) =>
    [-1, 1].map((side) => {
      const hip = new THREE.Group();
      hip.position.set(end * 0.07, -0.03, side * 0.03);
      const leg = mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.09, 6), fur);
      leg.position.y = -0.045;
      hip.add(leg);
      group.add(hip);
      return { hip, end };
    }),
  );
  return { group, legs };
}

function sleigh(random: () => number): Running {
  const group = new THREE.Group();
  const red = toy(0xd93623, 0.5);
  const gold = toy(0xf4c542, 0.4);
  const white = toy(0xfffaf0, 0.9);
  const skin = toy(0xf4c7a1, 0.7);
  const sack = toy(0x8a6a3e, 0.85);
  const harness = toy(0x5b3a1e, 0.8);
  // The sleigh: a red body with a curled front, gold runners.
  const ride = new THREE.Group();
  const box = mesh(new THREE.BoxGeometry(0.3, 0.1, 0.18), red);
  box.position.y = 0.08;
  const back = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.18), red);
  back.position.set(-0.14, 0.17, 0);
  const curl = mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 12, Math.PI), red);
  curl.position.set(0.16, 0.1, 0);
  curl.rotation.z = -Math.PI / 2;
  ride.add(box, back, curl);
  for (const side of [-1, 1]) {
    const runner = mesh(new THREE.BoxGeometry(0.36, 0.012, 0.012), gold);
    runner.position.set(0.01, 0.005, side * 0.08);
    const tip = mesh(new THREE.TorusGeometry(0.03, 0.006, 5, 10, Math.PI), gold);
    tip.position.set(0.19, 0.035, side * 0.08);
    tip.rotation.z = -Math.PI / 2;
    const post = mesh(new THREE.BoxGeometry(0.01, 0.05, 0.01), gold);
    post.position.set(-0.08, 0.03, side * 0.08);
    const post2 = post.clone();
    post2.position.x = 0.08;
    ride.add(runner, tip, post, post2);
  }
  // Santa: red coat, white beard and trim, a red hat with a white bobble.
  const santa = new THREE.Group();
  const coat = mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.12, 12), red);
  coat.position.y = 0.19;
  const trim = mesh(new THREE.TorusGeometry(0.063, 0.01, 6, 14), white);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.135;
  const face = mesh(new THREE.SphereGeometry(0.04, 12, 10), skin);
  face.position.y = 0.285;
  const beard = mesh(new THREE.SphereGeometry(0.038, 10, 8), white);
  beard.scale.set(0.8, 1, 1);
  beard.position.set(0.022, 0.26, 0);
  const hat = mesh(new THREE.ConeGeometry(0.038, 0.08, 12), red);
  hat.position.set(-0.005, 0.345, 0);
  hat.rotation.z = 0.35;
  const brim = mesh(new THREE.TorusGeometry(0.036, 0.01, 6, 14), white);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.31;
  const bobble = mesh(new THREE.SphereGeometry(0.014, 8, 6), white);
  bobble.position.set(-0.02, 0.385, 0);
  santa.add(coat, trim, face, beard, hat, brim, bobble);
  santa.position.x = -0.03;
  const bag = mesh(new THREE.SphereGeometry(0.06, 10, 8), sack);
  bag.scale.set(0.9, 1.1, 0.9);
  bag.position.set(-0.1, 0.18, 0);
  ride.add(santa, bag);
  // Two pairs of reindeer ahead, the lead pair with red noses, on reins.
  const team = [
    { x: 0.5, z: -0.06, lead: false },
    { x: 0.5, z: 0.06, lead: false },
    { x: 0.82, z: -0.06, lead: true },
    { x: 0.82, z: 0.06, lead: true },
  ].map(({ x, z, lead }) => {
    const deer = reindeer(lead);
    deer.group.position.set(x, 0.12, z);
    return deer;
  });
  const reins = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.7, 4), harness);
  reins.rotation.z = Math.PI / 2;
  reins.position.set(0.52, 0.17, 0);
  group.add(ride, reins, ...team.map((deer) => deer.group));
  group.scale.setScalar(2.2);
  const z = 1 + random();
  const height = 2.3 + random() * 0.3;
  // Enters and leaves beyond the edges of the overview, like the plane.
  const duration = 16;
  let t = 0;
  return {
    kind: "sleigh",
    object: group,
    crossing: ((MIDDLE + 16) / 50) * duration,
    update(seconds) {
      t += seconds;
      // Flies across like the plane, rising and dipping gently.
      group.position.set(-16 + 50 * (t / duration), height + Math.sin(t * 1.6) * 0.08, z);
      group.rotation.z = Math.cos(t * 1.6) * 0.05;
      // Gallop: front and back legs swing in opposite phase, each deer a little out of step.
      team.forEach(({ group: deer, legs }, index) => {
        const phase = t * 11 + index * 0.9;
        deer.position.y = 0.12 + Math.abs(Math.sin(phase)) * 0.02;
        for (const { hip, end } of legs) hip.rotation.z = Math.sin(phase) * 0.7 * end;
      });
      return t < duration;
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

/** The camera the sky events follow (see `AmbientView.setSkyView`). */
export type SkyView =
  | {
      /** Cała mapa: carried with the camera. */
      readonly kind: "carried";
      readonly camera: THREE.PerspectiveCamera;
      readonly reference: THREE.PerspectiveCamera;
      /** The camera's distance from its aim as a share of the overview's. */
      readonly distance: number;
    }
  | {
      /** Śledzenie: the usual route, lowered over the row of the locomotive (board units). */
      readonly kind: "low";
      readonly locomotive: { readonly x: number; readonly y: number };
      /** How far the camera has closed in, 0 (the overview framing) to 1 (the close-up). */
      readonly engagement: number;
    };

export interface AmbientStart {
  readonly kind: AmbientKind;
  /** Board cell for the butterflies. */
  readonly cell: Cell | null;
}

/** Share of the camera's distance kept by the sky lane (lower: nearer the camera, higher up). */
export const SKY_NEARNESS = 0.6;
/** Sky events away from the overview are this much larger, and this share of the screen lower. */
export const SKY_GROWTH = 1.6;
export const SKY_DROP = 0.15;
/**
 * Śledzenie: the flier keeps its route across the board but flies this high and this far behind
 * the locomotive's row when it starts (or when the camera changes to Śledzenie), so it passes
 * through the close-up, at least in part, without moving with the train (owner change
 * 2026-12-06: carried along it looked artificial).
 */
export const LOW_HEIGHT = 0.85;
export const LOW_BEHIND = 0.5;
/**
 * Lowest a sky event's underside may go above the island top (world units). Śledzenie at rest
 * shows the overview framing, so the lowering grows with the zoom only (owner report
 * 2026-12-06, TASK-056: the balloon's basket sank under the map after Buduj → Jedź).
 */
export const SKY_CLEARANCE = 0.35;

/**
 * Sky events (everything but the butterflies) are laid out for the fixed Jedź overview (the
 * reference camera), where they cross the upper part of the screen. Closer or steeper cameras
 * would leave them above the view (owner report 2026-12-06, TASK-054). In Cała mapa a carrier
 * carries them along with the camera: each frame the flier keeps its overview position on
 * screen, at `SKY_NEARNESS` of the camera's distance, so it passes in front of the island. In
 * Śledzenie the route stays fixed on the board but is lowered over the locomotive's row
 * (`LOW_HEIGHT`, `LOW_BEHIND`). The cab view, which shows them already, keeps them as they are.
 */
export class AmbientView {
  readonly group = new THREE.Group();
  /** Holds the sky events; its matrix maps the overview's sky into the current view. */
  private readonly sky = new THREE.Group();
  private current: Running | null = null;
  private elapsed = 0;
  private view: SkyView | null = null;
  /** Śledzenie: the lift and shift of the current event's route, fixed once chosen. */
  private low: { up: number; back: number } | null = null;
  /** How far the current event reaches below its centre, in its route's units. */
  private reach = 0;
  private readonly local = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly step = new THREE.Matrix4();

  constructor(private readonly random: () => number = Math.random) {
    this.group.name = "ambient";
    this.sky.matrixAutoUpdate = false;
    this.group.add(this.sky);
  }

  /**
   * The camera the sky follows: the current Jedź camera, the reference (overview) camera and the
   * current camera's distance from its aim over the overview's. Null leaves the sky in place.
   */
  setSkyView(view: SkyView | null): void {
    this.view = view;
    this.carry();
  }

  private carry(): void {
    const view = this.view;
    const running = this.current;
    if (!view || !running || running.object.parent !== this.sky) {
      this.low = null;
      this.sky.matrix.identity();
      this.sky.matrixWorldNeedsUpdate = true;
      return;
    }
    if (view.kind === "low") {
      this.low ??= {
        up: LOW_HEIGHT - running.object.position.y,
        back: view.locomotive.y - LOW_BEHIND - running.object.position.z,
      };
      const share = Math.max(0, Math.min(1, view.engagement));
      this.sky.matrix.makeTranslation(0, this.low.up * share, this.low.back * share);
      this.keepClear(running.object);
      return;
    }
    // Another camera chooses the low route afresh when it comes back.
    this.low = null;
    const { camera, reference, distance } = view;
    const half = (fov: number) => Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const nearness = SKY_NEARNESS * distance;
    const size = (nearness * half(camera.fov)) / half(reference.fov);
    // In the overview's view space the flier sits at p. In the current view it goes to q: the
    // same place on screen at `nearness` of its depth (size / nearness is the ratio of the
    // lenses), dropped by `SKY_DROP` of the screen; the object is `SKY_GROWTH` times larger.
    const p = this.local.copy(running.object.position).applyMatrix4(reference.matrixWorldInverse);
    const depth = -p.z * nearness;
    const scale = size * SKY_GROWTH;
    this.matrix
      .copy(camera.matrixWorld)
      .multiply(
        this.step.makeTranslation(
          p.x * (size - scale),
          p.y * (size - scale) - SKY_DROP * depth * half(camera.fov),
          p.z * (nearness - scale),
        ),
      )
      .multiply(this.step.makeScale(scale, scale, scale))
      .multiply(reference.matrixWorldInverse);
    this.sky.matrix.copy(this.matrix);
    this.keepClear(running.object);
  }

  /** Lift the carrier, if need be, so the event's underside stays `SKY_CLEARANCE` up. */
  private keepClear(object: THREE.Object3D): void {
    const bottom = this.local
      .copy(object.position)
      .setY(object.position.y - this.reach * object.scale.y)
      .applyMatrix4(this.sky.matrix);
    if (bottom.y < SKY_CLEARANCE) {
      this.sky.matrix.premultiply(this.step.makeTranslation(0, SKY_CLEARANCE - bottom.y, 0));
    }
    this.sky.matrixWorldNeedsUpdate = true;
  }

  /** World position of the event now showing (its centre), or null. */
  position(target: THREE.Vector3): THREE.Vector3 | null {
    const running = this.current;
    if (!running) return null;
    running.object.updateWorldMatrix(true, false);
    return running.object.getWorldPosition(target);
  }

  /** The event now showing, or null. */
  get active(): AmbientKind | null {
    return this.current?.kind ?? null;
  }

  /** The event showing with its age and fly-by crossing time, or null; for the sound cue. */
  get timing(): { kind: AmbientKind; elapsed: number; crossing: number | null } | null {
    const running = this.current;
    return running
      ? { kind: running.kind, elapsed: this.elapsed, crossing: running.crossing ?? null }
      : null;
  }

  start({ kind, cell }: AmbientStart): void {
    this.clear();
    const r = this.random;
    let running: Running | null = null;
    if (kind === "balloon") running = balloon(r);
    else if (kind === "birds") running = birds(r);
    else if (kind === "plane") running = plane(r);
    else if (kind === "sleigh") running = sleigh(r);
    else if (cell) running = butterflies(cell, r);
    if (!running) return;
    this.current = running;
    this.low = null;
    this.elapsed = 0;
    // Measured on its own, at unit scale, before it joins the carrier: its extent below its
    // centre (events grow in and out by scale, so `keepClear` applies the scale of the moment).
    const { object } = running;
    const placed = [
      object.position.clone(),
      object.quaternion.clone(),
      object.scale.clone(),
    ] as const;
    object.position.set(0, 0, 0);
    object.quaternion.identity();
    object.scale.setScalar(1);
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    object.position.copy(placed[0]);
    object.quaternion.copy(placed[1]);
    object.scale.copy(placed[2]);
    this.reach = box.isEmpty() ? 0 : Math.max(0, -box.min.y);
    running.update(0);
    (kind === "butterflies" ? this.group : this.sky).add(running.object);
    this.carry();
  }

  update(seconds: number): void {
    const running = this.current;
    if (!running) return;
    this.elapsed += seconds;
    if (!running.update(seconds)) this.clear();
    else this.carry();
  }

  clear(): void {
    const running = this.current;
    if (!running) return;
    running.object.removeFromParent();
    disposeTree(running.object);
    this.current = null;
  }
}
