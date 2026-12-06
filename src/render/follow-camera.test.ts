import { describe, expect, it } from "vitest";
import { FOLLOW, FollowCamera } from "./follow-camera";

const overview = { x: 10, y: 10 };

function run(
  camera: FollowCamera,
  seconds: number,
  train: { x: number; y: number },
  follow: boolean,
) {
  let moving = true;
  for (let t = 0; t < seconds; t += 0.02) moving = camera.update(0.02, train, follow);
  return moving;
}

describe("FollowCamera", () => {
  it("starts at the overview and stays there at rest", () => {
    const camera = new FollowCamera(overview);
    expect(camera.update(0.1, { x: 3, y: 4 }, false)).toBe(false);
    expect(camera.view).toEqual({ target: overview, distance: 1 });
    expect(camera.engaged).toBe(false);
  });

  it("zooms in on the train while it runs and settles on it", () => {
    const camera = new FollowCamera(overview);
    expect(camera.update(0.1, { x: 3, y: 4 }, true)).toBe(true);
    const halfway = camera.view;
    expect(halfway.distance).toBeLessThan(1);
    expect(halfway.distance).toBeGreaterThan(FOLLOW.closeUp);
    expect(run(camera, FOLLOW.zoomSeconds + 0.1, { x: 3, y: 4 }, true)).toBe(false);
    expect(camera.view.distance).toBeCloseTo(FOLLOW.closeUp);
    expect(camera.view.target.x).toBeCloseTo(3);
    expect(camera.view.target.y).toBeCloseTo(4);
  });

  it("follows a moving train with a short lag", () => {
    const camera = new FollowCamera(overview);
    run(camera, 1, { x: 3, y: 4 }, true);
    camera.update(0.02, { x: 3.5, y: 4 }, true);
    expect(camera.view.target.x).toBeGreaterThan(3);
    expect(camera.view.target.x).toBeLessThan(3.5);
    run(camera, 2, { x: 3.5, y: 4 }, true);
    expect(camera.view.target.x).toBeCloseTo(3.5, 2);
  });

  it("holds the close-up where the train stops (TASK-053)", () => {
    const camera = new FollowCamera(overview);
    run(camera, 1, { x: 3, y: 4 }, true);
    const stopped = camera.view;
    expect(camera.update(0.1, { x: 3, y: 4 }, false)).toBe(false);
    run(camera, 3, { x: 3, y: 4 }, false);
    expect(camera.view).toEqual(stopped);
    expect(camera.engaged).toBe(true);
    // Running again it follows on from there.
    camera.update(0.02, { x: 3.5, y: 4 }, true);
    expect(camera.view.target.x).toBeGreaterThan(3);
  });

  it("glides to a locomotive that moved while stopped instead of jumping", () => {
    const camera = new FollowCamera(overview);
    run(camera, 1, { x: 3, y: 4 }, true);
    run(camera, 0.5, { x: 3, y: 4 }, false);
    // Reversing at rest puts the leading end elsewhere; the first frame must not snap there.
    camera.update(1 / 60, { x: 5, y: 4 }, true);
    expect(camera.view.target.x).toBeLessThan(3.3);
    run(camera, 2, { x: 5, y: 4 }, true);
    expect(camera.view.target.x).toBeCloseTo(5, 2);
  });

  it("finishes a zoom under way when the train stops", () => {
    const camera = new FollowCamera(overview);
    camera.update(0.2, { x: 3, y: 4 }, true);
    expect(camera.update(0.1, { x: 3, y: 4 }, false)).toBe(true);
    expect(run(camera, FOLLOW.zoomSeconds, { x: 3, y: 4 }, false)).toBe(false);
    expect(camera.view.distance).toBeCloseTo(FOLLOW.closeUp);
  });

  it("reset jumps straight back to the overview", () => {
    const camera = new FollowCamera(overview);
    run(camera, 1, { x: 3, y: 4 }, true);
    camera.reset();
    expect(camera.view).toEqual({ target: overview, distance: 1 });
  });

  it("keeps a moving locomotive in the middle of the close-up, whichever way it runs", () => {
    for (const [vx, vy] of [
      [1.2, 0],
      [-1.2, 0],
      [0, 1.2],
      [0, -1.2],
      [0.85, 0.85],
    ] as const) {
      const camera = new FollowCamera(overview);
      let loco = { x: 10, y: 5 };
      for (let t = 0; t < 4; t += 1 / 60) {
        loco = { x: loco.x + vx / 60, y: loco.y + vy / 60 };
        camera.update(1 / 60, loco, true);
        // Never further than the allowed offset once following.
        const { target } = camera.view;
        if (t > FOLLOW.zoomSeconds) {
          expect(Math.hypot(target.x - loco.x, target.y - loco.y)).toBeLessThanOrEqual(
            FOLLOW.maxOffset + 1e-9,
          );
        }
      }
      // Steady motion: the aim sits on the locomotive (it does not trail behind it).
      const { target } = camera.view;
      expect(Math.hypot(target.x - loco.x, target.y - loco.y)).toBeLessThan(0.03);
    }
  });

  it("keeps the locomotive within reach when it reverses", () => {
    const camera = new FollowCamera(overview);
    let loco = { x: 10, y: 5 };
    for (let t = 0; t < 2; t += 1 / 60) {
      loco = { x: loco.x, y: loco.y + 1.2 / 60 };
      camera.update(1 / 60, loco, true);
    }
    for (let t = 0; t < 1; t += 1 / 60) {
      loco = { x: loco.x, y: loco.y - 1.2 / 60 };
      camera.update(1 / 60, loco, true);
      const { target } = camera.view;
      expect(Math.hypot(target.x - loco.x, target.y - loco.y)).toBeLessThanOrEqual(
        FOLLOW.maxOffset + 1e-9,
      );
    }
  });

  it("stays at the overview without a train", () => {
    const camera = new FollowCamera(overview);
    expect(camera.update(0.5, null, true)).toBe(false);
    expect(camera.view.distance).toBe(1);
  });
});
