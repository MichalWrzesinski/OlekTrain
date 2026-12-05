import { expect, test } from "@playwright/test";

// A board with every cell planted (pines, broadleaf trees and houses) and no track.
const FOREST = JSON.stringify({
  version: 1,
  items: Array.from({ length: 200 }, (_, i) => [
    ["pine", "leaf", "house"][i % 3],
    i % 20,
    Math.floor(i / 20),
  ]),
});

test("A board full of scenery renders in a few dozen draw calls (TASK-022)", async ({ page }) => {
  await page.addInitScript((layout) => {
    window.localStorage.setItem("olektrain.layout", layout);
  }, FOREST);
  await page.goto("/?e2e");
  await page.getByRole("button", { name: "Start" }).click();
  await expect.poll(() => page.evaluate(() => window.__olektrain.items().length)).toBe(200);
  // One mesh per tree part was ~1300 calls for this board; instancing keeps it to one call per
  // template part plus the island, so the count no longer grows with the number of trees.
  const calls = () => page.evaluate(() => window.__olektrain.drawCalls());
  // A frame has been drawn (0 means none yet), then the count stays small.
  await expect.poll(calls).toBeGreaterThan(0);
  expect(await calls()).toBeLessThan(150);
  await page.getByRole("button", { name: "Jedź", exact: true }).click();
  await expect(page.getByRole("button", { name: "Buduj", exact: true })).toBeVisible();
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect.poll(calls).toBeGreaterThan(0);
  expect(await calls()).toBeLessThan(150);
});
