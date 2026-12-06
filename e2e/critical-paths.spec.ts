import { expect, test, type Page } from "@playwright/test";
import { choose, clickCell, items, poses } from "./probe";

async function startGame(page: Page) {
  await page.goto("/?e2e");
  await page.getByRole("button", { name: "Start" }).click();
  // Buduj is active: only Jedź is offered.
  await expect(page.getByRole("button", { name: "Jedź", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Buduj", exact: true })).toBeHidden();
}

async function buildLine(page: Page, columns: number[]) {
  const clear = page.getByRole("button", { name: "Wyczyść" });
  if (await clear.isEnabled()) await clear.click();
  await choose(page, "Tory proste", "Tor poziomy");
  for (const x of columns) await clickCell(page, x, 4);
}

/** On-screen width of one board cell on row 4 (grows when the camera zooms in). */
async function cellWidth(page: Page) {
  return page.evaluate(() => {
    const a = window.__olektrain.cellCenter(8, 4);
    const b = window.__olektrain.cellCenter(9, 4);
    return a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  });
}

const drive = (page: Page) => page.getByRole("button", { name: "Jedź", exact: true });
const go = (page: Page) => page.getByRole("button", { name: /^GO —/ });
const right = (page: Page) => page.getByRole("button", { name: "Kierunek w prawo" });
const left = (page: Page) => page.getByRole("button", { name: "Kierunek w lewo" });

test.describe("CP-001 Start, edit and drive", () => {
  test("the horn sits at the top right in Jedź only and lights up when pressed (TASK-035)", async ({
    page,
  }) => {
    await startGame(page);
    const horn = page.getByRole("button", { name: "Klakson" });
    await expect(horn).toBeHidden();
    await drive(page).click();
    await expect(horn).toBeVisible();
    const box = await horn.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && box.x > viewport.width / 2 && box.y < viewport.height / 4).toBe(true);
    // Like the direction lamps: same size, orange symbol at rest.
    const arrow = await page.getByRole("button", { name: "Kierunek w lewo" }).boundingBox();
    expect(Math.abs((box?.width ?? 0) - (arrow?.width ?? 0))).toBeLessThan(1);
    await expect(horn).toHaveCSS("color", "rgb(245, 165, 58)");
    // The lamp is lit for under half a second, which a busy software-WebGL page can outlast
    // between checks, so record the class change as it happens.
    await horn.evaluate((button) => {
      new MutationObserver(() => {
        if (button.classList.contains("is-lit")) button.dataset.wasLit = "yes";
      }).observe(button, { attributes: true, attributeFilter: ["class"] });
    });
    await horn.click();
    await expect(horn).toHaveAttribute("data-was-lit", "yes");
    await expect(horn).not.toHaveClass(/is-lit/);
    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    await expect(horn).toBeHidden();
  });

  test("the train loop, the horn and the sound button work together (TASK-040)", async ({
    page,
  }) => {
    // A running ready map in software WebGL is slow, more so in CI: double the configured budget
    // (30 s locally, 90 s in CI); a fixed value would cut CI.
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    const sound = () => page.evaluate(() => window.__olektrain.sound());
    // The girl may call out as the train passes her; only the horn is counted here.
    const horns = async () => (await sound()).played.filter((name) => name === "horn").length;
    // The recordings are served with the game and decode as audio.
    const served = await page.evaluate(() =>
      Promise.all(
        ["train", "hej-oli", "klakson", "plane", "sleigh", "birds", "sheep"].map(async (name) => {
          const response = await fetch(`assets/sounds/${name}.wav`);
          const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(
            await response.arrayBuffer(),
          );
          return response.ok && audio.duration > 1;
        }),
      ),
    );
    expect(served).toEqual([true, true, true, true, true, true, true]);
    // Start gives a ready map, a closed route, so the train runs until stopped.
    await drive(page).click();
    expect((await sound()).looping).toBe(false);
    await right(page).click();
    await expect(go(page)).toHaveClass(/is-lit/);
    await expect.poll(async () => (await sound()).looping).toBe(true);
    // Really audible: the clicks unlocked the audio, the loaded loop node is playing.
    await expect
      .poll(async () => {
        const { context, loop } = await sound();
        return { context, loop };
      })
      .toEqual({ context: "running", loop: true });
    const horn = page.getByRole("button", { name: "Klakson" });
    await horn.click();
    expect(await horns()).toBe(1);
    // Sound off: the loop stops at once and the horn stays silent.
    const toggle = page.getByRole("button", { name: "Dźwięk" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(await sound()).toMatchObject({ on: false, looping: false, loop: false });
    await horn.click();
    expect(await horns()).toBe(1);
    await toggle.click();
    await expect.poll(async () => (await sound()).looping).toBe(true);
    // Stopping the train stops the loop.
    await go(page).click();
    await expect.poll(async () => (await sound()).looping).toBe(false);
    // Safari suspends the audio of a page left in the background; GO afterwards must sound
    // again (owner report 2026-12-06, TASK-051).
    const contexts = (await sound()).contexts;
    await page.evaluate(() => window.__olektrain.suspendSound());
    expect((await sound()).context).toBe("suspended");
    await go(page).click();
    // The stopped context was replaced, not resumed.
    expect((await sound()).contexts).toBe(contexts + 1);
    await expect
      .poll(async () => {
        const { context, loop } = await sound();
        return { context, loop };
      })
      .toEqual({ context: "running", loop: true });
  });

  test("an open slot's button looks like it does under the pointer (TASK-034)", async ({
    page,
  }) => {
    await startGame(page);
    const opener = page.getByRole("button", { name: /^Lokomotywa/ });
    const look = () =>
      opener.evaluate((button) => {
        const style = getComputedStyle(button);
        return { filter: style.filter, background: style.backgroundImage };
      });
    const closed = await look();
    await opener.click();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    // Off the button, so :hover itself plays no part.
    await page.mouse.move(0, 0);
    // Same wood as when closed, only brightened like :hover; not the orange chosen look.
    expect(await look()).toEqual({ filter: "brightness(1.09)", background: closed.background });
    await page.keyboard.press("Escape");
    // A palette button picks its item (orange once closed) yet looks the same while open.
    const palette = page.getByRole("button", { name: /^Drzewa i dworce/ });
    const idle = await palette.evaluate((button) => getComputedStyle(button).backgroundImage);
    await palette.click();
    await page.mouse.move(0, 0);
    await expect(palette).toHaveAttribute("aria-pressed", "true");
    expect(await palette.evaluate((button) => getComputedStyle(button).backgroundImage)).toBe(idle);
    await page.keyboard.press("Escape");
    await expect(opener).toHaveAttribute("aria-expanded", "false");
  });

  test("a palette button picks the item it shows at once and opens its list (TASK-027)", async ({
    page,
  }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Wyczyść" }).click();
    const straights = page.getByRole("button", { name: /^Tory proste/ });
    await straights.click();
    // The shown item (the horizontal straight) is active and the list is open for another.
    await expect(straights).toHaveAttribute("aria-pressed", "true");
    await expect(straights).toHaveAttribute("aria-expanded", "true");
    await expect(straights).toHaveAccessibleName(/^Tory proste · Tor poziomy/);
    await page.keyboard.press("Escape");
    await expect(straights).toHaveAttribute("aria-expanded", "false");
    await clickCell(page, 4, 4);
    expect((await items(page)).map((item) => item.defId)).toEqual(["straight-h"]);
    // Choosing another item makes it the shown one; the next button click picks it again.
    await choose(page, "Drzewa i dworce", "Drzewo liściaste");
    await straights.click();
    await page.keyboard.press("Escape");
    const scenery = page.getByRole("button", { name: /^Drzewa i dworce/ });
    await scenery.click();
    await expect(scenery).toHaveAccessibleName(/^Drzewa i dworce · Drzewo liściaste/);
    await expect(scenery).toHaveAttribute("aria-pressed", "true");
    // The list opens with the chosen item focused, so Enter keeps it.
    await expect(
      page.getByRole("group", { name: "Drzewa i dworce" }).getByRole("button", {
        name: /^Drzewo liściaste/,
      }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await clickCell(page, 8, 2);
    expect((await items(page)).map((item) => item.defId)).toEqual(["straight-h", "leaf"]);
  });

  test("edits the board and shows the same layout in Jedź", async ({ page }) => {
    await startGame(page);
    expect((await items(page)).length).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Wyczyść" }).click();
    expect(await items(page)).toEqual([]);
    await expect(page.getByRole("button", { name: "Wyczyść" })).toBeDisabled();

    // The item shows see-through where a click would put it; at the edge it slides back onto
    // the board, so a click on the last column still places a two-cell straight.
    await choose(page, "Tory proste", "Tor poziomy");
    const edge = await page.evaluate(() => window.__olektrain.cellCenter(19, 0));
    if (!edge) throw new Error("stage not ready");
    await page.mouse.move(edge.x, edge.y);
    await expect
      .poll(() => page.evaluate(() => window.__olektrain.ghost()))
      .toEqual({ defId: "straight-h", x: 18, y: 0 });
    await clickCell(page, 19, 0);
    expect(await items(page)).toMatchObject([{ defId: "straight-h", x: 18, y: 0 }]);
    // Clicking it again removes it.
    await clickCell(page, 18, 0);
    expect(await items(page)).toEqual([]);

    await clickCell(page, 4, 4);
    await choose(page, "Drzewa i dworce", "Choinka");
    await clickCell(page, 8, 2);
    await clickCell(page, 6, 2);
    // A three-cell station covers the clicked cell, sliding aside to fit; between pines at
    // columns 6 and 8 no footprint over column 7 fits, so it is rejected.
    await choose(page, "Drzewa i dworce", "Dworzec z peronem poziomo");
    await clickCell(page, 7, 2);
    expect((await items(page)).map((item) => item.defId)).toEqual(["straight-h", "pine", "pine"]);
    await expect(page.getByRole("status")).toContainText("nie mieści");

    // Clicking any cell of an item removes the whole item even with a tool selected.
    await clickCell(page, 5, 4);
    expect((await items(page)).map((item) => item.defId)).toEqual(["pine", "pine"]);
    await clickCell(page, 5, 4);
    expect(await items(page)).toMatchObject([
      { defId: "pine" },
      { defId: "pine" },
      { defId: "station-h", x: 4, y: 4 },
    ]);

    // Consist survives clearing; Escape cancels the tool.
    await page.getByRole("button", { name: /^Lokomotywa/ }).click();
    await page.getByRole("button", { name: "Zielony spalinowóz" }).click();
    // Escape cancels the placement tool: a click on a free cell then places nothing.
    await choose(page, "Drzewa i dworce", "Choinka");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("status")).toContainText("Anulowano wybór");
    const before = await items(page);
    await clickCell(page, 15, 7);
    expect(await items(page)).toEqual(before);
    await page.getByRole("button", { name: "Wyczyść" }).click();
    await expect(page.getByRole("button", { name: /^Lokomotywa/ })).toHaveAttribute(
      "aria-label",
      "Lokomotywa · Zielony spalinowóz",
    );

    await buildLine(page, [2, 4, 6, 8]);
    await drive(page).click();
    await expect(go(page)).toBeEnabled();
    expect(await poses(page)).toHaveLength(4);
  });

  test("Losuj loads a different ready map that can be driven", async ({ page }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Losuj" }).click();
    await expect(page.getByRole("status")).toContainText("Wylosowana mapa");
    const first = await items(page);
    expect(first.length).toBeGreaterThan(40);

    await page.getByRole("button", { name: "Losuj" }).click();
    const second = await items(page);
    expect(second).not.toEqual(first);

    // Every map can be driven.
    await drive(page).click();
    await right(page).click();
    await expect(go(page)).toHaveClass(/is-lit/);
  });

  test("the last board is restored on the next Start, and a cleared board gives a ready map", async ({
    page,
  }) => {
    await startGame(page);
    await buildLine(page, [2, 4, 6]);
    await choose(page, "Drzewa i dworce", "Choinka");
    await clickCell(page, 10, 7);
    // Pieces and cells are kept; the internal ids are renumbered on load.
    const pieces = async () => (await items(page)).map(({ defId, x, y }) => ({ defId, x, y }));
    const built = await pieces();
    // A new app run (reload) and Start bring back the same board.
    await page.reload();
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Twoja ostatnia trasa. Zmień ją albo wybierz Jedź.",
    );
    expect(await pieces()).toEqual(built);
    // Losuj is remembered too.
    await page.getByRole("button", { name: "Losuj" }).click();
    const drawn = await pieces();
    await page.reload();
    await page.getByRole("button", { name: "Start" }).click();
    expect(await pieces()).toEqual(drawn);
    // An empty board is not kept: Start loads one of the ready maps.
    await page.getByRole("button", { name: "Wyczyść" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("status")).toHaveText("Gotowa trasa. Zmień ją albo wybierz Jedź.");
    expect((await items(page)).length).toBeGreaterThan(20);
  });

  test("snow falls over the view in winter, under the controls, and stops in Buduj (TASK-054)", async ({
    page,
  }) => {
    await startGame(page);
    await choose(page, "Pora roku", "Zima");
    await drive(page).click();
    const weather = () => page.evaluate(() => window.__olektrain.weather());
    expect((await weather()).kind).toBe("snow");
    await expect.poll(async () => (await weather()).showing, { timeout: 30_000 }).toBe("snow");
    // A layer over the 3D view that every control comes after, and that ignores the pointer.
    const layer = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>("#weather");
      const controls = document.querySelector("#driving");
      return {
        pointer: canvas ? getComputedStyle(canvas).pointerEvents : null,
        under: Boolean(
          canvas &&
          controls &&
          canvas.compareDocumentPosition(controls) & Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      };
    });
    expect(layer).toEqual({ pointer: "none", under: true });
    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    expect(await weather()).toEqual({ kind: null, intensity: 0, showing: null });
  });

  test("a sheep pen takes 2 × 2 cells (TASK-054)", async ({ page }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Wyczyść" }).click();
    await choose(page, "Drzewa i dworce", "Zagroda z owcami");
    await clickCell(page, 4, 4);
    expect((await items(page)).map(({ defId, x, y }) => ({ defId, x, y }))).toEqual([
      { defId: "pen", x: 4, y: 4 },
    ]);
    for (const [x, y] of [
      [4, 4],
      [5, 4],
      [4, 5],
      [5, 5],
    ] as const) {
      expect(await page.evaluate((cell) => window.__olektrain.free(cell.x, cell.y), { x, y })).toBe(
        false,
      );
    }
    expect(await page.evaluate(() => window.__olektrain.free(6, 4))).toBe(true);
  });

  test("the sheep move in their pen and bleat once as the train passes (TASK-054)", async ({
    page,
  }) => {
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await choose(page, "Drzewa i dworce", "Zagroda z owcami");
    await clickCell(page, 6, 2);
    await drive(page).click();
    const sheep = () => page.evaluate(() => window.__olektrain.sheep());
    const before = await sheep();
    expect(before).toHaveLength(5);
    const bleats = async () =>
      (await page.evaluate(() => window.__olektrain.sound())).played.filter(
        (name) => name === "sheep",
      ).length;
    await right(page).click();
    await expect.poll(bleats, { timeout: 30_000 }).toBe(1);
    // Gently: they turn and shuffle, but stay in the pen (centre 7, 3).
    const after = await sheep();
    expect(after.some((s, i) => Math.abs(s.heading - (before[i]?.heading ?? 0)) > 1e-3)).toBe(true);
    for (const s of after) {
      expect(Math.abs(s.x - 7)).toBeLessThan(0.7);
      expect(Math.abs(s.y - 3)).toBeLessThan(0.7);
    }
  });

  test("the season chosen in Buduj shows in both modes, and random events appear", async ({
    page,
  }) => {
    // Mode switches plus the wait for the first event on software WebGL.
    // Doubles the configured budget (30 s locally, 90 s in CI); a fixed value would cut CI.
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    const season = () => page.evaluate(() => window.__olektrain.season());
    // The season slot comes first in the lower-left bar, before the locomotive.
    const bar = page.getByRole("group", { name: "Pora roku i skład pociągu" });
    await expect(bar.getByRole("button").first()).toHaveAccessibleName("Pora roku · Lato");
    expect(await season()).toBe("summer");
    await choose(page, "Pora roku", "Zima");
    await expect(page.getByRole("button", { name: /^Pora roku/ })).toHaveAccessibleName(
      "Pora roku · Zima",
    );
    expect(await season()).toBe("winter");
    // The choice holds across Jedź and back, every time.
    const snowman = () => page.evaluate(() => window.__olektrain.snowman());
    for (let entry = 0; entry < 2; entry++) {
      await drive(page).click();
      expect(await season()).toBe("winter");
      // In winter a snowman stands on a free cell, never the girl's.
      const cell = await snowman();
      expect(cell).not.toBeNull();
      expect(cell).not.toEqual(await page.evaluate(() => window.__olektrain.figure()));
      expect(
        await page.evaluate(({ x, y }) => window.__olektrain.free(x, y), cell ?? { x: 0, y: 0 }),
      ).toBe(true);
      await page.getByRole("button", { name: "Buduj", exact: true }).click();
      expect(await season()).toBe("winter");
    }
    // Home and Start begin a new game in summer, like the consist.
    await page.getByRole("button", { name: "Menu główne" }).click();
    await page.getByRole("button", { name: "Start" }).click();
    expect(await season()).toBe("summer");
    await expect(page.getByRole("button", { name: /^Pora roku/ })).toHaveAccessibleName(
      "Pora roku · Lato",
    );
    // The first event comes within a few seconds of entering Jedź; no snowman in summer.
    await drive(page).click();
    expect(await snowman()).toBeNull();
    await expect
      .poll(() => page.evaluate(() => window.__olektrain.ambient()), { timeout: 30_000 })
      .not.toBeNull();
    // Leaving Jedź clears it.
    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    expect(await page.evaluate(() => window.__olektrain.ambient())).toBeNull();
  });

  test("with a smokeless locomotive at rest, events still come between still frames", async ({
    page,
  }) => {
    // The electric locomotive does not smoke, so the loop stops between events and a timer
    // wakes it for the next one.
    await startGame(page);
    await choose(page, "Lokomotywa", "Niebieski elektrowóz");
    await drive(page).click();
    const ambient = () => page.evaluate(() => window.__olektrain.ambient());
    await expect.poll(ambient, { timeout: 20_000 }).not.toBeNull();
  });

  test("the girl stands on a different free cell on every entry into Jedź", async ({ page }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Losuj" }).click();
    const figure = () => page.evaluate(() => window.__olektrain.figure());
    let previous: { x: number; y: number } | null = null;
    for (let entry = 0; entry < 3; entry++) {
      await drive(page).click();
      const cell = await figure();
      expect(cell).not.toBeNull();
      if (!cell) return;
      expect(await page.evaluate(({ x, y }) => window.__olektrain.free(x, y), cell)).toBe(true);
      expect(cell).not.toEqual(previous);
      previous = cell;
      // She faces the locomotive: the model's front (+Z) points at it.
      const facing = await page.evaluate(() => {
        const [loco] = window.__olektrain.poses();
        const at = window.__olektrain.figure();
        if (!loco || !at) return null;
        const goal = Math.atan2(loco.x - at.x - 0.5, loco.y - at.y - 0.5);
        const yaw = window.__olektrain.figureYaw();
        return Math.abs(Math.atan2(Math.sin(yaw - goal), Math.cos(yaw - goal)));
      });
      expect(facing).not.toBeNull();
      expect(facing ?? 1).toBeLessThan(0.01);
      await page.getByRole("button", { name: "Buduj", exact: true }).click();
      expect(await figure()).toBeNull();
    }
  });

  test("places items with the keyboard board cursor", async ({ page }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Wyczyść" }).click();
    await choose(page, "Drzewa i dworce", "Drzewo liściaste");
    await page.locator("#board-cursor").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    expect((await items(page)).map(({ defId, x, y }) => ({ defId, x, y }))).toEqual([
      { defId: "leaf", x: 1, y: 1 },
    ]);
  });
});

test.describe("CP-002 Route and controls", () => {
  for (const order of ["placed left to right", "placed right to left"]) {
    test(`arrows choose the screen direction (${order})`, async ({ page }) => {
      await startGame(page);
      const columns = [2, 4, 6, 8, 10, 12, 14];
      await buildLine(page, order.startsWith("placed left") ? columns : columns.reverse());
      await drive(page).click();
      await expect(right(page)).not.toHaveClass(/is-lit/);
      await expect(go(page)).not.toHaveClass(/is-lit/);

      const before = (await poses(page))[0]?.x ?? 0;
      await right(page).click();
      await expect(go(page)).toHaveClass(/is-lit/);
      await expect(right(page)).toHaveClass(/is-lit/);
      // The consist spawns at the open end facing the chosen direction; move away from it
      // before reversing.
      await page.waitForTimeout(1500);
      const moved = (await poses(page))[0]?.x ?? 0;
      expect(moved).toBeGreaterThan(before);

      await left(page).click();
      await expect(left(page)).toHaveClass(/is-lit/);
      await page.waitForTimeout(300);
      expect((await poses(page))[0]?.x ?? 0).toBeLessThan(moved);

      await go(page).click();
      await expect(go(page)).not.toHaveClass(/is-lit/);
      await expect(left(page)).not.toHaveClass(/is-lit/);
      await expect(go(page)).toBeEnabled();
    });
  }

  test("closed loop keeps running", async ({ page }) => {
    // Going round to the far side of the loop takes long on software WebGL.
    test.setTimeout(180_000);
    await startGame(page);
    await drive(page).click();
    await right(page).click();
    await page.waitForTimeout(3000);
    await expect(go(page)).toHaveClass(/is-lit/);
    await expect(go(page)).toBeEnabled();
    // The lamp keeps the sense the train set off in, round the loop (TASK-056): wait until the
    // locomotive heads left on screen, then the right lamp is still the lit one.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const probe = window.__olektrain;
            const a = probe.poses()[0]?.x ?? 0;
            await new Promise((done) => setTimeout(done, 250));
            return (probe.poses()[0]?.x ?? 0) - a;
          }),
        { timeout: 120_000, intervals: [250] },
      )
      .toBeLessThan(-0.05);
    await expect(right(page)).toHaveClass(/is-lit/);
    await expect(left(page)).not.toHaveClass(/is-lit/);
  });

  test("open end overruns one locomotive length, locks, and Buduj resets", async ({ page }) => {
    await startGame(page);
    await buildLine(page, [2, 4]);
    await drive(page).click();
    await right(page).click();
    // CI renders WebGL in software: in the close-up the frame rate drops below 10 fps and the
    // capped frame time slows the train, so allow well over the 3.5 s of real-time travel.
    await expect(go(page)).toBeDisabled({ timeout: 30_000 });
    await expect(right(page)).toBeDisabled();
    await expect(left(page)).toBeDisabled();
    await expect(go(page)).not.toHaveClass(/is-lit/);
    await expect(page.getByRole("status")).toContainText("Koniec toru");
    const front = ((await poses(page))[0]?.x ?? 0) + 0.23;
    expect(front).toBeCloseTo(6 + 0.46, 2);

    // Jedź cannot be reselected without visiting Buduj (its button is hidden in Jedź).
    await expect(drive(page)).toBeHidden();

    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    await drive(page).click();
    await expect(go(page)).toBeEnabled();
    await expect(right(page)).toBeEnabled();
  });

  test("camera follows the running train and holds its view when it stops (TASK-053)", async ({
    page,
  }) => {
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const overview = await cellWidth(page);

    await right(page).click();
    // Generous timeouts: on software WebGL (CI) the 0.9 s zoom runs on capped frame time.
    await expect.poll(() => cellWidth(page), { timeout: 20_000 }).toBeGreaterThan(overview * 2);

    // Stopped with GO: the close-up stays where the train stopped, like the other cameras. A zoom
    // under way finishes (about 5.3×), then the view does not change.
    await go(page).click();
    await expect
      .poll(() => cellWidth(page), {
        message: "the close-up finishes zooming in after the stop",
        timeout: 30_000,
      })
      .toBeGreaterThan(overview * 4);
    await page.waitForTimeout(1000);
    const held = await cellWidth(page);
    await page.waitForTimeout(1500);
    const after = await cellWidth(page);
    expect(Math.abs(after - held) / held, "the held close-up stays still").toBeLessThan(0.01);
  });

  test("first-person view from the locomotive looks along the line", async ({ page }) => {
    // Two camera switches and two zooms on software WebGL can pass 30 s when workers share a CPU.
    // Doubles the configured budget (30 s locally, 90 s in CI); a fixed value would cut CI.
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const overview = await cellWidth(page);
    // The camera mode is chosen like a locomotive: an icon slot with two icon options.
    const camera = page.getByRole("button", { name: /^Kamera/ });
    const follow = page.locator('#camera-modes [aria-label="Śledzenie"]');
    const cab = page.locator('#camera-modes [aria-label="Z lokomotywy"]');
    await expect(camera).toHaveAccessibleName("Kamera · Śledzenie");
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await choose(page, "Kamera", "Z lokomotywy");
    await expect(camera).toHaveAccessibleName("Kamera · Z lokomotywy");
    await expect(camera).toBeFocused();
    await expect(cab).toHaveAttribute("aria-pressed", "true");
    await expect(follow).toHaveAttribute("aria-pressed", "false");

    // A point on the line ahead of the locomotive appears near the middle of the screen, and
    // a point behind it is out of view.
    const ahead = async (distance: number) =>
      page.evaluate((d) => {
        const [loco] = window.__olektrain.poses();
        if (!loco) return null;
        return window.__olektrain.toClient(loco.x + loco.tx * d, loco.y + loco.ty * d);
      }, distance);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport");
    const front = await ahead(2);
    expect(front?.visible).toBe(true);
    expect(Math.abs((front?.x ?? 0) - viewport.width / 2)).toBeLessThan(viewport.width * 0.05);
    expect((await ahead(-2))?.visible).toBe(false);

    // Arrows keep their meaning: right still drives towards larger x.
    const before = (await poses(page))[0]?.x ?? 0;
    await right(page).click();
    await expect.poll(async () => (await poses(page))[0]?.x ?? 0).toBeGreaterThan(before + 0.5);

    // Back to the follow camera: at rest it shows the whole board again.
    await go(page).click();
    await choose(page, "Kamera", "Śledzenie");
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => cellWidth(page), { timeout: 20_000 }).toBeCloseTo(overview, 1);
    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    await expect(camera).toBeHidden();
  });

  test("Cała mapa fits the tracks to the screen; the slot shows a camera until the train moves (TASK-050, TASK-052)", async ({
    page,
  }) => {
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const overview = await cellWidth(page);
    const camera = page.getByRole("button", { name: /^Kamera/ });
    // After Buduj the slot shows a camera, whatever the mode; the name keeps the mode.
    await expect(camera).toHaveAttribute("data-icon", "camera");
    await expect(camera).toHaveAccessibleName("Kamera · Śledzenie");
    await expect(page.locator("#camera-modes button")).toHaveCount(3);
    await go(page).click();
    await expect(camera).toHaveAttribute("data-icon", "follow");
    await go(page).click();

    await choose(page, "Kamera", "Cała mapa");
    await expect(camera).toHaveAccessibleName("Kamera · Cała mapa");
    await expect(camera).toHaveAttribute("data-icon", "overview");
    // The tracks fill the screen (far closer than the whole-board overview), both ends of the
    // line stay in view, and the camera stays put while driving.
    await expect.poll(() => cellWidth(page)).toBeGreaterThan(overview * 1.5);
    const close = await cellWidth(page);
    const [first, last] = await page.evaluate(() => [
      window.__olektrain.cellCenter(2, 4),
      window.__olektrain.cellCenter(15, 4),
    ]);
    const size = page.viewportSize();
    if (!first || !last || !size) throw new Error("not laid out");
    for (const end of [first, last]) {
      expect(end.x).toBeGreaterThan(0);
      expect(end.x).toBeLessThan(size.width);
      expect(end.y).toBeGreaterThan(0);
      expect(end.y).toBeLessThan(size.height);
    }
    // Spans most of the screen width: no wide margin left round the tracks.
    expect(last.x - first.x).toBeGreaterThan(size.width * 0.6);
    const start = (await poses(page))[0]?.x ?? 0;
    await right(page).click();
    await expect
      .poll(async () => (await poses(page))[0]?.x ?? 0, { timeout: 20_000 })
      .toBeGreaterThan(start + 0.5);
    expect(await cellWidth(page)).toBeCloseTo(close, 1);

    // Back to Buduj and Jedź: the camera icon again until the train is started.
    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    await drive(page).click();
    await expect(camera).toHaveAttribute("data-icon", "camera");
    await right(page).click();
    await expect(camera).toHaveAttribute("data-icon", "overview");
  });

  test("a plane flies across the Cała mapa and Śledzenie views in sight (TASK-054)", async ({
    page,
  }) => {
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const size = page.viewportSize();
    if (!size) throw new Error("no viewport");
    for (const mode of ["Cała mapa", "Śledzenie"]) {
      await choose(page, "Kamera", mode);
      if (mode === "Śledzenie") await right(page).click();
      // Watch the whole pass frame by frame in the page: a fast pass through the close-up takes
      // only a couple of seconds, too short for polling from the test.
      const pass = await page.evaluate(
        async ({ width, height }) => {
          window.__olektrain.showAmbient("plane");
          let frames = 0;
          let nearest = Infinity;
          const started = performance.now();
          while (window.__olektrain.ambient() === "plane" && performance.now() - started < 40_000) {
            await new Promise(requestAnimationFrame);
            const at = window.__olektrain.ambientClient();
            if (at?.visible && at.x > 0 && at.x < width && at.y > 0 && at.y < height) {
              frames++;
              nearest = Math.min(nearest, Math.abs(at.x - width / 2));
            }
          }
          return { frames, nearest };
        },
        { width: size.width, height: size.height },
      );
      expect(pass.frames, `the plane shows in ${mode}`).toBeGreaterThan(0);
      // In Cała mapa it crosses slowly through the middle of the screen.
      if (mode === "Cała mapa") expect(pass.nearest).toBeLessThan(size.width * 0.15);
    }
  });

  test("the sound button next to the camera slot switches on and off (TASK-026)", async ({
    page,
  }) => {
    await startGame(page);
    await buildLine(page, [2, 4]);
    await drive(page).click();
    const sound = page.getByRole("button", { name: "Dźwięk" });
    const camera = page.getByRole("button", { name: /^Kamera/ });
    await expect(sound).toBeVisible();
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    const [s, c] = await Promise.all([sound.boundingBox(), camera.boundingBox()]);
    if (!s || !c) throw new Error("not laid out");
    // Right of the camera slot, in the same row and of the same size.
    expect(s.x).toBeGreaterThan(c.x + c.width);
    expect(s.x - (c.x + c.width)).toBeLessThan(20);
    expect(Math.abs(s.y - c.y)).toBeLessThan(2);
    expect(Math.abs(s.width - c.width)).toBeLessThan(1);
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    await expect(sound).toHaveAttribute("title", "Dźwięk wyłączony");
    // No options open: it is a plain toggle.
    await expect(sound).not.toHaveAttribute("aria-expanded", /.*/);
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await expect(sound).toHaveAttribute("title", "Dźwięk włączony");
  });

  test("turnout buttons round GO light up ahead of a turnout and pick the way", async ({
    page,
  }) => {
    test.setTimeout(test.info().timeout * 2);
    await startGame(page);
    // A line into a turnout entered from its common end; the branch curves down (the driver's
    // right when heading right) and ends open, so the main line is the route the train starts on.
    await buildLine(page, [0, 2]);
    await choose(page, "Zwrotnice", "Zwrotnica pozioma, od lewej, odnoga w dół");
    await clickCell(page, 4, 4);
    await choose(page, "Tory proste", "Tor poziomy");
    await clickCell(page, 6, 4);
    await drive(page).click();
    // No icons next to turnouts any more.
    await expect(page.getByRole("group", { name: "Zwrotnice na mapie" })).toHaveCount(0);

    const turnLeft = page.getByRole("button", { name: /^Zwrotnica w lewo/ });
    const turnRight = page.getByRole("button", { name: /^Zwrotnica w prawo/ });
    // The size of the direction lamps, 80% of the base lamp; GO is 115%. Every button is the same gap
    // away from GO's edge, the turnout buttons up to the left and right of it.
    const box = async (name: RegExp | string) => {
      const found = await page.getByRole("button", { name }).boundingBox();
      if (!found) throw new Error(`no box for ${String(name)}`);
      return found;
    };
    const [l, r, back, toggle, forward] = await Promise.all([
      box(/^Zwrotnica w lewo/),
      box(/^Zwrotnica w prawo/),
      box("Kierunek w lewo"),
      box(/^GO —/),
      box("Kierunek w prawo"),
    ]);
    expect(Math.abs(l.width - back.width)).toBeLessThan(1);
    expect(Math.abs(r.width - forward.width)).toBeLessThan(1);
    expect(toggle.width / back.width).toBeCloseTo(1.15 / 0.8, 1);
    expect(l.y + l.height).toBeLessThan(back.y);
    expect(l.x + l.width / 2).toBeLessThan(toggle.x + toggle.width / 2);
    expect(r.x + r.width / 2).toBeGreaterThan(toggle.x + toggle.width / 2);
    const centre = (b: { x: number; y: number; width: number; height: number }) => ({
      x: b.x + b.width / 2,
      y: b.y + b.height / 2,
    });
    const gap = (b: { x: number; y: number; width: number; height: number }) =>
      Math.hypot(centre(b).x - centre(toggle).x, centre(b).y - centre(toggle).y) -
      (toggle.width + b.width) / 2;
    const gaps = [l, r, back, forward].map(gap);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(2);
    expect(Math.min(...gaps)).toBeGreaterThan(0);

    // The train starts near the turnout facing it, so the buttons are enabled; straight is set,
    // so the left button glows and the right one stays dark.
    await expect(turnLeft).toBeEnabled();
    await expect(turnLeft).toHaveClass(/is-lit/);
    await expect(turnRight).not.toHaveClass(/is-lit/);
    await expect(turnLeft).toHaveAttribute("aria-pressed", "true");
    await turnRight.click();
    await expect(turnRight).toHaveAttribute("aria-pressed", "true");
    await expect(turnRight).toHaveClass(/is-lit/);
    await expect(turnLeft).toHaveAttribute("aria-pressed", "false");
    // The way not chosen shows its symbol orange, like the direction lamp not chosen.
    const orange = "rgb(245, 165, 58)";
    await expect(turnLeft).toHaveCSS("color", orange);
    await expect(left(page)).toHaveCSS("color", orange);
    // The Y arrows (TASK-041): the button's own way in the symbol colour, the other way muted,
    // on the dark lens and on the lit one.
    await expect(turnLeft.locator(".route-off")).toHaveCSS("color", "rgb(140, 123, 100)");
    await expect(turnRight).toHaveCSS("color", "rgb(51, 33, 13)");
    await expect(turnRight.locator(".route-off")).toHaveCSS("color", "rgb(138, 90, 34)");
    // GO keeps its own pale symbol.
    await expect(go(page)).toHaveCSS("color", "rgb(236, 255, 244)");
    await right(page).click();
    // The train takes the branch down; once past the turnout the buttons go dark.
    await expect
      .poll(async () => (await poses(page))[0]?.y ?? 0, { timeout: 30_000 })
      .toBeGreaterThan(6);
    await expect(turnLeft).toBeDisabled();
    // Dark buttons stay opaque; only the symbol fades, well down.
    const fade = await turnLeft.evaluate((button) => [
      getComputedStyle(button).opacity,
      getComputedStyle(button.querySelector("svg") ?? button).opacity,
    ]);
    expect(fade).toEqual(["1", "0.3"]);
  });

  test("with reduced motion the camera keeps the whole board", async ({ page }) => {
    // Building seven pieces and driving on software WebGL can pass 30 s when workers share a CPU.
    // Doubles the configured budget (30 s locally, 90 s in CI); a fixed value would cut CI.
    test.setTimeout(test.info().timeout * 2);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const overview = await cellWidth(page);
    const start = (await poses(page))[0]?.x ?? 0;
    await right(page).click();
    await expect(go(page)).toHaveClass(/is-lit/);
    // Longer than a full zoom (0.9 s) at train speed 1.35 cells/s.
    await expect.poll(async () => (await poses(page))[0]?.x ?? 0).toBeGreaterThan(start + 1.5);
    expect(await cellWidth(page)).toBeCloseTo(overview, 1);
  });

  test("empty board disables driving", async ({ page }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Wyczyść" }).click();
    await drive(page).click();
    await expect(go(page)).toBeDisabled();
    await expect(page.getByRole("status")).toContainText("Ułóż co najmniej jeden");
  });
});
