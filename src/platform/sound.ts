/**
 * Sound effects (owner requests 2026-12-06): the running train in a seamless loop, the girl's
 * „Hej, Oli!”, the horn, and a whoosh for each fly-by: the plane, Santa's sleigh, the birds; and the sheep bleating as the train passes their pen. Web Audio plays them, so the loop has no gap at the seam and
 * one-shots start without delay. Browsers allow audio only after a user gesture, so nothing
 * loads or plays before `unlock()`; without Web Audio every call is a silent no-op.
 */

export type SoundName = "train" | "greeting" | "horn" | "plane" | "sleigh" | "birds" | "sheep";

const FILES: Record<SoundName, string> = {
  train: "assets/sounds/train.wav",
  greeting: "assets/sounds/hej-oli.wav",
  horn: "assets/sounds/klakson.wav",
  plane: "assets/sounds/plane.wav",
  sleigh: "assets/sounds/sleigh.wav",
  birds: "assets/sounds/birds.wav",
  sheep: "assets/sounds/sheep.wav",
};

/** The running loop sits under the one-shots so the greeting and the horn stay clear; the
 * fly-bys are background colour, a little under the horn. */
const VOLUME: Record<SoundName, number> = {
  train: 0.55,
  greeting: 1,
  horn: 0.9,
  plane: 0.8,
  sleigh: 0.8,
  birds: 0.8,
  sheep: 0.9,
};

/** Length of the fly-by recordings when a file has not loaded (all three are 5 s). */
const DEFAULT_LENGTH = 5;

/** One-shots remembered for browser tests. */
const HISTORY = 20;

export class SoundBoard {
  private context: AudioContext | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private loop: AudioBufferSourceNode | null = null;
  private readonly shots = new Map<SoundName, AudioBufferSourceNode>();
  private enabled = true;
  private wantLoop = false;
  private readonly history: SoundName[] = [];
  /** The context ran and then stopped (the browser suspended or interrupted it). */
  private dropped = false;
  /** Audio contexts made so far (browser tests check that a stopped one was replaced). */
  private made = 0;
  /** When the last gesture came (ms): one-shots may start on a context still waking up. */
  private gestureAt = -Infinity;

  /**
   * Create the audio context on a user gesture and start loading the sounds. A context that
   * ran and then stopped (Safari suspends it while the page is in the background, WebKit
   * interrupts it for a call or Siri) is replaced by a fresh one, which a gesture always starts:
   * resuming the old one could leave the game silent (owner report 2026-12-06, TASK-051). The
   * decoded recordings are kept; they do not belong to a context.
   */
  unlock(): void {
    const Context = window.AudioContext as typeof AudioContext | undefined;
    if (!Context) return;
    if (this.context && (this.dropped || this.context.state === "closed")) this.replace();
    if (!this.context) {
      const context = new Context();
      this.context = context;
      this.made++;
      let ran = context.state === "running";
      context.addEventListener("statechange", () => {
        if (this.context !== context) return;
        if (context.state === "running") ran = true;
        // Follows the current state: a context the browser brings back by itself is kept.
        this.dropped = ran && context.state !== "running";
      });
    }
    this.gestureAt = performance.now();
    if (this.context.state !== "running") void this.context.resume().catch(() => undefined);
    this.loading ??= this.load(this.context);
    this.syncLoop();
  }

  /** For browser tests: what Safari does to the sound of a page left in the background. */
  async suspend(): Promise<void> {
    await this.context?.suspend();
  }

  /** Drop the stopped context and anything playing on it; `unlock` makes the new one. */
  private replace(): void {
    const old = this.context;
    this.context = null;
    this.dropped = false;
    this.loop?.stop();
    this.loop = null;
    this.stopShots();
    void old?.close().catch(() => undefined);
  }

  /** All sounds on or off (the sound button). Off stops whatever is playing at once. */
  get on(): boolean {
    return this.enabled;
  }

  set on(value: boolean) {
    this.enabled = value;
    if (!value) this.stopShots();
    this.syncLoop();
  }

  /** Cut any horn or greeting still playing (leaving Jedź). */
  stopShots(): void {
    for (const shot of this.shots.values()) shot.stop();
    this.shots.clear();
  }

  /** The running-train loop: plays while `active` and sounds are on. */
  setLoop(active: boolean): void {
    if (active === this.wantLoop) return;
    this.wantLoop = active;
    this.syncLoop();
  }

  /** Whether the loop should be heard now (whether or not its file has finished loading). */
  get looping(): boolean {
    return this.wantLoop && this.enabled;
  }

  /**
   * Play a one-shot. The horn restarts when pressed again; any other never overlaps itself.
   * Nothing plays (or is recorded) with sounds off.
   */
  play(name: Exclude<SoundName, "train">): void {
    if (!this.enabled) return;
    this.history.push(name);
    if (this.history.length > HISTORY) this.history.shift();
    const playing = this.shots.get(name);
    if (playing && name !== "horn") return;
    playing?.stop();
    const source = this.start(name, false);
    if (!source) return;
    this.shots.set(name, source);
    source.addEventListener("ended", () => {
      if (this.shots.get(name) === source) this.shots.delete(name);
    });
  }

  /** Seconds a recording lasts (its decoded length, or the usual length before it loads). */
  length(name: SoundName): number {
    return this.buffers.get(name)?.duration ?? DEFAULT_LENGTH;
  }

  /** One-shots asked for with sounds on, oldest first; for browser tests. */
  get played(): readonly SoundName[] {
    return [...this.history];
  }

  /** What is actually audible, for browser tests: the context runs and the loop node plays. */
  get audible(): { context: string; loop: boolean; contexts: number } {
    return {
      context: this.context?.state ?? "none",
      loop: this.loop !== null,
      contexts: this.made,
    };
  }

  private async load(context: AudioContext): Promise<void> {
    await Promise.all(
      (Object.keys(FILES) as SoundName[])
        .filter((name) => !this.buffers.has(name))
        .map(async (name) => {
          try {
            const response = await fetch(new URL(FILES[name], document.baseURI));
            const data = await response.arrayBuffer();
            this.buffers.set(name, await context.decodeAudioData(data));
          } catch {
            // A sound that fails to load stays silent; the game plays on.
          }
        }),
    );
    // A file that failed (say, a first offline run before precaching) is retried on the next
    // gesture.
    if (this.buffers.size < Object.keys(FILES).length) this.loading = null;
    this.syncLoop();
  }

  private syncLoop(): void {
    if (this.looping && !this.loop) {
      this.loop = this.start("train", true);
    } else if (!this.looping && this.loop) {
      this.loop.stop();
      this.loop = null;
    }
  }

  private start(name: SoundName, loop: boolean): AudioBufferSourceNode | null {
    const context = this.context;
    const buffer = this.buffers.get(name);
    // A one-shot asked for before audio is allowed would otherwise play late, all at once; just
    // after a gesture the context is only waking up (a new one reports "suspended" briefly).
    const waking = performance.now() - this.gestureAt < 500;
    if (!context || !buffer || (!loop && context.state !== "running" && !waking)) return null;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    const gain = context.createGain();
    gain.gain.value = VOLUME[name];
    source.connect(gain).connect(context.destination);
    source.start();
    return source;
  }
}
