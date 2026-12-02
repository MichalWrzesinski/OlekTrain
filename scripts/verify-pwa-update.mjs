// Verifies the PWA update flow (CP-004) against two production builds:
// v1 installs and controls the page; v2 is deployed; the open page and new tabs stay on v1
// until the player accepts on the title screen; afterwards only v2 assets are loaded.
// Usage: npm run verify:pwa-update   (builds twice; leaves dist/ as the last build)
import { execSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const root = mkdtempSync(join(tmpdir(), "olektrain-pwa-"));
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
  let file = join(root, path === "/" ? "index.html" : path);
  if (!file.startsWith(root) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    file = join(root, "index.html");
  }
  response.writeHead(200, {
    "content-type": types[extname(file)] ?? "application/octet-stream",
    "cache-control": "no-cache",
  });
  response.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
const address = server.address();
const url = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}/`;

const deploy = (version) => {
  execSync("npm run build", {
    env: { ...process.env, VITE_APP_VERSION: version },
    stdio: "ignore",
  });
  for (const entry of readdirSync(root)) rmSync(join(root, entry), { recursive: true });
  cpSync("dist", root, { recursive: true });
};
const check = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`ok - ${message}`);
};

const browser = await chromium.launch();
try {
  deploy("pwa-update-1");
  const context = await browser.newContext();
  const page = await context.newPage();
  const version = (target) =>
    target.evaluate(() =>
      document.querySelector('meta[name="olektrain-version"]')?.getAttribute("content"),
    );
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 30_000,
  });
  check((await version(page)) === "pwa-update-1", "v1 installed and controlling the page");

  deploy("pwa-update-2");
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await page.locator("#update-app").waitFor({ state: "visible", timeout: 30_000 });
  check((await version(page)) === "pwa-update-1", "update offered while the page stays on v1");
  const other = await context.newPage();
  await other.goto(url);
  check((await version(other)) === "pwa-update-1", "a new window keeps v1 until accepted");
  await other.close();

  await Promise.all([page.waitForEvent("load"), page.locator("#update-app").click()]);
  check((await version(page)) === "pwa-update-2", "after accepting, the page runs v2");
  const current = readdirSync(join(root, "assets"));
  const scripts = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => name.endsWith(".js")),
  );
  check(
    scripts.every((name) => current.includes(name.split("/").pop() ?? "")),
    "only v2 scripts are loaded",
  );
} finally {
  await browser.close();
  server.close();
  rmSync(root, { recursive: true, force: true });
}
