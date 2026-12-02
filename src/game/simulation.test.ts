import { describe, expect, it } from "vitest";
import { layoutFrom, EMPTY_LAYOUT } from "./board";
import { loopLayout } from "./presets";
import { CAR_SPACING, DriveSession, LOCOMOTIVE_LENGTH, SPEED, type Projector } from "./simulation";

/** Top-down projection: screen x = board x, screen y = board y. */
const topDown: Projector = (x, y) => [x, y];

function session(entries: Parameters<typeof layoutFrom>[0], choice: 1 | -1 = 1) {
  const drive = DriveSession.create(layoutFrom(entries), { cars: 4, project: topDown, choice });
  if (!drive) throw new Error("route expected");
  return drive;
}

/** Run simulated time in 1/60 s frames. */
function run(drive: DriveSession, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) drive.advance(1 / 60);
}

const line = (count: number, y = 4): [string, number, number][] =>
  Array.from({ length: count }, (_, i) => ["straight-h", i * 2, y] as [string, number, number]);

describe("drive session", () => {
  it("is unavailable on an empty board", () => {
    expect(DriveSession.create(EMPTY_LAYOUT, { cars: 4, project: topDown })).toBeNull();
  });

  it("starts stationary with all lamps dark", () => {
    const drive = session(line(4));
    expect(drive.lamps).toEqual({ running: false, locked: false, selected: 1 });
    const before = drive.poses();
    drive.advance(1);
    expect(drive.poses()).toEqual(before);
  });

  it("moves in the chosen screen direction regardless of placement order", () => {
    for (const entries of [line(5), line(5).reverse()]) {
      for (const choice of [1, -1] as const) {
        // The consist spawns at the end of an open route that faces the selected direction.
        const drive = session(entries, choice);
        const x0 = drive.poses()[0]?.x ?? 0;
        drive.pressArrow(choice);
        run(drive, 0.5);
        const x1 = drive.poses()[0]?.x ?? 0;
        expect(Math.sign(x1 - x0)).toBe(choice);
        expect(drive.lamps.running).toBe(true);
        expect(drive.lamps.selected).toBe(choice);
      }
    }
  });

  it("maps left/right to up/down on vertical track", () => {
    const vertical: [string, number, number][] = [0, 2, 4, 6].map((y) => ["straight-v", 5, y]);
    const drive = session(vertical);
    const y0 = drive.poses()[0]?.y ?? 0;
    drive.pressArrow(-1);
    run(drive, 0.5);
    expect((drive.poses()[0]?.y ?? 0) - y0).toBeLessThan(0);
  });

  it("is frame-rate independent", () => {
    const a = session(line(8));
    const b = session(line(8));
    a.pressGo();
    b.pressGo();
    for (let i = 0; i < 60; i++) a.advance(1 / 60);
    for (let i = 0; i < 30; i++) b.advance(1 / 30);
    expect(a.poses()[0]?.x).toBeCloseTo(b.poses()[0]?.x ?? NaN, 6);
  });

  it("caps long gaps such as returning from background", () => {
    const drive = session(line(8));
    drive.pressGo();
    const x0 = drive.poses()[0]?.x ?? 0;
    drive.advance(30);
    expect((drive.poses()[0]?.x ?? 0) - x0).toBeLessThanOrEqual(0.1 * SPEED + 1e-9);
  });

  it("Jedź stops and restarts; a normal stop does not lock", () => {
    const drive = session(line(8));
    drive.pressGo();
    run(drive, 0.2);
    drive.pressGo();
    expect(drive.lamps).toMatchObject({ running: false, locked: false });
    drive.pressGo();
    expect(drive.lamps.running).toBe(true);
  });

  it("reverses while moving and keeps the consist on the same track", () => {
    const drive = session(line(8));
    drive.pressArrow(1);
    run(drive, 1);
    const xs = drive.poses().map((p) => p.x);
    drive.pressArrow(-1);
    const reversed = drive.poses().map((p) => p.x);
    expect(reversed.slice().reverse()).toEqual(xs.map((x) => expect.closeTo(x, 6) as number));
    run(drive, 0.5);
    expect(drive.poses()[0]?.tx).toBeCloseTo(-1);
  });

  it("runs around a closed loop indefinitely", () => {
    const drive = DriveSession.create(loopLayout(5, 2, 10, 6), { cars: 4, project: topDown });
    if (!drive) throw new Error("route expected");
    drive.pressArrow(1);
    run(drive, 60);
    expect(drive.lamps).toMatchObject({ running: true, locked: false });
  });

  it("stops one locomotive length past an open end and locks every control", () => {
    const drive = session(line(3));
    drive.pressArrow(1);
    run(drive, 20);
    expect(drive.lamps).toEqual({ running: false, locked: true, selected: 1 });
    expect(drive.drainEvents()).toContainEqual({ kind: "end-of-track" });
    const front = (drive.poses()[0]?.x ?? 0) + LOCOMOTIVE_LENGTH / 2;
    expect(front).toBeCloseTo(6 + LOCOMOTIVE_LENGTH);
    const before = drive.poses();
    drive.pressGo();
    drive.pressArrow(-1);
    drive.advance(1);
    expect(drive.lamps.locked).toBe(true);
    expect(drive.poses()).toEqual(before);
    // A fresh session (Buduj → Jedź) unlocks driving on the same layout.
    expect(session(line(3)).lamps.locked).toBe(false);
  });

  it("keeps car spacing along the track", () => {
    const drive = session(line(8));
    const [a, b] = drive.poses();
    expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0))).toBeCloseTo(
      CAR_SPACING,
    );
  });
});

describe("turnouts while driving", () => {
  // Base turnout at (4,4): common (4,4.5) ← straights on the left; straight leg (6,4.5) → right;
  // branch (5.5,6) going down into a vertical straight.
  const yard: [string, number, number][] = [
    ["straight-h", 0, 4],
    ["straight-h", 2, 4],
    ["turnout-h-fn", 4, 4],
    ["straight-h", 6, 4],
    ["straight-h", 8, 4],
    ["straight-h", 10, 4],
    ["straight-v", 5, 6],
  ];
  const uid = 3;

  it("follows the setting when approaching from common", () => {
    const straight = session(yard);
    straight.pressArrow(1);
    run(straight, 12);
    expect(straight.poses()[0]?.x).toBeGreaterThan(8);

    const branch = session(yard);
    branch.setTurnout(uid, "branch");
    branch.pressArrow(1);
    run(branch, 12);
    const loco = branch.poses()[0];
    expect(loco?.y).toBeGreaterThan(6.5);
    expect(loco?.x).toBeCloseTo(5.5);
  });

  it("aligns automatically when entering from the branch and wagons follow", () => {
    // Longest route starts at the bottom of the branch; "left" on vertical track means up.
    const drive = session([...yard.slice(0, 3), ["straight-v", 5, 6], ["straight-v", 5, 8]], -1);
    expect(drive.turnoutSetting(uid)).toBe("straight");
    drive.pressArrow(-1);
    let wagonsOnCurve = false;
    for (let t = 0; t < 15; t += 1 / 60) {
      drive.advance(1 / 60);
      const poses = drive.poses();
      // Every car stays on the branch curve or the lines joined to it.
      for (const pose of poses) {
        const onVertical = Math.abs(pose.x - 5.5) < 1e-6 && pose.y >= 6 - 1e-6;
        const onMain = Math.abs(pose.y - 4.5) < 1e-6 && pose.x <= 4 + 1e-6;
        const r = Math.hypot(pose.x - 4, pose.y - 6);
        const onCurve = Math.abs(r - 1.5) < 1e-6;
        expect(onVertical || onMain || onCurve, `${pose.x},${pose.y}`).toBe(true);
        if (onCurve && pose !== poses[0]) wagonsOnCurve = true;
      }
    }
    expect(wagonsOnCurve).toBe(true);
    expect(drive.drainEvents()).toEqual([
      { kind: "turnout-aligned", uid, setting: "branch" },
      { kind: "end-of-track" },
    ]);
    expect(drive.poses()[0]?.x).toBeLessThan(0);
  });

  it("keeps the consist's path when the turnout is switched during traversal", () => {
    const drive = session(yard);
    drive.pressArrow(1);
    // Run until the locomotive is past the turnout's common port but wagons are still behind.
    while ((drive.poses()[0]?.x ?? 0) < 5.2) drive.advance(1 / 60);
    drive.setTurnout(uid, "branch");
    run(drive, 2);
    for (const pose of drive.poses()) expect(pose.y).toBeCloseTo(4.5, 3);
  });

  it("aligns a trailing turnout when entering from the straight leg in reverse", () => {
    const drive = session(yard);
    // Drive right through common onto the straight leg, then switch the turnout behind the
    // consist and reverse: entering from the straight leg must realign it.
    drive.pressArrow(1);
    run(drive, 6);
    drive.setTurnout(uid, "branch");
    drive.pressArrow(-1);
    run(drive, 6);
    const events = drive.drainEvents();
    expect(events).toContainEqual({ kind: "turnout-aligned", uid, setting: "straight" });
  });
});
