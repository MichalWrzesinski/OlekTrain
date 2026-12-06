import type { PlacedItem } from "../game/board";
import {
  CURVES,
  type LocomotiveId,
  type SceneryDefinition,
  type TrackDefinition,
  type WagonId,
} from "../game/catalogue";
import { linkSection } from "../game/network";

/** SVG icons ported from the prototype; scenery icons reference symbols in index.html. */
const icon = (content: string) => `<svg viewBox="0 0 40 40" aria-hidden="true">${content}</svg>`;

type Sample = (t: number) => readonly [number, number, number, number];

function railGraphic(sample: Sample, steps: number, sleepers: number) {
  const point = (t: number, offset: number) => {
    const [x, y, nx, ny] = sample(t);
    return `${(x + nx * offset).toFixed(2)} ${(y + ny * offset).toFixed(2)}`;
  };
  const ties = Array.from({ length: sleepers }, (_, index) => {
    const t = (index + 0.5) / sleepers;
    return `M${point(t, -6.5)}L${point(t, 6.5)}`;
  }).join("");
  const rails = [-3.2, 3.2]
    .map((offset) => {
      const segments = Array.from({ length: steps + 1 }, (_, i) => point(i / steps, offset));
      return `M${segments.join("L")}`;
    })
    .join("");
  const layer = (stroke: string, width: number) =>
    `<path d="${rails}" stroke="${stroke}" stroke-width="${width}"/>`;
  return {
    ties: `<path d="${ties}" stroke="#593319" stroke-width="3.6"/><path d="${ties}" stroke="#a76432" stroke-width="2.3"/><path d="${ties}" stroke="#cf9250" stroke-width=".8"/>`,
    rails: layer("#353743", 3.1) + layer("#b7c8d0", 1.8) + layer("#eef8f7", 0.55),
  };
}

const CORNERS: readonly (readonly [number, number, number])[] = [
  [30, 10, Math.PI],
  [30, 30, (3 * Math.PI) / 2],
  [10, 30, 2 * Math.PI],
  [10, 10, Math.PI / 2],
];

export function trackIcon(def: TrackDefinition): string {
  if (def.kind === "turnout") return turnoutIcon(def);
  const arc = CURVES.indexOf(def);
  const sample: Sample = (t) => {
    const corner = CORNERS[arc];
    if (!corner) {
      // Two-cell straights span the icon; one-cell straights span half of it.
      const length = Math.max(def.w, def.h) * 16;
      const along = 20 - length / 2 + length * t;
      return def.ports.a?.[1] === def.ports.b?.[1] ? [along, 20, 0, 1] : [20, along, 1, 0];
    }
    const [cx, cy, start] = corner;
    const angle = start - (Math.PI / 2) * t;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    return [cx + 20 * nx, cy + 20 * ny, nx, ny];
  };
  const ties = arc < 0 ? Math.max(def.w, def.h) * 3 + 1 : 7;
  const { ties: sleepers, rails } = railGraphic(sample, arc < 0 ? 1 : 16, ties);
  return icon(`<g fill="none" stroke-linejoin="round">${sleepers}${rails}</g>`);
}

function turnoutIcon(def: TrackDefinition): string {
  const item: PlacedItem = { uid: 0, defId: def.id, x: 0, y: 0 };
  const drawings = def.links.map((link) => {
    const section = linkSection({ item, def }, link);
    return railGraphic(
      (t) => {
        const { x, y, tx, ty } = section.sample(t);
        return [7.5 + x * 12.5, 7.5 + y * 12.5, -ty, tx];
      },
      24,
      7,
    );
  });
  return icon(
    `<g fill="none" stroke-linejoin="round">${drawings.map((d) => d.ties).join("")}${drawings
      .map((d) => d.rails)
      .join("")}</g>`,
  );
}

export function sceneryIcon(def: SceneryDefinition): string {
  const sprite = def.kind === "station" ? "station" : `${def.kind}-side`;
  const angle = def.h === 3 ? 90 : 0;
  return icon(
    `<use href="#scenery-${sprite}" width="40" height="40" transform="rotate(${angle} 20 20)"/>`,
  );
}

const COLORS: Record<LocomotiveId | WagonId, string> = {
  steam: "#d93623",
  electric: "#2676c4",
  diesel: "#538a31",
  passenger: "#2676c4",
  tank: "#eba62c",
  coal: "#538a31",
};

/** The red steam locomotive's body in its 40 × 40 box, facing left (wheels drawn separately). */
const STEAM_SHELL = `<path d="M5 18h5v-6h5v6h6V9h12v22H5z" fill="#d93623" stroke="#512812" stroke-width="2"/><path d="M24 13h6v7h-6z" fill="#b9ebff"/><path d="M8 12h9M19 9h16" stroke="#572d17" stroke-width="3"/><path d="M4 27h6" stroke="#ffdf86" stroke-width="3"/>`;

export function vehicleIcon(type: LocomotiveId | WagonId): string {
  const color = COLORS[type];
  const shells: Record<LocomotiveId | WagonId, string> = {
    passenger: `<rect x="4" y="12" width="32" height="19" rx="4" fill="${color}" stroke="#512812" stroke-width="2"/><path d="M10 17h4v6h-4zm8 0h4v6h-4zm8 0h4v6h-4z" fill="#c6efff"/>`,
    tank: `<path d="M7 27v4m26-4v4" stroke="#48301c" stroke-width="2.4"/><path d="M17 11h7v4h-7z" fill="#9d631a" stroke="#5b381d" stroke-width="1.5"/><rect x="3.5" y="14" width="33" height="14.5" rx="7.25" fill="${color}" stroke="#69431c" stroke-width="1.7"/><path d="M9 17h21" stroke="#ffe0a2" stroke-width="2" stroke-linecap="round"/><path d="M12 14.8v12.7m16-12.7v12.7" stroke="#8a5922" stroke-width="1.6"/><path d="M18 18v10m4-10v10m-4-7h4m-4 4h4" stroke="#695032" stroke-width="1"/>`,
    coal: `<path d="m6 19 3-4 4 1 4-5 5 2 3-1 4 4 4-1 3 4z" fill="#454b4d" stroke="#292f32" stroke-width="1.6" stroke-linejoin="round"/><path d="m10 17 2 1m5-4 2 .8m5 .4 2 1.5" stroke="#8a8e8d" stroke-width="1.5" stroke-linecap="round"/><path d="M3.5 18h33l-4 11h-25z" fill="${color}" stroke="#314323" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 19h31" stroke="#badd88" stroke-width="1.6"/><path d="M12 20l1 7m7-7v7m8-7-1 7" stroke="#33502b" stroke-width="1.7"/>`,
    steam: STEAM_SHELL,
    electric: `<path d="M3 26c2-5 5-10 10-13 3-2 7-2 11-2h10c2 0 3 2 3 4v13c0 2-1 3-3 3H6c-3 0-5-2-3-5Z" fill="${color}" stroke="#163349" stroke-width="1.6"/><path d="M8 21c3-4 6-7 11-7l-4 7Z" fill="#163349"/><path d="M10 20c2-2 4-4 6-4" stroke="#8bd6fa" stroke-width="1.1"/><path d="M23 15h4v5h-4zm7 0h4v5h-4z" fill="#baf0fd"/><path d="M6 25c7-1 11-2 15-2h14" fill="none" stroke="#e9faff" stroke-width="2"/><path d="M5 27h3" stroke="#fff4af" stroke-width="1.6"/>`,
    diesel: `<path d="M3 29h3V18h8v-6h10v5h12v12h2v3H3z" fill="${color}" stroke="#26351c" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 12l2-3h10l2 3zM31 17v-3h3v3" fill="#37452d" stroke="#26351c" stroke-width="1.2"/><path d="M16 14h6v6h-6z" fill="#bce6ed" stroke="#293d38" stroke-width="1"/><path d="M26 19v5m2-5v5m2-5v5m2-5v5" stroke="#2f4727"/><path d="M6 26h30" stroke="#f9cf5a" stroke-width="2.3"/><path d="M6 22h3m22 8h4" stroke="#fff3ba" stroke-width="1.5"/>`,
  };
  return icon(
    shells[type] +
      '<path d="M4 30h32" stroke="#352d25" stroke-width="1.7"/><g fill="#28241f" stroke="#bca683" stroke-width="1.2"><circle cx="11" cy="31" r="3"/><circle cx="29" cy="31" r="3"/></g>',
  );
}

export const VEHICLE_COLORS = COLORS;

/**
 * Camera modes in Jedź (TASK-050): a folded map with a route (Cała mapa), the steam locomotive
 * of the palette with half a coach behind it, as the close-up shows it (Śledzenie), and a
 * steering wheel (Z lokomotywy). `camera` is a cine camera, shown on the slot after Buduj until
 * the train first moves, so it is clear what the slot is for.
 */
const STEAM_WITH_COACH = `<g transform="translate(1 9) scale(.72)">${STEAM_SHELL}<path d="M4 30h32" stroke="#352d25" stroke-width="1.7"/><g fill="#28241f" stroke="#bca683" stroke-width="1.2"><circle cx="11" cy="31" r="3"/><circle cx="29" cy="31" r="3"/></g></g><path d="M26.5 27.3h3" stroke="#352d25" stroke-width="1.6"/><path d="M40 17.5h-7.5a3 3 0 0 0-3 3v10.3H40" fill="#2676c4" stroke="#512812" stroke-width="1.6"/><path d="M33.5 20.5h3.5v4.5h-3.5z" fill="#c6efff"/><path d="M27 30.6h13" stroke="#352d25" stroke-width="1.3"/><circle cx="35" cy="31.3" r="2.2" fill="#28241f" stroke="#bca683" stroke-width=".9"/>`;
export const CAMERA_ICONS = {
  overview: icon(
    `<path d="M5 10l9-3 12 3 9-3v23l-9 3-12-3-9 3z" fill="#efe2b4"/><path d="M14 7l12 3v23l-12-3z" fill="#c4d98f"/><path d="M8 27c4-1 5-8 10-9s7 4 12-2" fill="none" stroke="#2676c4" stroke-width="1.8" stroke-dasharray="2.6 2" stroke-linecap="round"/><path d="M5 10l9-3 12 3 9-3v23l-9 3-12-3-9 3zM14 7v23m12-20v23" fill="none" stroke="#5b381d" stroke-width="1.7" stroke-linejoin="round"/><path d="M29 5.5c-3 0-4.6 2.2-4.6 4.4 0 3.1 4.6 7.4 4.6 7.4s4.6-4.3 4.6-7.4c0-2.2-1.6-4.4-4.6-4.4z" fill="#d93623" stroke="#512812" stroke-width="1.3"/><circle cx="29" cy="10" r="1.6" fill="#fff"/>`,
  ),
  follow: icon(STEAM_WITH_COACH),
  cab: icon(
    `<circle cx="20" cy="20" r="14" fill="none" stroke="#2c2d33" stroke-width="5"/><circle cx="20" cy="20" r="14" fill="none" stroke="#6b6f7c" stroke-width="1.4"/><path d="M6.5 20H16m8 0h9.5M20 24v9.5" stroke="#2c2d33" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="20" r="5" fill="#3d3f48" stroke="#2c2d33" stroke-width="1.5"/><circle cx="20" cy="20" r="1.9" fill="#d93623"/>`,
  ),
  camera: icon(
    `<circle cx="12" cy="10" r="5" fill="#8a8e97" stroke="#2c2d33" stroke-width="1.6"/><circle cx="23" cy="10" r="5" fill="#8a8e97" stroke="#2c2d33" stroke-width="1.6"/><circle cx="12" cy="10" r="1.6" fill="#2c2d33"/><circle cx="23" cy="10" r="1.6" fill="#2c2d33"/><rect x="4" y="15" width="25" height="16" rx="3" fill="#d93623" stroke="#512812" stroke-width="1.8"/><path d="M7 18.5h9" stroke="#ff8a6e" stroke-width="1.6" stroke-linecap="round"/><path d="M29 20.5l7-4v13l-7-4z" fill="#3d3f48" stroke="#2c2d33" stroke-width="1.6" stroke-linejoin="round"/><circle cx="17" cy="24" r="4.2" fill="#2676c4" stroke="#163349" stroke-width="1.6"/><circle cx="15.8" cy="22.8" r="1.3" fill="#c6efff"/>`,
  ),
} as const;

/** Sound on (a speaker with waves) and off (the speaker crossed out), in the vehicle icons' style. */
const SPEAKER = `<path d="M6.5 15h6.5l9-7v24l-9-7H6.5z" fill="#eba62c" stroke="#69431c" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.5 15h6.5v10H6.5z" fill="#c98320" stroke="#69431c" stroke-width="1.8" stroke-linejoin="round"/><path d="M15 15.5l5-4" stroke="#ffe0a2" stroke-width="1.6" stroke-linecap="round"/>`;
const layered = (d: string, outline: string, color: string) =>
  `<path d="${d}" fill="none" stroke="${outline}" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`;
export const SOUND_ICONS = {
  on: icon(
    `${SPEAKER}${layered("M27 14.5c2 3 2 8 0 11M31.5 10.5c3.6 5 3.6 14 0 19", "#163349", "#8bd6fa")}`,
  ),
  off: icon(`${SPEAKER}${layered("M26.5 15.5l8 9M34.5 15.5l-8 9", "#512812", "#d93623")}`),
} as const;

/** Seasons in Buduj: a sun (Lato) and a snowflake (Zima). */
export const SEASON_ICONS = {
  summer: icon(
    `<g stroke="#e58a12" stroke-width="2.6" stroke-linecap="round"><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5 32 32M8 32l3.5-3.5M28.5 11.5 32 8"/></g><circle cx="20" cy="20" r="8.5" fill="#ffd23f" stroke="#e58a12" stroke-width="2"/><path d="M16 18.5c1-2 3-3 5-3" fill="none" stroke="#fff4b8" stroke-width="1.6" stroke-linecap="round"/>`,
  ),
  winter: icon(
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4v32M6.1 12l27.8 16M6.1 28l27.8-16M15.5 6.5 20 10l4.5-3.5M15.5 33.5 20 30l4.5 3.5M6.5 18l4.2-2.2-.6-5M33.5 18l-4.2-2.2.6-5M6.5 22l4.2 2.2-.6 5M33.5 22l-4.2 2.2.6 5" stroke="#163349" stroke-width="5"/><path d="M20 4v32M6.1 12l27.8 16M6.1 28l27.8-16M15.5 6.5 20 10l4.5-3.5M15.5 33.5 20 30l4.5 3.5M6.5 18l4.2-2.2-.6-5M33.5 18l-4.2-2.2.6-5M6.5 22l4.2 2.2-.6 5M33.5 22l-4.2 2.2.6 5" stroke="#6fc0ef" stroke-width="2.4"/></g><circle cx="20" cy="20" r="3" fill="#c6efff" stroke="#163349" stroke-width="1.6"/>`,
  ),
} as const;
