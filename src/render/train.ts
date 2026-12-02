import * as THREE from "three";
import type { CarPose } from "../game/simulation";
import { SMOKE, vehicleGeometry, vehicleMaterial, type VehicleId } from "./rolling-stock";

/** Rail top height (sleeper + rail), where the wheels rest. */
const RAIL_TOP = 0.075;
const MAX_PUFFS = 96;

interface Puff {
  sprite: THREE.Sprite;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  life: number;
  radius: number;
}

function puffTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.59, "rgba(255,255,255,0.69)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Rolling stock and smoke. Purely visual: it reads car poses from the simulation and never feeds
 * anything back, so smoke cannot change route timing (OT-11). Puffs are emitted at the
 * locomotive's chimney or exhaust and then rise and drift in world space.
 */
export class TrainView {
  readonly group = new THREE.Group();
  private readonly cars = new THREE.Group();
  private readonly smoke = new THREE.Group();
  private readonly puffs: Puff[] = [];
  private readonly texture = puffTexture();
  private key = "";
  private types: readonly VehicleId[] = [];
  private emission = 0;

  constructor(private readonly random: () => number = Math.random) {
    this.group.name = "train";
    this.group.add(this.cars, this.smoke);
  }

  update(types: readonly VehicleId[], poses: readonly CarPose[]): void {
    const key = types.join(",");
    if (key !== this.key) {
      this.cars.clear();
      for (const type of types)
        this.cars.add(new THREE.Mesh(vehicleGeometry(type), vehicleMaterial));
      this.key = key;
      this.types = types;
      this.resetSmoke();
    }
    poses.forEach((pose, index) => {
      const car = this.cars.children[index];
      if (!car) return;
      car.position.set(pose.x, RAIL_TOP, pose.y);
      // Local +X is the front; board (tx, ty) maps to world (x, z).
      car.rotation.y = Math.atan2(-pose.ty, pose.tx);
    });
    this.group.visible = poses.length > 0;
  }

  /** True when the current locomotive emits smoke (the view needs animation frames). */
  get smokes(): boolean {
    const locomotive = this.types[0];
    return locomotive !== undefined && SMOKE[locomotive] !== undefined;
  }

  /** Advance smoke by real elapsed seconds; `moving` selects the emission rate. */
  animateSmoke(seconds: number, moving: boolean): void {
    const locomotive = this.types[0];
    const style = locomotive ? SMOKE[locomotive] : undefined;
    const car = this.cars.children[0];
    if (!style || !car || !this.group.visible) return;
    car.updateMatrixWorld();
    this.emission += seconds * (moving ? style.active : style.idle);
    const [sx, sy, sz] = style.source;
    while (this.emission >= 1) {
      this.emission -= 1;
      const origin = new THREE.Vector3(sx, sz, sy).applyMatrix4(car.matrixWorld);
      this.emit(origin, style.life, style.radius, style.color, style.opacity);
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const puff = this.puffs[i];
      if (!puff) continue;
      puff.age += seconds;
      if (puff.age >= puff.life) {
        this.smoke.remove(puff.sprite);
        puff.sprite.material.dispose();
        this.puffs.splice(i, 1);
        continue;
      }
      const t = puff.age;
      puff.sprite.position.copy(puff.origin).addScaledVector(puff.velocity, t);
      const size = 2 * (puff.radius + t * 0.14);
      puff.sprite.scale.set(size, size, 1);
      const fade = (1 - t / puff.life) ** 1.35;
      puff.sprite.material.opacity = (puff.sprite.userData.opacity as number) * fade;
    }
  }

  private emit(
    origin: THREE.Vector3,
    life: number,
    radius: number,
    color: number,
    opacity: number,
  ) {
    if (this.puffs.length >= MAX_PUFFS) {
      const oldest = this.puffs.shift();
      if (oldest) {
        this.smoke.remove(oldest.sprite);
        oldest.sprite.material.dispose();
      }
    }
    const material = new THREE.SpriteMaterial({
      map: this.texture,
      color,
      transparent: true,
      depthWrite: false,
      opacity,
    });
    const sprite = new THREE.Sprite(material);
    sprite.userData.opacity = opacity;
    sprite.position.copy(origin);
    sprite.scale.setScalar(radius * 2);
    this.smoke.add(sprite);
    const r = this.random;
    // Prototype drift: board (vx, vy) and upward vz, mapped to world (x, z) and y.
    this.puffs.push({
      sprite,
      origin,
      velocity: new THREE.Vector3((r() - 0.28) * 0.32, 0.39 + r() * 0.5, (r() - 0.5) * 0.21),
      age: 0,
      life: life * (0.8 + r() * 0.4),
      radius: radius * (0.85 + r() * 0.45),
    });
  }

  resetSmoke(): void {
    for (const puff of this.puffs) {
      this.smoke.remove(puff.sprite);
      puff.sprite.material.dispose();
    }
    this.puffs.length = 0;
    this.emission = 0;
  }

  hide(): void {
    this.group.visible = false;
    this.resetSmoke();
  }
}
