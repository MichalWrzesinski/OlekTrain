import * as THREE from "three";
import type { CarPose } from "../game/simulation";
import {
  SMOKE,
  vehicleGeometry,
  vehicleMaterial,
  type SmokeStyle,
  type VehicleId,
} from "./rolling-stock";

/** Rail top height (sleeper + rail), where the wheels rest. */
const RAIL_TOP = 0.075;
const MAX_PUFFS = 16;
/** Cloud outline from src/assets/chmura.svg (viewBox 360 × 172), so smoke matches the sky. */
const CLOUD_PATH =
  "M56 151C29 151 11 136 11 115c0-22 18-39 42-39 5 0 10 1 14 2 7-24 29-39 54-39 11 0 20 2 28 7 " +
  "12-24 36-36 61-36 34 0 59 20 66 46 6-2 14-3 20-2 28 2 46 18 51 39 5 20-3 36-16 46-14 11-27 " +
  "12-55 12Z";
const CLOUD_HIGHLIGHT =
  "M29 111c3-10 12-16 24-17M83 70c9-13 22-18 37-18m47-13c11-12 30-18 46-17m72 44c21-3 39 7 47 20";
const CLOUD_SHADE = "M57 132c18 6 46 7 65 7h158c21 0 35-3 45-10";
/** Width-to-height ratio of the cloud picture. */
const CLOUD_ASPECT = 360 / 172;
/** Fraction of a puff's life spent fully opaque before it fades away. */
const HOLD = 0.3;

/** Puff opacity over its life (0–1): fully opaque at first, then a smooth fade to nothing. */
export function cloudOpacity(progress: number): number {
  if (progress <= HOLD) return 1;
  const t = Math.min(1, (progress - HOLD) / (1 - HOLD));
  return 1 - t * t * (3 - 2 * t);
}

interface Puff {
  sprite: THREE.Sprite;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  growth: number;
}

/** The background cloud drawn into a canvas: cream top, pale blue underside, white highlights. */
function cloudTexture(): THREE.Texture {
  const width = 256;
  const height = Math.round(width / CLOUD_ASPECT);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context && typeof Path2D !== "undefined") {
    context.scale(width / 360, height / 172);
    const body = context.createLinearGradient(0, 3, 0, 151);
    body.addColorStop(0, "#fffef2");
    body.addColorStop(0.46, "#fff9ed");
    body.addColorStop(0.76, "#e0eefc");
    body.addColorStop(1, "#a7c7ed");
    const outline = new Path2D(CLOUD_PATH);
    context.fillStyle = body;
    context.fill(outline);
    const rim = context.createLinearGradient(0, 3, 0, 151);
    rim.addColorStop(0, "rgba(255,254,250,0.85)");
    rim.addColorStop(1, "rgba(107,154,209,0.6)");
    context.lineWidth = 2.5;
    context.strokeStyle = rim;
    context.stroke(outline);
    context.lineCap = "round";
    context.lineWidth = 5;
    context.strokeStyle = "rgba(255,254,250,0.92)";
    context.stroke(new Path2D(CLOUD_HIGHLIGHT));
    context.lineWidth = 3;
    context.strokeStyle = "rgba(131,175,220,0.27)";
    context.stroke(new Path2D(CLOUD_SHADE));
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
  private readonly texture = cloudTexture();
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
      this.emit(origin, style);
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
      const size = puff.size + t * puff.growth;
      puff.sprite.scale.set(size * CLOUD_ASPECT, size, 1);
      puff.sprite.material.opacity = cloudOpacity(t / puff.life);
    }
  }

  private emit(origin: THREE.Vector3, style: SmokeStyle) {
    if (this.puffs.length >= MAX_PUFFS) {
      const oldest = this.puffs.shift();
      if (oldest) {
        this.smoke.remove(oldest.sprite);
        oldest.sprite.material.dispose();
      }
    }
    const r = this.random;
    const material = new THREE.SpriteMaterial({
      map: this.texture,
      color: style.color,
      transparent: true,
      depthWrite: false,
      opacity: 1,
      // A slight tilt so consecutive puffs do not look stamped.
      rotation: (r() - 0.5) * 0.4,
    });
    const sprite = new THREE.Sprite(material);
    // Anchor the bottom of the outline (y 151 of 172) on the emitter, so the cloud rises out of
    // the chimney instead of covering it.
    sprite.center.set(0.5, (172 - 151) / 172);
    sprite.position.copy(origin);
    sprite.scale.set(style.size * CLOUD_ASPECT, style.size, 1);
    this.smoke.add(sprite);
    // Rise and drift a little back over the train, in world space.
    this.puffs.push({
      sprite,
      origin,
      velocity: new THREE.Vector3((r() - 0.5) * 0.16, 0.5 + r() * 0.16, (r() - 0.5) * 0.12),
      age: 0,
      life: style.life * (0.9 + r() * 0.2),
      size: style.size * (0.9 + r() * 0.25),
      growth: style.growth,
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
