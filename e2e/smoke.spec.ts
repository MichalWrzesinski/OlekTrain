import { expect, test } from "@playwright/test";

test("Start opens Build with a preset and Drive switches the view (CP-001 smoke)", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();

  const build = page.getByRole("button", { name: "Buduj" });
  const drive = page.getByRole("button", { name: "Jedź", exact: true });
  // Only the mode to switch to is offered.
  await expect(build).toBeHidden();
  await expect(drive).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Gotowa trasa. Zmień ją albo wybierz Jedź.");
  await expect(page.getByRole("button", { name: "Wyczyść" })).toBeEnabled();

  // Top-left icon row, from the left: menu, mode switch, Losuj, Wyczyść.
  const row = await Promise.all(
    ["Menu główne", "Jedź", "Losuj", "Wyczyść"].map((name) =>
      page.getByRole("button", { name, exact: true }).boundingBox(),
    ),
  );
  const gaps: number[] = [];
  for (let i = 1; i < row.length; i++) {
    const [left, right] = [row[i - 1], row[i]];
    if (!left || !right) throw new Error("icon not laid out");
    gaps.push(right.x - (left.x + left.width));
    expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  }
  // Evenly spaced.
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
  expect(Math.min(...gaps)).toBeGreaterThan(0);

  await drive.click();
  await expect(drive).toBeHidden();
  await expect(build).toBeFocused();
  await expect(page.getByRole("button", { name: "Wyczyść" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Losuj" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Kamera · Śledzenie" })).toBeVisible();

  await build.click();
  await expect(drive).toBeFocused();
  await page.getByRole("button", { name: "Wyczyść" }).click();
  await expect(page.getByRole("button", { name: "Wyczyść" })).toBeDisabled();

  await page.getByRole("button", { name: "Menu główne" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeFocused();
  expect(errors).toEqual([]);
});

test("The ? button opens the dedication page and comes back (TASK-023)", async ({ page }) => {
  await page.goto("/");
  const info = page.getByRole("button", { name: "O grze" });
  const box = await info.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport) throw new Error("not laid out");
  // Top right corner of the title screen.
  expect(box.x + box.width).toBeGreaterThan(viewport.width - 40);
  expect(box.y).toBeLessThan(40);
  await info.click();
  const page2 = page.getByRole("region", { name: "O grze" });
  await expect(page2).toBeVisible();
  await expect(page2).toContainText(
    "Dla kochanego Olka, prawdziwego małego wojownika. Niech ta gra będzie chwilą oddechu na " +
      "osłodę szpitalnych dni w walce o nowe serce. Kochamy Cię i jesteśmy z Ciebie bardzo dumni!",
  );
  await expect(page2).toContainText("Agata i Michał Wrzesińscy");
  await expect(page2).toContainText("© 2026 webhome");
  await expect(page.getByRole("button", { name: "Start" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page2).toBeHidden();
  await expect(info).toBeFocused();
  await info.click();
  await page.getByRole("button", { name: "Menu główne" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
});
