import type { ViewMode } from "../render/stage";

type Sample = (t: number) => readonly [x: number, y: number, nx: number, ny: number];

const RAIL_SEPARATION = 3.2;

/** SVG rails and sleepers along a sampled path (ported from the prototype `railGraphic`). */
function railGraphic(sample: Sample, steps: number, sleepers: number, accent: boolean) {
  const point = (t: number, offset: number) => {
    const [x, y, nx, ny] = sample(t);
    return `${(x + nx * offset).toFixed(2)} ${(y + ny * offset).toFixed(2)}`;
  };
  const ties = Array.from({ length: sleepers }, (_, index) => {
    const t = (index + 0.5) / sleepers;
    return `M${point(t, -6.5)}L${point(t, 6.5)}`;
  }).join("");
  const rails = [-RAIL_SEPARATION, RAIL_SEPARATION]
    .map((offset) => {
      const segments = Array.from({ length: steps + 1 }, (_, i) => point(i / steps, offset));
      return `M${segments.join("L")}`;
    })
    .join("");
  const layer = (stroke: string, width: number) =>
    `<path d="${rails}" stroke="${stroke}" stroke-width="${width}"/>`;
  return {
    ties: `<path d="${ties}" stroke="#593319" stroke-width="3.6"/><path d="${ties}" stroke="#a76432" stroke-width="2.3"/><path d="${ties}" stroke="#cf9250" stroke-width=".8"/>`,
    rails:
      layer("#353743", 3.1) +
      layer(accent ? "#ffd570" : "#b7c8d0", 1.8) +
      layer(accent ? "#fff2bc" : "#eef8f7", 0.55),
  };
}

function branch(sign: 1 | -1): Sample {
  return (t) => {
    const curve = Math.min(t / 0.72, 1);
    const rise = 1 - 3 * curve ** 2 + 2 * curve ** 3;
    const slope = (sign * 18 * (6 * curve ** 2 - 6 * curve)) / (94 * 0.72);
    const length = Math.hypot(slope, 1);
    return [7 + 94 * t, 31 + sign * 18 * rise, -slope / length, 1 / length];
  };
}

/** Turnout-shaped mode indicator: the upper branch lights in Build, the lower one in Drive. */
export function switchArt(mode: ViewMode): string {
  const upper = railGraphic(branch(-1), 32, 19, mode === "build");
  const lower = railGraphic(branch(1), 32, 19, mode === "drive");
  const [dormant, active] = mode === "build" ? [lower, upper] : [upper, lower];
  return `<g fill="none" stroke-linejoin="round">${upper.ties}${lower.ties}${dormant.rails}${active.rails}</g>`;
}
