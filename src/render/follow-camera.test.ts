import { describe, expect, it } from "vitest";
import { FOLLOW, FollowCamera, consistCentre } from "./follow-camera";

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

  it("returns to the whole board when the train stops", () => {
    const camera = new FollowCamera(overview);
    run(camera, 1, { x: 3, y: 4 }, true);
    expect(camera.update(0.1, { x: 3, y: 4 }, false)).toBe(true);
    expect(run(camera, FOLLOW.zoomSeconds, { x: 3, y: 4 }, false)).toBe(false);
    expect(camera.view).toEqual({ target: overview, distance: 1 });
    expect(camera.engaged).toBe(false);
  });

  it("reset jumps straight back to the overview", () => {
    const camera = new FollowCamera(overview);
    run(camera, 1, { x: 3, y: 4 }, true);
    camera.reset();
    expect(camera.view).toEqual({ target: overview, distance: 1 });
  });

  it("stays at the overview without a train", () => {
    const camera = new FollowCamera(overview);
    expect(camera.update(0.5, null, true)).toBe(false);
    expect(camera.view.distance).toBe(1);
  });
});

describe("consistCentre", () => {
  it("averages the car positions", () => {
    expect(consistCentre([])).toBeNull();
    expect(
      consistCentre([
        { x: 4, y: 2 },
        { x: 2, y: 2 },
      ]),
    ).toEqual({ x: 3, y: 2 });
  });
});
