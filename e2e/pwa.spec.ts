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

  test("the page links the button icon as SVG, ICO and Apple touch favicons (TASK-042)", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    const links = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLLinkElement>(
          "link[rel~=icon], link[rel=apple-touch-icon]",
        ),
      ].map((link) => link.getAttribute("href")),
    );
    expect(links).toEqual(["./favicon.ico", "./assets/ikona.svg", "./icons/apple-touch-icon.png"]);
    // The ICO holds 16, 32 and 48 px images.
    const icoResponse = await request.get("/favicon.ico");
    expect(icoResponse.ok()).toBe(true);
    const ico = await icoResponse.body();
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(3);
    expect([0, 1, 2].map((i) => ico.readUInt8(6 + 16 * i))).toEqual([16, 32, 48]);
    const svgResponse = await request.get("/assets/ikona.svg");
    expect(svgResponse.ok()).toBe(true);
    expect(await svgResponse.text()).toContain("#d93623");
    // Both favicons are precached for offline play.
    const worker = await (await request.get("/sw.js")).text();
    expect(worker).toContain("favicon.ico");
    expect(worker).toContain("assets/ikona.svg");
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
