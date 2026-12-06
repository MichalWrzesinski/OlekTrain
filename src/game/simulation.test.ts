import { describe, expect, it } from "vitest";
import { layoutFrom, EMPTY_LAYOUT } from "./board";
import { loopLayout } from "./presets";
import { TURNOUTS } from "./catalogue";
import {
  CAR_SPACING,
  DriveSession,
  LOCOMOTIVE_LENGTH,
  SPEED,
  TURNOUT_LOOKAHEAD,
  type Projector,
} from "./simulation";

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

  it("keeps the lamp of the sense it set off in, round a loop too (TASK-056)", () => {
    const drive = DriveSession.create(loopLayout(5, 2, 10, 6), { cars: 4, project: topDown });
    if (!drive) throw new Error("route expected");
    expect(drive.lamps.selected).toBe(1);
    drive.pressGo();
    const heading = () => {
      const a = drive.poses()[0];
      run(drive, 0.2);
      const b = drive.poses()[0];
      return Math.sign((b?.x ?? 0) - (a?.x ?? 0));
    };
    // Run until the train has come round to the other side of the loop and heads left.
    let seconds = 0;
    while (heading() !== -1 && seconds < 30) seconds += 0.2;
    // Well onto the far straight, so the whole consist runs left.
    run(drive, 1.5);
    expect(heading()).toBe(-1);
    expect(drive.lamps.selected).toBe(1);
    // The lit lamp keeps the sense; the other one turns the train round and stays lit.
    drive.pressArrow(1);
    expect(heading()).toBe(-1);
    drive.pressArrow(-1);
    expect(drive.lamps.selected).toBe(-1);
    expect(heading()).toBe(1);
    expect(drive.lamps.selected).toBe(-1);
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

  it("offers a facing turnout ahead, with the branch on the driver's right", () => {
    const drive = session(yard);
    drive.pressArrow(1);
    let seen = drive.upcomingTurnout();
    while (!seen) {
      drive.advance(1 / 60);
      seen = drive.upcomingTurnout();
    }
    expect(seen.uid).toBe(uid);
    expect(seen.distance).toBeLessThanOrEqual(TURNOUT_LOOKAHEAD);
    expect(seen.distance).toBeGreaterThan(0);
    // Heading right (east) with the branch curving down (south): the branch is on the right.
    expect(seen).toMatchObject({ left: "straight", right: "branch", setting: "straight" });
    drive.setTurnout(uid, seen.right);
    expect(drive.upcomingTurnout()?.setting).toBe("branch");
    // Once the locomotive is on the turnout, it is no longer offered.
    while ((drive.poses()[0]?.x ?? 0) < 4.3) drive.advance(1 / 60);
    expect(drive.upcomingTurnout()).toBeNull();
    run(drive, 6);
    expect(drive.poses()[0]?.y).toBeGreaterThan(6.5);
  });

  it("puts the branch on the driver's left when it curves that way", () => {
    // The same yard driven westwards with the branch curving down: down is the driver's left.
    const west: [string, number, number][] = [
      ["straight-h", 8, 4],
      ["straight-h", 10, 4],
      ["turnout-h-rn", 6, 4],
      ["straight-h", 4, 4],
      ["straight-h", 2, 4],
      ["straight-h", 0, 4],
      ["straight-v", 6, 6],
    ];
    const drive = session(west, -1);
    drive.pressArrow(-1);
    let seen = drive.upcomingTurnout();
    for (let t = 0; t < 10 && !seen; t += 1 / 60) {
      drive.advance(1 / 60);
      seen = drive.upcomingTurnout();
    }
    expect(seen).toMatchObject({ left: "branch", right: "straight" });
  });

  it.each(TURNOUTS.map((def) => [def.id, def] as const))(
    "%s: each button sends the train to the driver's side it names",
    (_, def) => {
      const vertical = def.id.startsWith("turnout-v");
      const reverse = def.id.at(-2) === "r";
      // Place the turnout so a lead-in of three straights fits on the board before its common port.
      const [ox, oy] = vertical ? [8, reverse ? 2 : 6] : [reverse ? 8 : 6, 4];
      const port = (name: "common" | "straight") => {
        const [x, y] = def.ports[name] ?? [0, 0];
        return { x: ox + x, y: oy + y };
      };
      const common = port("common");
      const along = port("straight");
      const d = { x: (along.x - common.x) / 2, y: (along.y - common.y) / 2 };
      const entries: [string, number, number][] = [[def.id, ox, oy]];
      for (const k of [1, 2, 3]) {
        const a = { x: common.x - 2 * k * d.x, y: common.y - 2 * k * d.y };
        const b = { x: common.x - 2 * (k - 1) * d.x, y: common.y - 2 * (k - 1) * d.y };
        const minX = Math.min(a.x, b.x);
        const minY = Math.min(a.y, b.y);
        entries.push(
          vertical ? ["straight-v", minX - 0.5, minY] : ["straight-h", minX, minY - 0.5],
        );
      }
      for (const side of ["left", "right"] as const) {
        let found = false;
        for (const choice of [1, -1] as const) {
          for (const arrow of [1, -1] as const) {
            if (found) continue;
            // Seen with the board turned a quarter, vertical lines run across the screen, so the
            // arrows and the starting end work as they do for horizontal ones.
            const project = vertical ? (x: number, y: number) => [y, x] as const : topDown;
            const drive = DriveSession.create(layoutFrom(entries), { cars: 4, project, choice });
            if (!drive) throw new Error("route expected");
            drive.pressArrow(arrow);
            let seen = drive.upcomingTurnout();
            for (let t = 0; t < 10 && !seen; t += 1 / 60) {
              drive.advance(1 / 60);
              seen = drive.upcomingTurnout();
            }
            if (!seen) continue;
            found = true;
            expect(new Set([seen.left, seen.right])).toEqual(new Set(["straight", "branch"]));
            drive.setTurnout(seen.uid, seen[side]);
            run(drive, 10);
            const loco = drive.poses()[0];
            if (!loco) throw new Error("locomotive expected");
            // Signed offset of the locomotive from the line it came in on; board y points down,
            // so a positive cross product is the driver's right.
            const offset = d.x * (loco.y - common.y) - d.y * (loco.x - common.x);
            if (seen[side] === "straight") expect(Math.abs(offset)).toBeLessThan(0.1);
            else if (side === "right") expect(offset).toBeGreaterThan(0.5);
            else expect(offset).toBeLessThan(-0.5);
          }
        }
        expect(found).toBe(true);
      }
    },
  );

  it("never offers a trailing turnout", () => {
    const drive = session(yard);
    drive.pressArrow(1);
    run(drive, 6);
    // Now reversing towards the turnout from its straight leg: it trails, nothing to choose.
    drive.pressArrow(-1);
    for (let t = 0; t < 3; t += 1 / 60) {
      drive.advance(1 / 60);
      expect(drive.upcomingTurnout()).toBeNull();
    }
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
