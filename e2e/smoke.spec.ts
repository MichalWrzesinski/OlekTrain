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
  await expect(build).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText("Gotowa trasa. Zmień ją albo wybierz Jedź.");
  await expect(page.getByRole("button", { name: "Wyczyść" })).toBeEnabled();

  await drive.click();
  await expect(drive).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Wyczyść" })).toBeHidden();

  await build.click();
  await page.getByRole("button", { name: "Wyczyść" }).click();
  await expect(page.getByRole("button", { name: "Wyczyść" })).toBeDisabled();

  await page.getByRole("button", { name: "Menu główne" }).click();
  await expect(page.getByRole("button", { name: "Start" })).toBeFocused();
  expect(errors).toEqual([]);
});
