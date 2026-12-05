import { describe, expect, it } from "vitest";
import { CAB, CabCamera } from "./cab-camera";

describe("CabCamera", () => {
  it("has no view before the first pose", () => {
    const camera = new CabCamera();
    expect(camera.update(0.1, null)).toBe(false);
    expect(camera.view).toBeNull();
  });

  it("sits just in front of the locomotive and looks ahead along the track", () => {
    const camera = new CabCamera();
    camera.update(0, { x: 4, y: 5, tx: 1, ty: 0 });
    const view = camera.view;
    expect(view?.eye[0]).toBeCloseTo(4 + CAB.ahead);
    expect(view?.eye[1]).toBeCloseTo(CAB.height);
    expect(view?.eye[2]).toBeCloseTo(5);
    expect(view?.target).toEqual([4 + CAB.ahead + CAB.lookAhead, 0, 5]);
  });

  it("turns with the track smoothly", () => {
    const camera = new CabCamera();
    camera.update(0, { x: 0, y: 0, tx: 1, ty: 0 });
    expect(camera.update(0.02, { x: 0, y: 0, tx: 0, ty: 1 })).toBe(true);
    const target = camera.view?.target;
    // Part-way between east and south.
    expect(target?.[0]).toBeGreaterThan(0);
    expect(target?.[2]).toBeGreaterThan(0);
    expect(target?.[2]).toBeLessThan(CAB.ahead + CAB.lookAhead);
    for (let i = 0; i < 100; i++) camera.update(0.02, { x: 0, y: 0, tx: 0, ty: 1 });
    expect(camera.view?.target[0]).toBeCloseTo(0, 2);
  });

  it("faces the new direction at once after a reversal", () => {
    const camera = new CabCamera();
    camera.update(0, { x: 0, y: 0, tx: 1, ty: 0 });
    expect(camera.update(0.02, { x: 2, y: 0, tx: -1, ty: 0 })).toBe(false);
    expect(camera.view?.target[0]).toBeCloseTo(2 - CAB.ahead - CAB.lookAhead);
  });

  it("reset forgets the pose", () => {
    const camera = new CabCamera();
    camera.update(0, { x: 0, y: 0, tx: 1, ty: 0 });
    camera.reset();
    expect(camera.view).toBeNull();
  });
});
