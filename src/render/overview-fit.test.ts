import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIT_MARGIN, fitOverview, type BoardBounds } from "./overview-fit";

const PITCH = THREE.MathUtils.degToRad(36.54);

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
  for (const [name, fov, aspect] of [
    ["desktop 16:9", 59.7, 16 / 9],
    ["iPhone landscape", 59.7, 2.16],
    ["iPad landscape", 66, 4 / 3],
  ] as const) {
    it(`fills the ${name} screen with the tracks within the margin`, () => {
      const e = extents(board, fov, aspect);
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
    const all = fitOverview(board, PITCH, 59.7, 16 / 9);
    const part = fitOverview({ minX: 4, maxX: 14, minY: 2, maxY: 8 }, PITCH, 59.7, 16 / 9);
    expect(part.distance).toBeLessThan(all.distance * 0.7);
    expect(part.target.x).toBeCloseTo(9, 0);
  });
});
