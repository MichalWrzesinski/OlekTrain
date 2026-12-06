import * as THREE from "three";
import { seededRandom } from "../game/presets";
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
/** Differently shaped puff pictures; each puff picks one at random. */
const PUFF_SHAPES = 4;
/** Texture size in pixels (square). */
const PUFF_PIXELS = 128;
/** Seed of the puff shapes players see. */
export const PUFF_SEED = 11;
/** How far the rim grows past the lumps, in the unit square. */
export const PUFF_RIM = 0.016;
/** Bottom of the puff picture (unit square, y up), anchored on the emitter. */
const PUFF_BASE = 0.06;

/** One round lump of a puff, in the unit square. */
export interface Lump {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/**
 * An uneven, roughly round puff of smoke as overlapping lumps: a central body and a ring of
 * bulges of varying size and spacing. Everything stays inside the circle inscribed in the unit
 * square (centre 0.5, 0.5, radius 0.5 minus a small margin for the rim).
 */
export function puffLumps(random: () => number): Lump[] {
  const lumps: Lump[] = [{ x: 0.5, y: 0.5, r: 0.27 + random() * 0.04 }];
  const count = 6 + Math.floor(random() * 3);
  const start = random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const angle = start + ((i + (random() - 0.5) * 0.5) / count) * Math.PI * 2;
    const r = 0.11 + random() * 0.09;
    // Push each bulge out until it touches the bounding circle, sometimes a little short of it.
    const distance = 0.46 - r - random() * 0.06;
    lumps.push({ x: 0.5 + Math.cos(angle) * distance, y: 0.5 + Math.sin(angle) * distance, r });
  }
  return lumps;
}

/**
 * A puff picture in the palette of the sky clouds: cream top, pale blue underside, a soft blue
 * rim and a white highlight on the upper lumps.
 */
function puffTexture(random: () => number): THREE.Texture {
  const size = PUFF_PIXELS;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const lumps = puffLumps(random);
    // Canvas y runs down; the lumps use y up.
    const shape = (grow: number) => {
      context.beginPath();
      for (const { x, y, r } of lumps) {
        context.moveTo((x + r + grow) * size, (1 - y) * size);
        context.arc(x * size, (1 - y) * size, (r + grow) * size, 0, Math.PI * 2);
      }
    };
    const rim = context.createLinearGradient(0, 0, 0, size);
    rim.addColorStop(0, "rgba(255,254,250,0.9)");
    rim.addColorStop(1, "rgba(107,154,209,0.75)");
    shape(PUFF_RIM);
    context.fillStyle = rim;
    context.fill();
    const body = context.createLinearGradient(0, 0, 0, size);
    body.addColorStop(0, "#fffef2");
    body.addColorStop(0.45, "#fff9ed");
    body.addColorStop(0.75, "#e0eefc");
    body.addColorStop(1, "#a7c7ed");
    shape(0);
    context.fillStyle = body;
    context.fill();
    // Highlights on the lumps facing up and to the left.
    context.lineCap = "round";
    context.lineWidth = size * 0.035;
    context.strokeStyle = "rgba(255,255,252,0.95)";
    for (const { x, y, r } of lumps) {
      if (y < 0.55) continue;
      context.beginPath();
      context.arc(x * size, (1 - y) * size, r * size * 0.68, Math.PI * 1.08, Math.PI * 1.42);
      context.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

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
  private readonly textures: THREE.Texture[];
  private key = "";
  private types: readonly VehicleId[] = [];
  private emission = 0;
  /** Materials of finished puffs, reused for new ones instead of made and dropped each time. */
  private readonly spare: THREE.SpriteMaterial[] = [];

  constructor(private readonly random: () => number = Math.random) {
    // Fixed shapes, so the look does not depend on the session's random source.
    const shapes = seededRandom(PUFF_SEED);
    this.textures = Array.from({ length: PUFF_SHAPES }, () => puffTexture(shapes));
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
        this.retire(puff);
        this.puffs.splice(i, 1);
        continue;
      }
      const t = puff.age;
      puff.sprite.position.copy(puff.origin).addScaledVector(puff.velocity, t);
      const size = puff.size + t * puff.growth;
      puff.sprite.scale.set(size, size, 1);
      puff.sprite.material.opacity = cloudOpacity(t / puff.life);
    }
  }

  private emit(origin: THREE.Vector3, style: SmokeStyle) {
    if (this.puffs.length >= MAX_PUFFS) {
      const oldest = this.puffs.shift();
      if (oldest) this.retire(oldest);
    }
    const r = this.random;
    const material =
      this.spare.pop() ?? new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    material.map = this.textures[Math.floor(r() * this.textures.length)] ?? null;
    material.color.set(style.color);
    material.opacity = 1;
    // A slight tilt so consecutive puffs do not look stamped.
    material.rotation = (r() - 0.5) * 0.4;
    const sprite = new THREE.Sprite(material);
    // Anchor the bottom of the puff on the emitter, so it rises out of the chimney.
    sprite.center.set(0.5, PUFF_BASE);
    sprite.position.copy(origin);
    sprite.scale.set(style.size, style.size, 1);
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
    for (const puff of this.puffs) this.retire(puff);
    this.puffs.length = 0;
    this.emission = 0;
  }

  /** Take a puff off the scene and keep its material for the next one. */
  private retire(puff: Puff): void {
    this.smoke.remove(puff.sprite);
    this.spare.push(puff.sprite.material);
  }

  hide(): void {
    this.group.visible = false;
    this.resetSmoke();
  }
}
