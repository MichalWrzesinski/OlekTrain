import { expect, test } from "@playwright/test";
import "./probe";

test.describe("CP-004 PWA", () => {
  test("manifest declares an installable landscape app", async ({ request }) => {
    const response = await request.get("/manifest.webmanifest");
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as {
      display: string;
      orientation: string;
      start_url: string;
      icons: { src: string; sizes: string; purpose: string }[];
    };
    expect(manifest).toMatchObject({ display: "standalone", orientation: "landscape" });
    const icons = manifest.icons.map((icon) => `${icon.sizes}:${icon.purpose}`);
    expect(icons).toEqual(
      expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]),
    );
    for (const icon of manifest.icons) {
      const file = await request.get(`/${icon.src}`);
      expect(file.ok(), icon.src).toBe(true);
      expect(file.headers()["content-type"]).toContain("image/png");
    }
  });

  test("after the first load the game starts and drives offline", async ({ page, context }) => {
    await page.goto("/?e2e");
    await expect(page.getByRole("status")).toHaveText("Gra jest gotowa do pracy bez internetu.", {
      timeout: 30_000,
    });

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    const images = await page.evaluate(
      () => [...document.images].filter((img) => img.complete && img.naturalWidth > 0).length,
    );
    expect(images).toBeGreaterThanOrEqual(3);

    await page.getByRole("button", { name: "Start" }).click();
    await page.getByRole("button", { name: "Jedź", exact: true }).click();
    const before = await page.evaluate(() => window.__olektrain.poses()[0]?.x ?? 0);
    await page.getByRole("button", { name: "Kierunek w prawo" }).click();
    await expect
      .poll(async () => page.evaluate(() => window.__olektrain.poses()[0]?.x ?? 0))
      .not.toBe(before);
    await context.setOffline(false);
  });

  test("PWA notices never replace the game's status during play", async ({ page }) => {
    await page.goto("/?e2e");
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByRole("status")).toHaveText("Gotowa trasa. Zmień ją albo wybierz Jedź.");
    // Give the service worker time to finish installing while the game is open.
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
      timeout: 30_000,
    });
    await expect(page.getByRole("status")).toHaveText("Gotowa trasa. Zmień ją albo wybierz Jedź.");
  });
});
