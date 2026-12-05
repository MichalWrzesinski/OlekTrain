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
  for (let i = 1; i < row.length; i++) {
    const [left, right] = [row[i - 1], row[i]];
    expect(left && right && right.x > left.x + left.width - 1).toBe(true);
    expect(Math.abs((left?.y ?? 0) - (right?.y ?? 1))).toBeLessThan(2);
  }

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
