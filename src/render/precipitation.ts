import type { Precipitation } from "../game/weather";

/**
 * Snow and rain drawn on a 2D canvas laid over the 3D view (TASK-054). The canvas sits under the
 * controls in the page, ignores the pointer and is cleared whenever nothing falls. The particles
 * live in screen space, so the effect looks the same with every camera.
 */

interface Particle {
  x: number;
  y: number;
  /** Depth 0 (far: small, slow, faint) to 1 (near). */
  depth: number;
  phase: number;
}

/** Particles on a 1000 px wide screen at full intensity (scaled with the area). */
const COUNT = { snow: 160, rain: 220 } as const;

/** Most canvas pixels per CSS pixel: the flakes and streaks are soft, 1.5× is plenty. */
const MAX_RATIO = 1.5;

export class PrecipitationLayer {
  private readonly context: CanvasRenderingContext2D | null;
  private particles: Particle[] = [];
  private kind: Precipitation | null = null;
  private width = 0;
  private height = 0;
  private time = 0;
  private drawn = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly random: () => number = Math.random,
  ) {
    this.context = canvas.getContext("2d");
  }

  /** Advance by `seconds` and draw `kind` at `intensity` (0 clears the layer). */
  update(seconds: number, kind: Precipitation | null, intensity: number): void {
    const context = this.context;
    if (!context) return;
    if (!kind || intensity <= 0) {
      this.clear();
      return;
    }
    this.fit();
    if (kind !== this.kind) this.reset(kind);
    this.time += seconds;
    const { width } = this;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const ratio = this.canvas.width / Math.max(1, width);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const shown = Math.round(this.particles.length * intensity);
    const scale = Math.max(0.6, Math.min(1.6, width / 1000));
    if (kind === "snow") {
      context.fillStyle = "#ffffff";
      // Three depth bands, one path each (one fill a band, not one a flake).
      for (let band = 0; band < 3; band++) {
        context.globalAlpha = 0.55 + 0.4 * ((band + 0.5) / 3);
        context.beginPath();
        for (let i = 0; i < shown; i++) {
          const p = this.particles[i];
          if (!p || Math.min(2, Math.floor(p.depth * 3)) !== band) continue;
          const fall = (28 + 46 * p.depth) * scale;
          p.y += fall * seconds;
          p.x += Math.sin(this.time * 0.9 + p.phase) * 14 * scale * seconds + 6 * scale * seconds;
          this.wrap(p);
          const radius = (1.3 + 2.6 * p.depth) * scale;
          context.moveTo(p.x + radius, p.y);
          context.arc(p.x, p.y, radius, 0, Math.PI * 2);
        }
        context.fill();
      }
    } else {
      context.strokeStyle = "#dceaf7";
      context.lineCap = "round";
      // Three depth bands, one path each: a few strokes a frame instead of one per drop.
      for (let band = 0; band < 3; band++) {
        const depth = (band + 0.5) / 3;
        const length = (12 + 16 * depth) * scale;
        context.globalAlpha = 0.3 + 0.35 * depth;
        context.lineWidth = (0.8 + 1.1 * depth) * scale;
        context.beginPath();
        for (let i = 0; i < shown; i++) {
          const p = this.particles[i];
          if (!p || Math.min(2, Math.floor(p.depth * 3)) !== band) continue;
          const speed = (520 + 420 * p.depth) * scale;
          p.y += speed * seconds;
          p.x += speed * 0.18 * seconds;
          this.wrap(p);
          context.moveTo(p.x, p.y);
          context.lineTo(p.x - length * 0.18, p.y - length);
        }
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    context.setTransform(1, 0, 0, 1, 0, 0);
    this.drawn = true;
  }

  /** Remove anything drawn. */
  clear(): void {
    if (!this.drawn || !this.context) return;
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawn = false;
  }

  /** Size the canvas to its box. */
  private fit(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      if (this.kind) this.reset(this.kind);
    }
  }

  /** Scatter a fresh set of particles over the screen. */
  private reset(kind: Precipitation): void {
    this.kind = kind;
    const area = (this.width * this.height) / (1000 * 562);
    const count = Math.round(COUNT[kind] * Math.max(0.5, Math.min(2, area)));
    this.particles = Array.from({ length: count }, () => ({
      x: this.random() * this.width,
      y: this.random() * this.height,
      depth: this.random(),
      phase: this.random() * Math.PI * 2,
    }));
  }

  /** Bring a particle that left the screen back in at the top. */
  private wrap(p: Particle): void {
    const margin = 30;
    if (p.y > this.height + margin) {
      p.y -= this.height + margin * 2;
      p.x = this.random() * this.width;
    }
    if (p.x > this.width + margin) p.x -= this.width + margin * 2;
    if (p.x < -margin) p.x += this.width + margin * 2;
  }

  /** The kind drawn last and whether anything shows (for tests). */
  get showing(): Precipitation | null {
    return this.drawn ? this.kind : null;
  }
}
