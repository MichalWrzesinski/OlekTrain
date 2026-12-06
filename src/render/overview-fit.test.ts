import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIT_MARGIN, fitOverview, overviewFov, type BoardBounds } from "./overview-fit";

/** The shipped Cała mapa settings (stage.ts): 45° down, 30° lens, reference aspect 1000/562.8. */
const PITCH = THREE.MathUtils.degToRad(45);
const REFERENCE = 1000 / 562.8;
const fovFor = (aspect: number) => overviewFov(30, aspect, REFERENCE);

/** Screen extents (normalised device units) of the bounds' corners from the fitted camera. */
function extents(bounds: BoardBounds, fov: number, aspect: number) {
  const fit = fitOverview(bounds, PITCH, fov, aspect);
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 500);
  camera.rotation.set(-PITCH, 0, 0);
  camera.position
    .set(fit.target.x, 0, fit.target.y)
    .addScaledVector(new THREE.Vector3(0, Math.sin(PITCH), Math.cos(PITCH)), fit.distance);
  camera.updateMatrixWorld();
  const points = [bounds.minX, bounds.maxX].flatMap((x) =>
    [bounds.minY, bounds.maxY].flatMap((z) =>
      [0, 0.35].map((y) => new THREE.Vector3(x, y, z).project(camera)),
    ),
  );
  return {
    left: Math.min(...points.map((p) => p.x)),
    right: Math.max(...points.map((p) => p.x)),
    bottom: Math.min(...points.map((p) => p.y)),
    top: Math.max(...points.map((p) => p.y)),
  };
}

describe("Cała mapa fit (TASK-052)", () => {
  const board = { minX: 0, maxX: 20, minY: 0, maxY: 10 };
  for (const [name, aspect] of [
    ["desktop 16:9", 16 / 9],
    ["iPhone landscape", 2.16],
    ["iPad landscape", 4 / 3],
    ["phone portrait", 0.46],
  ] as const) {
    it(`fills the ${name} screen with the tracks within the margin`, () => {
      const e = extents(board, fovFor(aspect), aspect);
      const limit = 1 - FIT_MARGIN;
      for (const edge of [e.right, e.top, -e.left, -e.bottom]) {
        expect(edge).toBeLessThanOrEqual(limit + 1e-3);
      }
      // As close as it goes: the sides or the top and bottom touch the margin.
      expect(Math.max(e.right, Math.min(e.top, -e.bottom))).toBeCloseTo(limit, 2);
      expect(e.left + e.right).toBeCloseTo(0, 3);
    });
  }

  it("comes closer for tracks covering part of the board", () => {
    const fov = fovFor(16 / 9);
    const all = fitOverview(board, PITCH, fov, 16 / 9);
    const part = fitOverview({ minX: 4, maxX: 14, minY: 2, maxY: 8 }, PITCH, fov, 16 / 9);
    expect(part.distance).toBeLessThan(all.distance * 0.7);
    expect(part.target.x).toBeCloseTo(9, 0);
  });

  it("widens the lens only on screens narrower than the reference", () => {
    expect(fovFor(2.16)).toBeCloseTo(30, 6);
    expect(fovFor(REFERENCE)).toBeCloseTo(30, 6);
    expect(fovFor(4 / 3)).toBeGreaterThan(30);
    expect(fovFor(0.46)).toBeGreaterThan(fovFor(4 / 3));
  });

  it("keeps a finite view for bounds too large to fit", () => {
    const fit = fitOverview({ minX: -500, maxX: 500, minY: -500, maxY: 500 }, PITCH, 30, 16 / 9);
    expect(Number.isFinite(fit.distance)).toBe(true);
  });
});
