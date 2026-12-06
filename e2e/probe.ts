import type { Page } from "@playwright/test";

export interface Pose {
  x: number;
  y: number;
  tx: number;
  ty: number;
}

interface Probe {
  poses(): Pose[];
  items(): { uid: number; defId: string; x: number; y: number }[];
  cellCenter(x: number, y: number): { x: number; y: number } | null;
  figure(): { x: number; y: number } | null;
  figureYaw(): number;
  season(): "summer" | "winter";
  snowman(): { x: number; y: number } | null;
  ghost(): { defId: string; x: number; y: number } | null;
  ambient(): string | null;
  /** Where the ambient event is on the page (TASK-054). */
  ambientClient(): { x: number; y: number; visible: boolean } | null;
  /** The sheep in the pens: board position and heading (TASK-054). */
  sheep(): { x: number; y: number; heading: number }[];
  /** Snow or rain: the session's kind, how hard it falls and what the layer shows (TASK-054). */
  weather(): { kind: "snow" | "rain" | null; intensity: number; showing: "snow" | "rain" | null };
  /** Start an ambient event now (TASK-054). */
  showAmbient(kind: "balloon" | "birds" | "plane" | "butterflies" | "sleigh"): void;
  free(x: number, y: number): boolean;
  toClient(x: number, y: number): { x: number; y: number; visible: boolean } | null;
  /** Draw calls of the last rendered frame. */
  drawCalls(): number;
  /** Pixel ratio the canvas draws at (TASK-047). */
  pixelRatio(): number;
  /** Sound effects: on/off, whether the train loop should be heard, one-shots played. */
  /** `context` and `loop` say what is really audible: the audio context state, a loop node playing. */
  sound(): {
    on: boolean;
    looping: boolean;
    played: string[];
    context: string;
    loop: boolean;
    /** Audio contexts made so far (a stopped one is replaced on the next gesture). */
    contexts: number;
  };
  /** Suspend the audio context, as Safari does to a page left in the background (TASK-051). */
  suspendSound(): Promise<void>;
}

declare global {
  interface Window {
    __olektrain: Probe;
  }
}

export const poses = (page: Page) => page.evaluate(() => window.__olektrain.poses());
export const items = (page: Page) => page.evaluate(() => window.__olektrain.items());

/** Click a board cell in Buduj through the real canvas picking path. */
export async function clickCell(page: Page, x: number, y: number) {
  const point = await page.evaluate(({ cx, cy }) => window.__olektrain.cellCenter(cx, cy), {
    cx: x,
    cy: y,
  });
  if (!point) throw new Error("stage not ready");
  await page.mouse.click(point.x, point.y);
}

/** Choose an item from a palette by its group label and option label prefix. */
export async function choose(page: Page, palette: string, option: string) {
  await page.getByRole("button", { name: new RegExp(`^${palette}`) }).click();
  await page
    .getByRole("group", { name: palette })
    .getByRole("button", { name: new RegExp(`^${option}`) })
    .click();
}
