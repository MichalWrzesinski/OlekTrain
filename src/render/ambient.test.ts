import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { soundStart } from "../game/ambient";
import {
  AmbientView,
  LOW_BEHIND,
  LOW_HEIGHT,
  SKY_CLEARANCE,
  SKY_DROP,
  SKY_GROWTH,
} from "./ambient";

describe("fly-by crossing times (TASK-044)", () => {
  for (const kind of ["plane", "sleigh", "birds"] as const) {
    it(`${kind} is over the middle of the board at its crossing time`, () => {
      const view = new AmbientView(() => 0.5);
      view.start({ kind, cell: null });
      const crossing = view.timing?.crossing ?? -1;
      expect(crossing).toBeGreaterThan(0);
      // Its 5 s sound starts after the event does and ends before it is over.
      expect(soundStart(crossing, 5)).toBeGreaterThan(0);
      const object = view.group.children[0]?.children[0];
      // Advance in frames to the crossing.
      for (let t = 0; t < crossing - 1e-9; t += 1 / 60) view.update(Math.min(1 / 60, crossing - t));
      expect(view.timing?.elapsed).toBeCloseTo(crossing, 5);
      expect(object?.position.x).toBeCloseTo(10, 1);
      for (let t = 0; t < 2.5; t += 1 / 60) view.update(1 / 60);
      expect(view.active).toBe(kind);
    });
  }
});

describe("sky events follow the camera (TASK-054)", () => {
  /** A Jedź-style camera: `pitch` degrees down, no yaw, `distance` back from the aim. */
  const camera = (fov: number, pitch: number, aim: [number, number], distance: number) => {
    const c = new THREE.PerspectiveCamera(fov, 16 / 9, 0.05, 500);
    const p = THREE.MathUtils.degToRad(pitch);
    c.rotation.set(-p, 0, 0);
    c.position.set(aim[0], Math.sin(p) * distance, aim[1] + Math.cos(p) * distance);
    c.updateMatrixWorld();
    return c;
  };
  const reference = camera(59.7, 36.54, [10, 9.98], 11.21);
  /** Screen position (normalised device units) and on-screen size of the flier. */
  const seen = (view: AmbientView, from: THREE.PerspectiveCamera) => {
    const flier = view.group.children[0]?.children[0];
    if (!flier) throw new Error("no flier");
    flier.updateWorldMatrix(true, false);
    const at = flier.getWorldPosition(new THREE.Vector3());
    const right = new THREE.Vector3(1, 0, 0)
      .applyQuaternion(from.quaternion)
      .multiplyScalar(new THREE.Vector3().setFromMatrixScale(flier.matrixWorld).x * 0.1);
    const centre = at.clone().project(from);
    const edge = at.clone().add(right).project(from);
    return { x: centre.x, y: centre.y, size: edge.x - centre.x, ground: at.y };
  };

  for (const [name, current, share] of [
    ["Cała mapa", camera(30, 45, [10, 6], 18), 18 / 11.21],
    ["Cała mapa on an iPhone", camera(30, 45, [10, 5], 15), 15 / 11.21],
  ] as const) {
    it(`a plane crosses the ${name} where it crosses the overview, larger and lower`, () => {
      const still = new AmbientView(() => 0.5);
      still.start({ kind: "plane", cell: null });
      const carried = new AmbientView(() => 0.5);
      carried.start({ kind: "plane", cell: null });
      carried.setSkyView({ kind: "carried", camera: current, reference, distance: share });
      for (let t = 0; t < 7; t += 0.5) {
        still.update(0.5);
        carried.update(0.5);
        const before = seen(still, reference);
        const after = seen(carried, current);
        expect(after.x).toBeCloseTo(before.x, 5);
        expect(after.y).toBeCloseTo(before.y - SKY_DROP, 5);
        expect(after.size / before.size).toBeCloseTo(SKY_GROWTH, 3);
        // In front of the island: well above the ground.
        expect(after.ground).toBeGreaterThan(0.3);
      }
    });
  }

  it("Śledzenie: the route stays on the board, lowered over the locomotive's row", () => {
    const still = new AmbientView(() => 0.5);
    still.start({ kind: "plane", cell: null });
    const low = new AmbientView(() => 0.5);
    low.start({ kind: "plane", cell: null });
    low.setSkyView({ kind: "low", locomotive: { x: 4, y: 6 }, engagement: 1 });
    const world = (view: AmbientView) => {
      const at = view.position(new THREE.Vector3());
      if (!at) throw new Error("no flier");
      return at;
    };
    for (let t = 0; t < 7; t += 0.5) {
      still.update(0.5);
      low.update(0.5);
      // The train moving on does not drag the flier along.
      low.setSkyView({ kind: "low", locomotive: { x: 4 + t, y: 6 + t / 3 }, engagement: 1 });
      const before = world(still);
      const after = world(low);
      expect(after.x).toBeCloseTo(before.x, 5);
      expect(after.z).toBeCloseTo(6 - LOW_BEHIND, 5);
      expect(Math.abs(after.y - LOW_HEIGHT)).toBeLessThan(0.15);
    }
  });

  it("Śledzenie at rest keeps the overview route; the balloon's basket stays above ground (TASK-056)", () => {
    const lowest = (view: AmbientView) => {
      view.group.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(view.group).min.y;
    };
    const still = new AmbientView(() => 0.5);
    still.start({ kind: "balloon", cell: null });
    const rest = new AmbientView(() => 0.5);
    rest.start({ kind: "balloon", cell: null });
    rest.setSkyView({ kind: "low", locomotive: { x: 4, y: 6 }, engagement: 0 });
    const close = new AmbientView(() => 0.5);
    close.start({ kind: "balloon", cell: null });
    close.setSkyView({ kind: "low", locomotive: { x: 4, y: 6 }, engagement: 1 });
    for (let t = 0; t < 7; t += 0.5) {
      for (const view of [still, rest, close]) view.update(0.5);
      const a = still.position(new THREE.Vector3());
      const b = rest.position(new THREE.Vector3());
      expect(b?.distanceTo(a ?? new THREE.Vector3())).toBeCloseTo(0, 5);
      expect(lowest(rest)).toBeGreaterThan(SKY_CLEARANCE - 1e-6);
      expect(lowest(close)).toBeGreaterThan(SKY_CLEARANCE - 1e-6);
    }
  });

  it("leaves the sky where it is without a camera to follow (the cab)", () => {
    const view = new AmbientView(() => 0.5);
    view.start({ kind: "plane", cell: null });
    view.setSkyView(null);
    view.update(1);
    expect(view.group.children[0]?.matrix.equals(new THREE.Matrix4())).toBe(true);
  });
});
