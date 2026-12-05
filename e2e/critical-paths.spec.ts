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
const go = (page: Page) => page.getByRole("button", { name: /^Jedź —/ });
const right = (page: Page) => page.getByRole("button", { name: "Kierunek w prawo" });
const left = (page: Page) => page.getByRole("button", { name: "Kierunek w lewo" });

test.describe("CP-001 Start, edit and drive", () => {
  test("edits the board and shows the same layout in Jedź", async ({ page }) => {
    await startGame(page);
    expect((await items(page)).length).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Wyczyść" }).click();
    expect(await items(page)).toEqual([]);
    await expect(page.getByRole("button", { name: "Wyczyść" })).toBeDisabled();

    // Out of bounds leaves the layout unchanged.
    await choose(page, "Tory proste", "Tor poziomy");
    await clickCell(page, 19, 0);
    expect(await items(page)).toEqual([]);
    await expect(page.getByRole("status")).toContainText("nie mieści");

    await clickCell(page, 4, 4);
    await choose(page, "Drzewa i dworce", "Choinka");
    await clickCell(page, 8, 2);
    // Overlap is rejected even when clicking a free cell whose footprint is taken.
    await choose(page, "Drzewa i dworce", "Dworzec z peronem poziomo");
    await clickCell(page, 6, 2);
    expect((await items(page)).map((item) => item.defId)).toEqual(["straight-h", "pine"]);

    // Clicking any cell of an item removes the whole item even with a tool selected.
    await clickCell(page, 5, 4);
    expect((await items(page)).map((item) => item.defId)).toEqual(["pine"]);
    await clickCell(page, 4, 4);
    expect((await items(page)).map((item) => item.defId)).toEqual(["pine", "station-h"]);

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
    expect(first.filter((item) => item.defId.startsWith("turnout-")).length).toBeGreaterThan(3);

    await page.getByRole("button", { name: "Losuj" }).click();
    const second = await items(page);
    expect(second).not.toEqual(first);

    await drive(page).click();
    await expect(page.getByRole("group", { name: "Zwrotnice na mapie" })).toBeVisible();
    await right(page).click();
    await expect(go(page)).toHaveClass(/is-lit/);
  });

  test("the girl stands on a different free cell on every entry into Jedź", async ({ page }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Losuj" }).click();
    const occupied = new Set<string>();
    const sizes: Record<string, readonly [number, number]> = {
      "straight-h": [2, 1],
      "straight-v": [1, 2],
      "straight-h1": [1, 1],
      "straight-v1": [1, 1],
      "station-h": [3, 1],
      "station-v": [1, 3],
      pine: [1, 1],
      leaf: [1, 1],
    };
    for (const item of await items(page)) {
      // Curves and turnouts are 2 × 2.
      const [w, h] = sizes[item.defId] ?? [2, 2];
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) occupied.add(`${item.x + dx},${item.y + dy}`);
      }
    }
    const figure = () => page.evaluate(() => window.__olektrain.figure());
    let previous: { x: number; y: number } | null = null;
    for (let entry = 0; entry < 3; entry++) {
      await drive(page).click();
      const cell = await figure();
      expect(cell).not.toBeNull();
      if (!cell) return;
      expect(occupied.has(`${cell.x},${cell.y}`)).toBe(false);
      expect(cell).not.toEqual(previous);
      previous = cell;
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
    await startGame(page);
    await drive(page).click();
    await right(page).click();
    await page.waitForTimeout(3000);
    await expect(go(page)).toHaveClass(/is-lit/);
    await expect(go(page)).toBeEnabled();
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

  test("camera follows the running train and returns to the whole board at rest", async ({
    page,
  }) => {
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const overview = await cellWidth(page);

    await right(page).click();
    // Generous timeouts: on software WebGL (CI) the 0.9 s zoom runs on capped frame time.
    await expect.poll(() => cellWidth(page), { timeout: 20_000 }).toBeGreaterThan(overview * 2);

    await go(page).click();
    await expect.poll(() => cellWidth(page), { timeout: 20_000 }).toBeCloseTo(overview, 1);
  });

  test("first-person view from the locomotive looks along the line", async ({ page }) => {
    await startGame(page);
    await buildLine(page, [2, 4, 6, 8, 10, 12, 14]);
    await drive(page).click();
    const overview = await cellWidth(page);
    const follow = page.getByRole("button", { name: "Śledzenie" });
    const cab = page.getByRole("button", { name: "Z lokomotywy" });
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await cab.click();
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
    await follow.click();
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => cellWidth(page), { timeout: 20_000 }).toBeCloseTo(overview, 1);
    await page.getByRole("button", { name: "Buduj", exact: true }).click();
    await expect(page.getByRole("group", { name: "Kamera" })).toBeHidden();
  });

  test("turnout controls in the top-left corner stay available in the overview", async ({
    page,
  }) => {
    await startGame(page);
    await page.getByRole("button", { name: "Wyczyść" }).click();
    await choose(page, "Zwrotnice", "Zwrotnica pozioma, od lewej, odnoga w dół");
    await clickCell(page, 0, 0);
    await drive(page).click();
    await expect(page.getByRole("button", { name: /^Zwrotnica, pole 1, 1/ })).toBeVisible();
  });

  test("with reduced motion the camera keeps the whole board", async ({ page }) => {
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
