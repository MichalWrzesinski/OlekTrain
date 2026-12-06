import * as THREE from "three";

/**
 * The sheep in the pens (owner change 2026-12-06, TASK-054): each a round woolly body, a dark
 * head and four dark legs, drawn as three instanced meshes for all pens together. They move
 * gently: each turns a little to and fro, shuffles a few centimetres and now and then lowers its
 * head to graze. Purely visual; the geometries and materials are shared for the app's lifetime.
 */

const wool = new THREE.MeshStandardMaterial({
  color: 0xf7f3ea,
  roughness: 0.95,
  flatShading: true,
});
const dark = new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.8 });
const bodyShape = new THREE.IcosahedronGeometry(0.1, 1).scale(1.3, 0.95, 1);
const headShape = new THREE.BoxGeometry(0.075, 0.07, 0.065);
const legShape = new THREE.BoxGeometry(0.025, 0.1, 0.025);

/** Body centre height, head offset (forward +X, up) and the leg spots under the body. */
const BODY_Y = 0.17;
const HEAD = { x: 0.14, y: 0.2 };
const LEGS = [
  [0.06, 0.045],
  [0.06, -0.045],
  [-0.06, 0.045],
  [-0.06, -0.045],
] as const;

/** Where the five sheep of a pen stand (from its centre) and which way each faces. */
export const SHEEP_SPOTS = [
  [-0.32, -0.38, -1.4],
  [0.3, -0.42, 2.6],
  [0.42, 0.18, 0.4],
  [-0.38, 0.28, -0.3],
  [0.02, -0.02, 1.9],
] as const;

/** Gentle motion: radians of turning, metres of shuffling and of the head's dip to graze. */
export const SHEEP_MOTION = { turn: 0.35, shuffle: 0.025, graze: 0.08 } as const;

interface Sheep {
  x: number;
  z: number;
  heading: number;
  phase: number;
}

export class SheepFlock {
  readonly group = new THREE.Group();
  private readonly sheep: Sheep[];
  private readonly bodies: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly legs: THREE.InstancedMesh;
  private time = 0;
  private readonly frame = new THREE.Matrix4();
  private readonly part = new THREE.Matrix4();

  /** `pens` are the pen centres in board units. */
  constructor(pens: readonly { x: number; y: number }[]) {
    this.group.name = "sheep";
    this.sheep = pens.flatMap((pen, p) =>
      SHEEP_SPOTS.map(([x, z, heading], i) => ({
        x: pen.x + x,
        z: pen.y + z,
        heading,
        phase: p * 1.7 + i * 2.3,
      })),
    );
    const count = this.sheep.length;
    this.bodies = new THREE.InstancedMesh(bodyShape, wool, count);
    this.heads = new THREE.InstancedMesh(headShape, dark, count);
    this.legs = new THREE.InstancedMesh(legShape, dark, count * LEGS.length);
    for (const mesh of [this.bodies, this.heads, this.legs]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
    }
    this.update(0);
  }

  /** Advance the motion by `seconds`. */
  update(seconds: number): void {
    this.time += Math.max(0, seconds);
    const t = this.time;
    this.sheep.forEach((sheep, i) => {
      const turn = sheep.heading + SHEEP_MOTION.turn * Math.sin(0.25 * t + sheep.phase);
      const x = sheep.x + SHEEP_MOTION.shuffle * Math.cos(0.2 * t + sheep.phase);
      const z = sheep.z + SHEEP_MOTION.shuffle * Math.sin(0.2 * t + sheep.phase);
      // Grazing: the head goes down for part of a slow cycle, smoothly.
      const cycle = Math.max(0, Math.sin(0.45 * t + sheep.phase * 1.3));
      const graze = cycle * cycle * (3 - 2 * cycle);
      this.frame.makeRotationY(turn).setPosition(x, 0, z);
      this.bodies.setMatrixAt(i, this.part.makeTranslation(0, BODY_Y, 0).premultiply(this.frame));
      this.heads.setMatrixAt(
        i,
        this.part
          .makeTranslation(HEAD.x + 0.015 * graze, HEAD.y - SHEEP_MOTION.graze * graze, 0)
          .premultiply(this.frame),
      );
      LEGS.forEach(([lx, lz], leg) => {
        this.legs.setMatrixAt(
          i * LEGS.length + leg,
          this.part.makeTranslation(lx, 0.05, lz).premultiply(this.frame),
        );
      });
    });
    for (const mesh of [this.bodies, this.heads, this.legs]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  /** Board positions of the sheep now (for tests). */
  get positions(): { x: number; y: number; heading: number }[] {
    const at = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    return this.sheep.map((_, i) => {
      this.bodies.getMatrixAt(i, this.part);
      this.part.decompose(at, turn, scale);
      return { x: at.x, y: at.z, heading: new THREE.Euler().setFromQuaternion(turn).y };
    });
  }
}
