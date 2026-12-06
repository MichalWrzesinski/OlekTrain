import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  EMPTY_LAYOUT,
  clearLayout,
  editAt,
  footprint,
  placementFor,
  occupantAt,
  type Layout,
} from "../game/board";
import {
  CURVES,
  DEFAULT_CONSIST,
  LOCOMOTIVES,
  SCENERY,
  STRAIGHTS,
  TURNOUTS,
  WAGONS,
  definition,
  type Consist,
  type ItemDefinition,
  type WagonId,
} from "../game/catalogue";
import {
  AmbientDirector,
  butterflyCell,
  hasAmbientSound,
  soundStart,
  type AmbientKind,
  type Season,
} from "../game/ambient";
import { chooseFigureCell, chooseSnowmanCell, type Cell } from "../game/figure";
import { WeatherClock } from "../game/weather";
import { PrecipitationLayer } from "../render/precipitation";
import { GreetingGate, SHEEP_DISTANCE } from "../game/greeting";
import { RANDOM_MAPS, chooseMap, readyMapIndex } from "../game/presets";
import { requestLandscape } from "../platform/orientation";
import { setupPwa } from "../platform/pwa";
import { DriveSession, type ScreenDirection, type UpcomingTurnout } from "../game/simulation";
import { FrameGovernor } from "../render/resolution";
import { Stage, webglAvailable, type CameraMode, type ViewMode } from "../render/stage";
import {
  CAMERA_ICONS,
  SEASON_ICONS,
  SOUND_ICONS,
  sceneryIcon,
  trackIcon,
  vehicleIcon,
} from "./icons";
import { loadLayout, saveLayout } from "../platform/saved-layout";
import { SoundBoard } from "../platform/sound";
import { closeSlots, createSlot, type Slot } from "./slots";

interface AppState {
  layout: Layout;
  consist: Consist;
  mode: ViewMode;
  lastMap: number | null;
  cameraMode: CameraMode;
  /** Sound effects on (for the app run). */
  sound: boolean;
  /** Chosen in Buduj and shown in both modes; not stored between runs. */
  season: Season;
  /** Where the girl stands in the current Jedź session. */
  figure: Cell | null;
  /** Ambient events in Jedź; null in Buduj or with reduced motion. */
  ambient: AmbientDirector | null;
  /** Snow or rain of the Jedź session (TASK-054); null in Buduj and with reduced motion. */
  weather: WeatherClock | null;
  selected: string | null;
  cursor: { x: number; y: number };
  choice: ScreenDirection;
  drive: DriveSession | null;
}

function element<T extends HTMLElement>(root: Document, selector: string, type: new () => T): T {
  const found = root.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`Missing element ${selector}`);
  return found;
}

const sizeLabel = (def: ItemDefinition) => `${def.label} · ${def.w} × ${def.h}`;

export function createApp(root: Document, random: () => number = Math.random): void {
  const home = element(root, "#home", HTMLElement);
  const about = element(root, "#about", HTMLElement);
  const showAbout = element(root, "#show-about", HTMLButtonElement);
  const hideAbout = element(root, "#hide-about", HTMLButtonElement);
  const game = element(root, "#game", HTMLElement);
  const noWebgl = element(root, "#no-webgl", HTMLElement);
  const status = element(root, "#status", HTMLElement);
  const canvas = element(root, "#stage", HTMLCanvasElement);
  const precipitation = new PrecipitationLayer(element(root, "#weather", HTMLCanvasElement));
  const startButton = element(root, "#start-game", HTMLButtonElement);
  const clearButton = element(root, "#clear-layout", HTMLButtonElement);
  const randomButton = element(root, "#random-layout", HTMLButtonElement);
  const boardActions = element(root, "#board-actions", HTMLElement);
  const cameraBar = element(root, "#camera", HTMLElement);
  const cursorButton = element(root, "#board-cursor", HTMLButtonElement);
  const paletteBar = element(root, "#palette", HTMLElement);
  const consistBar = element(root, "#consist", HTMLElement);
  const drivingBar = element(root, "#driving", HTMLElement);
  const hornButton = element(root, "#horn", HTMLButtonElement);
  const toggle = element(root, "#toggle", HTMLButtonElement);
  const modeButtons = [...root.querySelectorAll<HTMLButtonElement>("[data-mode]")];
  const arrows = [...root.querySelectorAll<HTMLButtonElement>("[data-direction]")];
  const portrait = window.matchMedia("(orientation: portrait)");
  // With reduced motion the Jedź camera keeps the whole board instead of following the train.
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const state: AppState = {
    layout: EMPTY_LAYOUT,
    consist: DEFAULT_CONSIST,
    mode: "build",
    lastMap: null,
    cameraMode: "follow",
    sound: true,
    season: "summer",
    figure: null,
    ambient: null,
    weather: null,
    selected: null,
    cursor: { x: 0, y: 0 },
    choice: 1,
    drive: null,
  };
  let stage: Stage | null = null;
  // Sound effects (TASK-040): browsers allow audio only after a gesture, so every press or key
  // unlocks it (cheap once done).
  const sounds = new SoundBoard();
  const greeting = new GreetingGate();
  // The sheep bleat as the train passes a pen, at most once every 4 s for all pens (TASK-054).
  const bleat = new GreetingGate(SHEEP_DISTANCE);
  const unlockSound = () => {
    sounds.unlock();
  };
  // Touch counts as a gesture only on release in some browsers (iOS), so listen to both ends.
  for (const type of ["pointerdown", "pointerup", "click", "keydown"]) {
    root.addEventListener(type, unlockSound, { capture: true });
  }
  let frame = 0;
  let lastTime = 0;
  // Lowers the canvas resolution when the Jedź loop runs slow (TASK-047).
  const governor = new FrameGovernor();
  // The lamp state last written to the DOM, so frames that change nothing write nothing.
  let lampsKey = "";
  let ambientTimer = 0;
  /** A fly-by has started whose sound has not played yet. */
  let flybySoundDue = false;
  /** Seconds of ambient wait that passed while the loop was stopped. */
  let ambientCredit = 0;

  const announce = (message: string) => {
    status.textContent = message;
  };

  // ---- Season selector (lower left in Buduj, before the locomotive) ----
  const seasonChoices = [
    { season: "summer", label: "Lato" },
    { season: "winter", label: "Zima" },
  ] as const satisfies readonly { season: Season; label: string }[];
  const seasonSlot = createSlot(
    consistBar,
    "seasons",
    "Pora roku",
    "",
    seasonChoices.map(({ season, label }) => ({ label, picture: SEASON_ICONS[season] })),
    (choice) => {
      const picked = seasonChoices[choice];
      if (!picked) return;
      state.season = picked.season;
      stage?.setSeason(picked.season);
      updateSeasonSlot();
      announce(`Pora roku · ${picked.label}`);
    },
  );
  function updateSeasonSlot() {
    const current = seasonChoices.findIndex(({ season }) => season === state.season);
    const name = seasonChoices[current]?.label ?? "";
    seasonSlot.opener.innerHTML = SEASON_ICONS[state.season];
    seasonSlot.opener.setAttribute("aria-label", `Pora roku · ${name}`);
    seasonSlot.opener.title = `Pora roku · ${name}`;
    seasonSlot.buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === current));
    });
  }
  updateSeasonSlot();

  // ---- Consist selectors (lower left) ----
  const consistSlots: Slot[] = [];
  const consistChoices = [LOCOMOTIVES, WAGONS, WAGONS, WAGONS] as const;
  consistChoices.forEach((choices, index) => {
    const label = index === 0 ? "Lokomotywa" : `Wagon ${index}`;
    consistSlots.push(
      createSlot(
        consistBar,
        `train-${index}`,
        label,
        "",
        choices.map(({ id, label: name }) => ({ label: name, picture: vehicleIcon(id) })),
        (choice) => {
          if (index === 0) {
            const locomotive = LOCOMOTIVES[choice];
            if (locomotive) state.consist = { ...state.consist, locomotive: locomotive.id };
          } else {
            const wagon = WAGONS[choice];
            if (wagon) {
              const wagons = [...state.consist.wagons] as [WagonId, WagonId, WagonId];
              wagons[index - 1] = wagon.id;
              state.consist = { ...state.consist, wagons };
            }
          }
          updateConsistSlots();
          announce(`${label} · ${choices[choice]?.label ?? ""}`);
        },
      ),
    );
  });

  function updateConsistSlots() {
    const ids = [state.consist.locomotive, ...state.consist.wagons];
    consistSlots.forEach((slot, index) => {
      const choices = consistChoices[index] ?? WAGONS;
      const id = ids[index];
      const current = choices.findIndex((choice) => choice.id === id);
      const label = index === 0 ? "Lokomotywa" : `Wagon ${index}`;
      const name = choices[current]?.label ?? "";
      if (id) slot.opener.innerHTML = vehicleIcon(id);
      slot.opener.setAttribute("aria-label", `${label} · ${name}`);
      slot.opener.title = `${label} · ${name}`;
      slot.buttons.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === current));
      });
    });
  }

  // ---- Building palettes (lower right) ----
  const groups: [string, string, readonly ItemDefinition[]][] = [
    ["curves", "Łuki", CURVES],
    ["straights", "Tory proste", STRAIGHTS],
    ["turnouts", "Zwrotnice", TURNOUTS],
    ["scenery-options", "Drzewa i dworce", SCENERY],
  ];
  const picture = (def: ItemDefinition) =>
    def.category === "track" ? trackIcon(def) : sceneryIcon(def);
  const paletteSlots = groups.map(([id, label, items]) => {
    const first = items[0];
    // The item the palette button shows; a click on the button picks it at once (owner request
    // 2026-12-05) and opens the list for another choice.
    let shown = first;
    const slot = createSlot(
      paletteBar,
      id,
      label,
      first ? picture(first) : "",
      items.map((def) => ({ label: sizeLabel(def), picture: picture(def) })),
      (choice) => {
        const def = items[choice];
        if (!def) return;
        shown = def;
        state.selected = def.id;
        slot.opener.innerHTML = picture(def);
        updatePaletteState();
        announce(`${sizeLabel(def)}. Wybierz wolne pole.`);
      },
      () => {
        if (!shown || state.selected === shown.id) return;
        state.selected = shown.id;
        updatePaletteState();
        announce(`${sizeLabel(shown)}. Wybierz wolne pole albo inny element z listy.`);
      },
    );
    return { slot, items, label };
  });

  function updatePaletteState() {
    for (const { slot, items, label } of paletteSlots) {
      const active = items.find((def) => def.id === state.selected);
      slot.opener.setAttribute("aria-label", active ? `${label} · ${active.label}` : label);
      slot.opener.setAttribute("aria-pressed", String(Boolean(active)));
      slot.buttons.forEach((button, index) => {
        button.setAttribute("aria-pressed", String(items[index]?.id === state.selected));
      });
    }
  }

  // ---- Stage and board editing ----
  function ensureStage(): Stage | null {
    if (stage) return stage;
    if (!webglAvailable()) {
      home.hidden = true;
      game.hidden = true;
      noWebgl.hidden = false;
      return null;
    }
    stage = new Stage(canvas);
    stage.setSeason(state.season);
    // Moving the window to a screen with another pixel ratio changes no CSS size: watch it too.
    const watchRatio = () => {
      window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
        "change",
        () => {
          stage?.resize();
          watchRatio();
        },
        { once: true },
      );
    };
    watchRatio();
    new ResizeObserver(() => {
      stage?.resize();
      placeCursor();
    }).observe(canvas);
    return stage;
  }

  function refreshLayout() {
    clearButton.disabled = state.layout.items.length === 0;
    // Every change to the board (edit, Wyczyść, Losuj, Start) is remembered for the next run.
    saveLayout(state.layout);
    stage?.setLayout(state.layout);
  }

  /**
   * Hover or cursor feedback at board point (`px`, `py`): an item under it is marked for removal;
   * otherwise the selected item shows see-through where a click would put it (its footprint
   * centred on the point), over a red area if it does not fit.
   */
  function preview(px: number, py: number) {
    if (state.mode !== "build" || !stage) return;
    const x = Math.floor(px);
    const y = Math.floor(py);
    const occupant = occupantAt(state.layout, x, y);
    if (occupant) {
      stage.setGhost(null);
      stage.setHighlight({ ...footprint(occupant), valid: false });
      return;
    }
    if (!state.selected) {
      stage.setGhost(null);
      stage.setHighlight({ x, y, w: 1, h: 1, valid: true });
      return;
    }
    const def = definition(state.selected);
    const { x: ax, y: ay, fits } = placementFor(state.layout, def, px, py);
    stage.setGhost({ defId: def.id, x: ax, y: ay });
    if (fits) stage.setHighlight(null);
    else stage.setHighlight({ x: ax, y: ay, w: def.w, h: def.h, valid: false });
  }

  function clearPreview() {
    stage?.setGhost(null);
    stage?.setHighlight(null);
  }

  /** Board point under the pointer, or null off the board. */
  function pickPoint(clientX: number, clientY: number): { px: number; py: number } | null {
    const point = stage?.pickGround(clientX, clientY);
    if (!point || point.x < 0 || point.z < 0) return null;
    if (point.x >= BOARD_COLUMNS || point.z >= BOARD_ROWS) return null;
    return { px: point.x, py: point.z };
  }

  function cellLabel(x: number, y: number) {
    const occupant = occupantAt(state.layout, x, y);
    return `Pole ${x + 1}, ${y + 1}${occupant ? ` · ${definition(occupant.defId).label}` : " · wolne"}`;
  }

  /** One click at board point (`px`, `py`); the keyboard cursor uses its cell's centre. */
  function activateCell(px: number, py: number) {
    closeSlots();
    const x = Math.floor(px);
    const y = Math.floor(py);
    const { layout, outcome } = editAt(state.layout, px, py, state.selected);
    switch (outcome.kind) {
      case "placed":
        state.layout = layout;
        refreshLayout();
        stage?.setGhost(null);
        stage?.flash(footprint(outcome.item), "placed");
        announce(`Dodano element. ${definition(outcome.item.defId).label}.`);
        break;
      case "removed":
        state.layout = layout;
        refreshLayout();
        stage?.flash(footprint(outcome.item), "removed");
        announce(`Usunięto element. ${definition(outcome.item.defId).label}.`);
        break;
      case "rejected":
        announce("Element się tutaj nie mieści. Wybierz wolne pola.");
        preview(px, py);
        break;
      case "none":
        announce("Wybierz element z palety albo kliknij ułożony element, aby go usunąć.");
        break;
    }
    cursorButton.setAttribute("aria-label", cellLabel(x, y));
  }

  let pointerDown: { x: number; y: number; id: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    pointerDown = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (state.mode !== "build" || event.pointerType === "touch") return;
    const point = pickPoint(event.clientX, event.clientY);
    if (point) preview(point.px, point.py);
    else clearPreview();
  });
  canvas.addEventListener("pointerleave", (event) => {
    // Touch has no hover; its pointerleave right after pointerup would cancel the feedback flash.
    if (event.pointerType !== "touch") clearPreview();
  });
  canvas.addEventListener("pointerup", (event) => {
    const start = pointerDown;
    pointerDown = null;
    if (!start || start.id !== event.pointerId || state.mode !== "build") return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
    const point = pickPoint(event.clientX, event.clientY);
    if (!point) return;
    state.cursor = { x: Math.floor(point.px), y: Math.floor(point.py) };
    activateCell(point.px, point.py);
  });

  function placeCursor() {
    if (!stage || state.mode !== "build") return;
    const { x, y } = state.cursor;
    const centre = stage.toClient(x + 0.5, y + 0.5);
    const rect = game.getBoundingClientRect();
    cursorButton.style.left = `${centre.x - rect.left}px`;
    cursorButton.style.top = `${centre.y - rect.top}px`;
    cursorButton.setAttribute("aria-label", cellLabel(x, y));
  }

  cursorButton.addEventListener("focus", () => {
    placeCursor();
    preview(state.cursor.x + 0.5, state.cursor.y + 0.5);
  });
  cursorButton.addEventListener("blur", clearPreview);
  cursorButton.addEventListener("click", () => {
    activateCell(state.cursor.x + 0.5, state.cursor.y + 0.5);
  });
  cursorButton.addEventListener("keydown", (event) => {
    const shifts: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const shift = shifts[event.key];
    if (!shift) return;
    event.preventDefault();
    const x = Math.max(0, Math.min(BOARD_COLUMNS - 1, state.cursor.x + shift[0]));
    const y = Math.max(0, Math.min(BOARD_ROWS - 1, state.cursor.y + shift[1]));
    state.cursor = { x, y };
    placeCursor();
    preview(x + 0.5, y + 0.5);
  });

  // ---- Driving ----
  function vehicles() {
    return [state.consist.locomotive, ...state.consist.wagons] as const;
  }

  function updateLamps() {
    const lamps = state.drive?.lamps;
    const running = Boolean(lamps?.running);
    const locked = Boolean(lamps?.locked);
    // The lit lamp is the sense the train set off in (TASK-056); the next Jedź starts so.
    if (lamps) state.choice = lamps.selected;
    const key = `${Boolean(state.drive)}:${running}:${locked}:${state.choice}`;
    if (key === lampsKey) {
      updateSwitches();
      return;
    }
    lampsKey = key;
    toggle.disabled = !state.drive || locked;
    toggle.setAttribute("aria-pressed", String(running));
    toggle.classList.toggle("is-lit", running);
    toggle.setAttribute(
      "aria-label",
      locked
        ? "GO — koniec toru, wróć do trybu Buduj"
        : running
          ? "GO — zatrzymaj pociąg"
          : "GO — uruchom pociąg",
    );
    for (const arrow of arrows) {
      const selected = Number(arrow.dataset.direction) === state.choice;
      arrow.setAttribute("aria-pressed", String(selected));
      arrow.classList.toggle("is-lit", running && selected);
      arrow.disabled = !state.drive || locked;
    }
    updateSwitches();
  }

  function drawTrain() {
    if (!state.drive || !stage) return;
    const poses = state.drive.poses();
    stage.train.update(vehicles(), poses);
    // The girl always turns to face the locomotive.
    stage.faceFigureTowards(poses[0] ?? null);
  }

  function handleEvents() {
    for (const event of state.drive?.drainEvents() ?? []) {
      if (event.kind === "end-of-track") {
        announce("Koniec toru. Wróć do trybu Buduj, aby ponownie ruszyć.");
      } else {
        announce("Zwrotnica dopasowała się do kierunku jazdy.");
      }
    }
  }

  const paused = () => document.hidden || portrait.matches || game.hidden;

  function tick(now: number) {
    frame = 0;
    if (!state.drive || !stage || paused()) {
      lastTime = 0;
      sounds.setLoop(false);
      return;
    }
    // Long gaps (stalls, resume) are capped for both the simulation and the smoke.
    const interval = lastTime ? (now - lastTime) / 1000 : 0;
    if (governor.sample(interval)) stage.setResolutionScale(governor.scale);
    const seconds = Math.min(interval, 0.1);
    // Ambient events follow the clock more closely than the train (a looser cap), so they keep
    // their pace on slow devices; they never affect the simulation.
    const ambientSeconds = (lastTime ? Math.min((now - lastTime) / 1000, 0.5) : 0) + ambientCredit;
    ambientCredit = 0;
    lastTime = now;
    state.drive.advance(seconds);
    drawTrain();
    stage.train.animateSmoke(seconds, state.drive.lamps.running);
    stage.animateFigure(seconds);
    stage.animateSheep(seconds);
    animateAmbient(ambientSeconds);
    handleEvents();
    updateLamps();
    const running = state.drive.lamps.running;
    playSounds(seconds, running);
    const wasEngaged = stage.cameraEngaged;
    // Reduced motion keeps the overview in Śledzenie; Z lokomotywy is the player's explicit choice.
    if (wasEngaged && reducedMotion.matches && state.cameraMode === "follow") {
      stage.resetDriveCamera();
    }
    const poses = state.drive.poses();
    const zooming = stage.updateDriveCamera(
      seconds,
      poses[0] ?? null,
      running && !reducedMotion.matches,
    );
    stage.renderNow();
    // Keep animating while moving, while the camera zooms, or at rest while the locomotive smokes.
    // Ambient events keep the scene alive in Jedź (they never start with reduced motion).
    if (running || zooming || stage.train.smokes || stage.ambientActive) {
      frame = requestAnimationFrame(tick);
    } else {
      lastTime = 0;
      // The loop stops: the girl holds her greeting pose instead of freezing mid-wave.
      stage.restFigure();
      stage.requestRender();
      // A still scene costs no frames between events: wake up when the next one is due.
      window.clearTimeout(ambientTimer);
      if (state.ambient) {
        const due = state.ambient.remaining;
        ambientTimer = window.setTimeout(() => {
          ambientTimer = 0;
          // The first frame after a restart has no elapsed time: credit the wait that passed.
          ambientCredit = due;
          startLoop();
        }, due * 1000);
      }
    }
  }

  /** The running loop follows the train; the girl calls out once as it comes near her. */
  function playSounds(seconds: number, running: boolean) {
    sounds.setLoop(running);
    const locomotive = state.drive?.poses()[0];
    const girl = stage?.figureVisible ? state.figure : null;
    const distance =
      locomotive && girl
        ? Math.hypot(locomotive.x - girl.x - 0.5, locomotive.y - girl.y - 0.5)
        : null;
    if (greeting.update(seconds, distance, running)) sounds.play("greeting");
    const pens = state.layout.items.filter((item) => item.defId === "pen");
    const toPen =
      locomotive && pens.length
        ? Math.min(
            ...pens.map((pen) => Math.hypot(locomotive.x - pen.x - 1, locomotive.y - pen.y - 1)),
          )
        : null;
    if (bleat.update(seconds, toPen, running)) sounds.play("sheep");
  }

  /** Start the next random event when due and advance the one showing. */
  function animateAmbient(seconds: number) {
    if (!stage || !state.drive) return;
    // Reduced motion switched on mid-session: events stop at once.
    if (state.ambient && reducedMotion.matches) {
      state.ambient = null;
      stage.clearAmbient();
    }
    const kind = state.ambient?.update(seconds, stage.ambientActive !== null) ?? null;
    if (kind) {
      const cell =
        kind === "butterflies" ? butterflyCell(state.layout, random, state.figure) : null;
      stage.startAmbient({ kind, cell });
      flybySoundDue = hasAmbientSound(kind);
    }
    stage.animateAmbient(seconds);
    // A fly-by sounds once, centred on its pass over the middle of the board (TASK-044).
    const timing = stage.ambientTiming;
    if (!timing) {
      flybySoundDue = false;
    } else if (flybySoundDue && timing.crossing !== null && hasAmbientSound(timing.kind)) {
      if (timing.elapsed >= soundStart(timing.crossing, sounds.length(timing.kind))) {
        flybySoundDue = false;
        sounds.play(timing.kind);
      }
    }
  }

  /**
   * Snow and rain run on their own frames (TASK-054): only the 2D layer is redrawn while a fall is
   * under way, not the 3D scene, and between falls a timer wakes them for the next one.
   */
  let weatherFrame = 0;
  let weatherTimer = 0;
  let weatherTime = 0;

  function weatherTick(now: number) {
    weatherFrame = 0;
    const weather = state.weather;
    if (weather && reducedMotion.matches) state.weather = null;
    if (!state.weather || paused()) {
      precipitation.clear();
      weatherTime = 0;
      return;
    }
    const seconds = weatherTime ? Math.min((now - weatherTime) / 1000, 0.5) : 0;
    weatherTime = now;
    state.weather.update(seconds);
    precipitation.update(seconds, state.weather.kind, state.weather.intensity);
    if (state.weather.active) {
      weatherFrame = requestAnimationFrame(weatherTick);
      return;
    }
    // Dry: nothing to draw until the next fall.
    weatherTime = 0;
    const due = state.weather.remaining;
    weatherTimer = window.setTimeout(() => {
      weatherTimer = 0;
      state.weather?.update(due);
      startWeather();
    }, due * 1000);
  }

  function startWeather() {
    if (weatherFrame || weatherTimer || !state.weather || paused()) return;
    weatherTime = 0;
    weatherFrame = requestAnimationFrame(weatherTick);
  }

  function stopWeather() {
    cancelAnimationFrame(weatherFrame);
    window.clearTimeout(weatherTimer);
    weatherFrame = 0;
    weatherTimer = 0;
    weatherTime = 0;
  }

  function startLoop() {
    startWeather();
    if (frame || paused()) return;
    lastTime = 0;
    frame = requestAnimationFrame(tick);
  }

  function stopLoop() {
    stopWeather();
    window.clearTimeout(ambientTimer);
    ambientTimer = 0;
    ambientCredit = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    sounds.setLoop(false);
    sounds.stopShots();
  }

  // ---- Horn (top right in Jedź): sounds and lights up briefly ----
  let hornTimer = 0;
  hornButton.addEventListener("click", () => {
    sounds.play("horn");
    window.clearTimeout(hornTimer);
    hornButton.classList.add("is-lit");
    hornTimer = window.setTimeout(() => {
      hornButton.classList.remove("is-lit");
    }, 450);
  });

  // ---- Turnout buttons (above the driving lamps) ----
  // They light up while a facing turnout is ahead; each sends the train the way its symbol shows.
  const switches = [...root.querySelectorAll<HTMLButtonElement>("#driving [data-side]")];
  let upcoming: UpcomingTurnout | null = null;
  let switchesKey = "";

  function updateSwitches() {
    upcoming = state.mode === "drive" ? (state.drive?.upcomingTurnout() ?? null) : null;
    const key = upcoming ? `${upcoming.uid}:${upcoming.setting}` : "";
    if (key === switchesKey) return;
    switchesKey = key;
    for (const button of switches) {
      const side = button.dataset.side === "left" ? "left" : "right";
      const way = upcoming?.[side];
      const chosen = Boolean(upcoming && way === upcoming.setting);
      button.disabled = !upcoming;
      // Like the direction lamps: the way that is set glows orange, the other stays dark.
      button.classList.toggle("is-lit", chosen);
      button.setAttribute("aria-pressed", String(chosen));
      const name = side === "left" ? "w lewo" : "w prawo";
      button.setAttribute(
        "aria-label",
        upcoming ? `Zwrotnica ${name}${chosen ? " · ustawiona" : ""}` : `Zwrotnica ${name}`,
      );
      button.title = `Zwrotnica ${name}`;
    }
  }

  for (const button of switches) {
    button.addEventListener("click", () => {
      closeSlots();
      const drive = state.drive;
      if (!drive || !upcoming) return;
      const side = button.dataset.side === "left" ? "left" : "right";
      drive.setTurnout(upcoming.uid, upcoming[side]);
      updateSwitches();
      announce(`Zwrotnica ustawiona ${side === "left" ? "w lewo" : "w prawo"}.`);
    });
  }

  // ---- Modes ----
  function setMode(mode: ViewMode) {
    // Reselecting Jedź keeps the session: only Buduj → Jedź starts a new one (OT-09 lock).
    if (mode === "drive" && state.mode === "drive" && !game.hidden) return;
    closeSlots();
    stopLoop();
    state.mode = mode;
    state.drive = null;
    state.ambient = null;
    state.weather = null;
    precipitation.clear();
    greeting.reset();
    bleat.reset();
    game.dataset.view = mode;
    // Only the button for the other mode is shown.
    for (const button of modeButtons) button.hidden = button.dataset.mode === mode;
    const building = mode === "build";
    boardActions.hidden = !building;
    cameraBar.hidden = building;
    if (!building) {
      cameraHint = true;
      updateCameraSlot();
    }
    paletteBar.hidden = !building;
    consistBar.hidden = !building;
    drivingBar.hidden = building;
    hornButton.hidden = building;
    window.clearTimeout(hornTimer);
    hornButton.classList.remove("is-lit");
    stage?.setMode(mode);
    if (building) {
      updateSwitches();
      announce("Tryb Buduj. Wybierz element z palety.");
      return;
    }
    state.selected = null;
    updatePaletteState();
    if (stage) {
      const view = stage;
      state.drive = DriveSession.create(state.layout, {
        cars: 4,
        project: (x, y) => {
          const point = view.toReferenceClient(x, y);
          return [point.x, point.y];
        },
        choice: state.choice,
      });
      // A new spot for the girl on every entry into Jedź.
      state.figure = chooseFigureCell(state.layout, random, state.figure);
      // The season chosen in Buduj decides the random events of the day; in winter a snowman
      // also stands on another free cell.
      stage.setFigure(state.figure);
      stage.setSnowman(
        state.season === "winter" ? chooseSnowmanCell(state.layout, random, state.figure) : null,
      );
      state.ambient = reducedMotion.matches ? null : new AmbientDirector(random, state.season);
      state.weather = reducedMotion.matches ? null : new WeatherClock(random, state.season);
    }
    updateSwitches();
    drawTrain();
    startLoop();
    updateLamps();
    stage?.requestRender();
    announce(
      state.drive
        ? "Tryb Jedź. Wybierz kierunek."
        : "Ułóż co najmniej jeden odcinek toru, aby ruszyć.",
    );
  }

  function start() {
    void requestLandscape();
    // The last board the player used or built; without one, a ready map from Losuj.
    const saved = loadLayout();
    let message = "Twoja ostatnia trasa. Zmień ją albo wybierz Jedź.";
    if (saved) {
      state.layout = saved;
      // A restored ready map counts as the last one drawn, so Losuj offers a different one.
      state.lastMap = readyMapIndex(saved);
    } else {
      const index = chooseMap(state.lastMap, random);
      const map = RANDOM_MAPS[index];
      if (!map) return;
      state.lastMap = index;
      state.layout = map.make();
      message = "Gotowa trasa. Zmień ją albo wybierz Jedź.";
    }
    state.consist = DEFAULT_CONSIST;
    // A new game starts in summer, like the consist starts at its default.
    state.season = "summer";
    state.choice = 1;
    state.selected = null;
    state.cursor = { x: 0, y: 0 };
    updateSeasonSlot();
    updateConsistSlots();
    updatePaletteState();
    home.hidden = true;
    game.hidden = false;
    if (!ensureStage()) return;
    stage?.setSeason(state.season);
    stage?.resize();
    refreshLayout();
    setMode("build");
    announce(message);
    focusModeButton();
  }

  /** The visible mode button (the mode to switch to); keeps focus when the other one hides. */
  function focusModeButton() {
    modeButtons.find((button) => !button.hidden)?.focus();
  }

  startButton.addEventListener("click", start);
  element(root, "#back", HTMLElement).addEventListener("click", () => {
    stopLoop();
    closeSlots();
    state.drive = null;
    state.ambient = null;
    state.weather = null;
    precipitation.clear();
    stage?.clearAmbient();
    game.hidden = true;
    home.hidden = false;
    startButton.focus();
  });
  // The dedication page, opened from the title screen's corner button.
  showAbout.addEventListener("click", () => {
    home.hidden = true;
    about.hidden = false;
    hideAbout.focus();
  });
  const closeAbout = () => {
    about.hidden = true;
    home.hidden = false;
    showAbout.focus();
  };
  hideAbout.addEventListener("click", closeAbout);
  element(root, "#retry-webgl", HTMLElement).addEventListener("click", () => {
    noWebgl.hidden = true;
    home.hidden = false;
  });
  for (const button of modeButtons) {
    button.addEventListener("click", () => {
      setMode(button.dataset.mode === "drive" ? "drive" : "build");
      focusModeButton();
    });
  }
  clearButton.addEventListener("click", () => {
    closeSlots();
    state.selected = null;
    updatePaletteState();
    state.layout = clearLayout(state.layout);
    clearPreview();
    refreshLayout();
    announce("Wyczyszczono planszę.");
    paletteSlots[0]?.slot.opener.focus();
  });
  // ---- Camera mode selector (lower left in Jedź), chosen like a locomotive ----
  const cameraChoices = [
    { mode: "overview", label: "Cała mapa", spoken: "Widok całej mapy." },
    { mode: "follow", label: "Śledzenie", spoken: "Kamera śledzi pociąg." },
    { mode: "cab", label: "Z lokomotywy", spoken: "Widok z lokomotywy." },
  ] as const satisfies readonly { mode: CameraMode; label: string; spoken: string }[];
  // True from entering Jedź until the train is first started with GO or a direction lamp.
  let cameraHint = false;
  const cameraSlot = createSlot(
    cameraBar,
    "camera-modes",
    "Kamera",
    "",
    cameraChoices.map(({ mode, label }) => ({ label, picture: CAMERA_ICONS[mode] })),
    (choice) => {
      const picked = cameraChoices[choice];
      if (!picked) return;
      cameraHint = false;
      setCameraMode(picked.mode);
      updateCameraSlot();
      announce(picked.spoken);
    },
  );
  function updateCameraSlot() {
    const current = cameraChoices.findIndex(({ mode }) => mode === state.cameraMode);
    const name = cameraChoices[current]?.label ?? "";
    // After Buduj the slot shows a camera until the train first moves, so its purpose is clear;
    // then it shows the chosen mode (owner request 2026-12-06, TASK-050).
    const picture = cameraHint ? "camera" : state.cameraMode;
    cameraSlot.opener.innerHTML = CAMERA_ICONS[picture];
    cameraSlot.opener.dataset.icon = picture;
    cameraSlot.opener.setAttribute("aria-label", `Kamera · ${name}`);
    cameraSlot.opener.title = `Kamera · ${name}`;
    cameraSlot.buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === current));
    });
  }
  updateCameraSlot();

  // ---- Sound on/off next to the camera slot (owner request 2026-12-05) ----
  // A plain toggle with no options; it turns every sound effect on or off.
  const soundButton = root.createElement("button");
  soundButton.type = "button";
  soundButton.id = "sound";
  soundButton.className = "wood square";
  cameraBar.append(soundButton);
  function updateSoundButton() {
    soundButton.innerHTML = state.sound ? SOUND_ICONS.on : SOUND_ICONS.off;
    soundButton.setAttribute("aria-pressed", String(state.sound));
    const name = state.sound ? "Dźwięk włączony" : "Dźwięk wyłączony";
    soundButton.setAttribute("aria-label", "Dźwięk");
    soundButton.title = name;
  }
  soundButton.addEventListener("click", () => {
    closeSlots();
    state.sound = !state.sound;
    sounds.on = state.sound;
    updateSoundButton();
    announce(state.sound ? "Dźwięk włączony." : "Dźwięk wyłączony.");
  });
  updateSoundButton();

  /** The train has been started: the camera slot now shows the chosen mode. */
  function showCameraMode() {
    if (!cameraHint) return;
    cameraHint = false;
    updateCameraSlot();
  }

  function setCameraMode(mode: CameraMode) {
    if (mode === state.cameraMode) return;
    state.cameraMode = mode;
    updateCameraSlot();
    if (!stage) return;
    stage.setCameraMode(mode);
    const poses = state.drive?.poses() ?? [];
    stage.updateDriveCamera(0, poses[0] ?? null, false);
    stage.requestRender();
    startLoop();
  }

  randomButton.addEventListener("click", () => {
    closeSlots();
    state.selected = null;
    updatePaletteState();
    const index = chooseMap(state.lastMap, random);
    const map = RANDOM_MAPS[index];
    if (!map) return;
    state.lastMap = index;
    state.layout = map.make();
    // The keyboard cursor may now sit on a piece of the new map; start again at the corner.
    state.cursor = { x: 0, y: 0 };
    clearPreview();
    refreshLayout();
    announce(`Wylosowana mapa: ${map.name}. Zmień ją albo wybierz Jedź.`);
  });

  for (const arrow of arrows) {
    arrow.addEventListener("click", () => {
      // Driving controls close an open camera slot, as board actions close palettes in Buduj.
      closeSlots();
      const drive = state.drive;
      if (!drive || drive.lamps.locked) return;
      drive.pressArrow(Number(arrow.dataset.direction) < 0 ? -1 : 1);
      showCameraMode();
      state.choice = drive.lamps.selected;
      drawTrain();
      updateLamps();
      stage?.requestRender();
      announce(state.choice < 0 ? "Jazda, lewa lampka." : "Jazda, prawa lampka.");
      startLoop();
    });
  }
  toggle.addEventListener("click", () => {
    closeSlots();
    const drive = state.drive;
    if (!drive || drive.lamps.locked) return;
    drive.pressGo();
    showCameraMode();
    updateLamps();
    announce(drive.lamps.running ? "Pociąg jedzie." : "Pociąg stoi.");
    if (drive.lamps.running) startLoop();
  });

  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !about.hidden) {
      closeAbout();
      return;
    }
    if (event.key !== "Escape" || game.hidden) return;
    if (closeSlots(true)) return;
    if (state.mode === "build" && state.selected) {
      state.selected = null;
      updatePaletteState();
      clearPreview();
      announce("Anulowano wybór. Kliknij ułożony element, aby go usunąć.");
    } else if (state.drive?.lamps.running) {
      state.drive.stop();
      updateLamps();
      announce("Pociąg stoi.");
    }
  });

  const resume = () => {
    if (paused()) {
      stopLoop();
      return;
    }
    stage?.resize();
    if (state.drive) startLoop();
  };
  document.addEventListener("visibilitychange", resume);
  portrait.addEventListener("change", resume);
  // Reduced motion turned on while a held Śledzenie close-up shows: one frame brings back the
  // whole board (the loop may be idle at rest).
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches && state.mode === "drive") startLoop();
  });

  updateConsistSlots();
  updatePaletteState();

  const updateButton = element(root, "#update-app", HTMLButtonElement);
  setupPwa({
    onUpdateReady(apply) {
      updateButton.hidden = false;
      updateButton.onclick = apply;
      // PWA notices belong to the title screen; during play they would replace the game's own
      // screen-reader status.
      if (!home.hidden) announce("Dostępna jest nowa wersja gry.");
    },
    onOfflineReady() {
      if (!home.hidden) announce("Gra jest gotowa do pracy bez internetu.");
    },
  });

  // Read-only probe for browser tests, enabled only with ?e2e in the URL.
  if (new URLSearchParams(window.location.search).has("e2e")) {
    Object.defineProperty(window, "__olektrain", {
      value: Object.freeze({
        poses: () => state.drive?.poses() ?? [],
        items: () => state.layout.items.map((item) => ({ ...item })),
        cellCenter: (x: number, y: number) => stage?.toClient(x + 0.5, y + 0.5) ?? null,
        figure: () => (stage?.figureVisible ? state.figure : null),
        figureYaw: () => stage?.figureYaw ?? 0,
        season: () => stage?.season ?? "summer",
        snowman: () => stage?.snowmanCell ?? null,
        ghost: () => stage?.ghostItem ?? null,
        ambient: () => stage?.ambientActive ?? null,
        ambientClient: () => stage?.ambientClient ?? null,
        sheep: () => stage?.sheepPositions ?? [],
        weather: () => ({
          kind: state.weather?.kind ?? null,
          intensity: state.weather?.intensity ?? 0,
          showing: precipitation.showing,
        }),
        showAmbient: (kind: AmbientKind) => {
          stage?.startAmbient({ kind, cell: null });
          startLoop();
        },
        free: (x: number, y: number) => !occupantAt(state.layout, x, y),
        toClient: (x: number, y: number) => stage?.toClient(x, y) ?? null,
        drawCalls: () => stage?.renderer.info.render.calls ?? 0,
        pixelRatio: () => stage?.pixelRatio ?? 0,
        sound: () => ({
          on: sounds.on,
          looping: sounds.looping,
          played: [...sounds.played],
          ...sounds.audible,
        }),
        suspendSound: () => sounds.suspend(),
      }),
    });
  }
}
