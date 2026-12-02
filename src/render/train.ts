import * as THREE from "three";
import type { LocomotiveId, WagonId } from "../game/catalogue";
import type { CarPose } from "../game/simulation";

/**
 * Placeholder rolling stock (TASK-002): simple bodies in the catalogue colours, oriented to the
 * route. Detailed models and smoke follow in TASK-003.
 */
const COLORS: Record<LocomotiveId | WagonId, number> = {
  steam: 0xd93623,
  electric: 0x2676c4,
  diesel: 0x538a31,
  passenger: 0x2676c4,
  tank: 0xeba62c,
  coal: 0x538a31,
};
const wheels = new THREE.MeshStandardMaterial({ color: 0x28241f, roughness: 0.6 });

function vehicle(type: LocomotiveId | WagonId, leading: boolean): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: COLORS[type], roughness: 0.55 });
  const length = leading ? 0.42 : 0.4;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.2), body);
  shell.position.y = 0.14;
  group.add(shell);
  if (type === "steam") {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 10), wheels);
    chimney.position.set(0.14, 0.26, 0);
    group.add(chimney);
  }
  if (leading) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.2), body);
    cab.position.set(-0.13, 0.27, 0);
    group.add(cab);
  }
  for (const x of [-length / 3, length / 3]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 12), wheels);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(x, 0.07, 0);
    group.add(axle);
  }
  return group;
}

export class TrainView {
  readonly group = new THREE.Group();
  private key = "";

  constructor() {
    this.group.name = "train";
  }

  update(types: readonly (LocomotiveId | WagonId)[], poses: readonly CarPose[]): void {
    const key = types.join(",");
    if (key !== this.key) {
      this.group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        (object.geometry as THREE.BufferGeometry).dispose();
        if (object.material !== wheels) (object.material as THREE.Material).dispose();
      });
      this.group.clear();
      types.forEach((type, index) => this.group.add(vehicle(type, index === 0)));
      this.key = key;
    }
    poses.forEach((pose, index) => {
      const car = this.group.children[index];
      if (!car) return;
      car.position.set(pose.x, 0.05, pose.y);
      // Local +X is the front; board (tx, ty) maps to world (x, z).
      car.rotation.y = Math.atan2(-pose.ty, pose.tx);
    });
    this.group.visible = poses.length > 0;
  }

  hide(): void {
    this.group.visible = false;
  }
}
