// Verifies the PWA update flow (CP-004) against two production builds:
// v1 installs and controls the page; v2 is deployed; the open page and new tabs stay on v1
// until the player accepts on the title screen; afterwards only v2 assets are loaded.
// v2 differs from v1 in the hashed bundle (version compiled in) and in a stable-named public file
// (a marker appended to public/assets/ikona.svg for the v2 build only, restored afterwards).
// Usage: npm run verify:pwa-update   (builds twice; leaves dist/ as the last build)
import { execSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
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

const MARKER = "olektrain-pwa-update-marker";
const iconPath = "public/assets/ikona.svg";
const iconOriginal = readFileSync(iconPath, "utf8");
const browser = await chromium.launch();
try {
  deploy("pwa-update-1");
  const v1Assets = readdirSync(join(root, "assets"));
  const context = await browser.newContext();
  const page = await context.newPage();
  const build = (target) => target.evaluate(() => document.documentElement.dataset.build);
  const icon = (target) =>
    target.evaluate(
      async (marker) => (await (await fetch("./assets/ikona.svg")).text()).includes(marker),
      MARKER,
    );
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 30_000,
  });
  check((await build(page)) === "pwa-update-1", "v1 installed and controlling the page");

  writeFileSync(iconPath, `${iconOriginal}\n<!--${MARKER}-->\n`);
  try {
    deploy("pwa-update-2");
  } finally {
    writeFileSync(iconPath, iconOriginal);
  }
  const v2Assets = readdirSync(join(root, "assets"));
  check(
    v2Assets.some((name) => name.endsWith(".js") && !v1Assets.includes(name)),
    "v2 has a different hashed bundle",
  );

  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await page.locator("#update-app").waitFor({ state: "visible", timeout: 30_000 });
  check((await build(page)) === "pwa-update-1", "update offered while the page stays on v1");
  check(!(await icon(page)), "the open page still gets the v1 public image");
  const other = await context.newPage();
  await other.goto(url);
  check((await build(other)) === "pwa-update-1", "a new window keeps the v1 bundle");
  check(!(await icon(other)), "a new window keeps the v1 public image");
  await other.close();

  await Promise.all([page.waitForEvent("load"), page.locator("#update-app").click()]);
  check((await build(page)) === "pwa-update-2", "after accepting, the page runs the v2 bundle");
  check(await icon(page), "after accepting, the public image is v2");
  const loaded = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => new URL(entry.name).pathname)
      .filter((path) => path.includes("/assets/")),
  );
  check(
    loaded.length > 0 && loaded.every((path) => v2Assets.includes(path.split("/").pop() ?? "")),
    "every loaded asset exists in v2",
  );
  const newBundle = v2Assets.find((name) => name.endsWith(".js") && !v1Assets.includes(name));
  check(
    loaded.some((path) => path.endsWith(`/${newBundle ?? "?"}`)),
    "the new v2 bundle is the one loaded",
  );
} finally {
  await browser.close();
  server.close();
  rmSync(root, { recursive: true, force: true });
  writeFileSync(iconPath, iconOriginal);
}
