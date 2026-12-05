import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  EMPTY_LAYOUT,
  canPlace,
  clearLayout,
  clickCell,
  footprint,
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
import { AmbientDirector, butterflyCell, hareCell, type Season } from "../game/ambient";
import { chooseFigureCell, type Cell } from "../game/figure";
import { RANDOM_MAPS, chooseMap, readyMapIndex } from "../game/presets";
import { requestLandscape } from "../platform/orientation";
import { setupPwa } from "../platform/pwa";
import { DriveSession, type ScreenDirection, type TurnoutSetting } from "../game/simulation";
import { consistCentre } from "../render/follow-camera";
import { Stage, webglAvailable, type CameraMode, type ViewMode } from "../render/stage";
import { CAMERA_ICONS, SEASON_ICONS, sceneryIcon, trackIcon, vehicleIcon } from "./icons";
import { loadLayout, saveLayout } from "../platform/saved-layout";
import { closeSlots, createSlot, type Slot } from "./slots";

interface AppState {
  layout: Layout;
  consist: Consist;
  mode: ViewMode;
  lastMap: number | null;
  cameraMode: CameraMode;
  /** Chosen in Buduj and shown in both modes; not stored between runs. */
  season: Season;
  /** Where the girl stands in the current Jedź session. */
  figure: Cell | null;
  /** Ambient events in Jedź; null in Buduj or with reduced motion. */
  ambient: AmbientDirector | null;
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
  const game = element(root, "#game", HTMLElement);
  const noWebgl = element(root, "#no-webgl", HTMLElement);
  const status = element(root, "#status", HTMLElement);
  const canvas = element(root, "#stage", HTMLCanvasElement);
  const startButton = element(root, "#start-game", HTMLButtonElement);
  const clearButton = element(root, "#clear-layout", HTMLButtonElement);
  const randomButton = element(root, "#random-layout", HTMLButtonElement);
  const boardActions = element(root, "#board-actions", HTMLElement);
  const cameraBar = element(root, "#camera", HTMLElement);
  const cursorButton = element(root, "#board-cursor", HTMLButtonElement);
  const paletteBar = element(root, "#palette", HTMLElement);
  const consistBar = element(root, "#consist", HTMLElement);
  const drivingBar = element(root, "#driving", HTMLElement);
  const toggle = element(root, "#toggle", HTMLButtonElement);
  const turnoutLayer = element(root, "#turnout-controls", HTMLElement);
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
    season: "summer",
    figure: null,
    ambient: null,
    selected: null,
    cursor: { x: 0, y: 0 },
    choice: 1,
    drive: null,
  };
  let stage: Stage | null = null;
  let frame = 0;
  let lastTime = 0;
  let ambientTimer = 0;
  /** Seconds of ambient wait that passed while the loop was stopped. */
  let ambientCredit = 0;
  const turnoutButtons = new Map<number, HTMLButtonElement>();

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
    const slot = createSlot(
      paletteBar,
      id,
      label,
      first ? picture(first) : "",
      items.map((def) => ({ label: sizeLabel(def), picture: picture(def) })),
      (choice) => {
        const def = items[choice];
        if (!def) return;
        state.selected = def.id;
        slot.opener.innerHTML = picture(def);
        updatePaletteState();
        announce(`${sizeLabel(def)}. Wybierz wolne pole.`);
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
    new ResizeObserver(() => {
      stage?.resize();
      positionTurnoutControls();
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

  function preview(x: number, y: number) {
    if (state.mode !== "build" || !stage) return;
    const occupant = occupantAt(state.layout, x, y);
    if (occupant) {
      stage.setHighlight({ ...footprint(occupant), valid: false });
      return;
    }
    if (!state.selected) {
      stage.setHighlight({ x, y, w: 1, h: 1, valid: true });
      return;
    }
    const def = definition(state.selected);
    stage.setHighlight({
      x,
      y,
      w: Math.min(def.w, BOARD_COLUMNS - x),
      h: Math.min(def.h, BOARD_ROWS - y),
      valid: canPlace(state.layout, def, x, y),
    });
  }

  function cellLabel(x: number, y: number) {
    const occupant = occupantAt(state.layout, x, y);
    return `Pole ${x + 1}, ${y + 1}${occupant ? ` · ${definition(occupant.defId).label}` : " · wolne"}`;
  }

  function activateCell(x: number, y: number) {
    closeSlots();
    const { layout, outcome } = clickCell(state.layout, x, y, state.selected);
    switch (outcome.kind) {
      case "placed":
        state.layout = layout;
        refreshLayout();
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
        preview(x, y);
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
    const cell = stage?.pickCell(event.clientX, event.clientY);
    if (cell) preview(cell.x, cell.y);
    else stage?.setHighlight(null);
  });
  canvas.addEventListener("pointerleave", (event) => {
    // Touch has no hover; its pointerleave right after pointerup would cancel the feedback flash.
    if (event.pointerType !== "touch") stage?.setHighlight(null);
  });
  canvas.addEventListener("pointerup", (event) => {
    const start = pointerDown;
    pointerDown = null;
    if (!start || start.id !== event.pointerId || state.mode !== "build") return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
    const cell = stage?.pickCell(event.clientX, event.clientY);
    if (!cell) return;
    state.cursor = cell;
    activateCell(cell.x, cell.y);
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
    preview(state.cursor.x, state.cursor.y);
  });
  cursorButton.addEventListener("blur", () => stage?.setHighlight(null));
  cursorButton.addEventListener("click", () => {
    activateCell(state.cursor.x, state.cursor.y);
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
    preview(x, y);
  });

  // ---- Driving ----
  function vehicles() {
    return [state.consist.locomotive, ...state.consist.wagons] as const;
  }

  function updateLamps() {
    const lamps = state.drive?.lamps;
    const running = Boolean(lamps?.running);
    const locked = Boolean(lamps?.locked);
    toggle.disabled = !state.drive || locked;
    toggle.setAttribute("aria-pressed", String(running));
    toggle.classList.toggle("is-lit", running);
    toggle.setAttribute(
      "aria-label",
      locked
        ? "Jedź — koniec toru, wróć do trybu Buduj"
        : running
          ? "Jedź — zatrzymaj pociąg"
          : "Jedź — uruchom pociąg",
    );
    for (const arrow of arrows) {
      const selected = Number(arrow.dataset.direction) === state.choice;
      arrow.setAttribute("aria-pressed", String(selected));
      arrow.classList.toggle("is-lit", running && selected);
      arrow.disabled = !state.drive || locked;
    }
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
        setTurnoutButton(event.uid, event.setting);
        announce("Zwrotnica dopasowała się do kierunku jazdy.");
      }
    }
  }

  const paused = () => document.hidden || portrait.matches || game.hidden;

  function tick(now: number) {
    frame = 0;
    if (!state.drive || !stage || paused()) {
      lastTime = 0;
      return;
    }
    // Long gaps (stalls, resume) are capped for both the simulation and the smoke.
    const seconds = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 0;
    // Ambient events follow the clock more closely than the train (a looser cap), so they keep
    // their pace on slow devices; they never affect the simulation.
    const ambientSeconds = (lastTime ? Math.min((now - lastTime) / 1000, 0.5) : 0) + ambientCredit;
    ambientCredit = 0;
    lastTime = now;
    state.drive.advance(seconds);
    drawTrain();
    stage.train.animateSmoke(seconds, state.drive.lamps.running);
    stage.animateFigure(seconds);
    animateAmbient(ambientSeconds);
    handleEvents();
    updateLamps();
    const running = state.drive.lamps.running;
    const wasEngaged = stage.cameraEngaged;
    // Reduced motion keeps the overview in Śledzenie; Z lokomotywy is the player's explicit choice.
    if (wasEngaged && reducedMotion.matches && state.cameraMode === "follow") {
      stage.resetDriveCamera();
    }
    const poses = state.drive.poses();
    const zooming = stage.updateDriveCamera(
      seconds,
      consistCentre(poses),
      poses[0] ?? null,
      running && !reducedMotion.matches,
    );
    if (wasEngaged || stage.cameraEngaged) positionTurnoutControls();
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

  /** Start the next random event when due and advance the one showing. */
  function animateAmbient(seconds: number) {
    if (!stage || !state.drive) return;
    // Reduced motion switched on mid-session: events stop at once.
    if (state.ambient && reducedMotion.matches) {
      state.ambient = null;
      stage.clearAmbient();
    }
    const locomotive = state.drive.poses()[0] ?? null;
    const kind = state.ambient?.update(seconds, stage.ambientActive !== null) ?? null;
    if (kind) {
      const cell =
        kind === "hare"
          ? hareCell(state.layout, random, state.figure, locomotive)
          : kind === "butterflies"
            ? butterflyCell(state.layout, random, state.figure)
            : null;
      // No room for the hare (dense board or train nearby): another event comes instead.
      if (kind === "hare" && !cell) state.ambient?.skip();
      else stage.startAmbient({ kind, cell, season: stage.season });
    }
    stage.animateAmbient(seconds, locomotive);
  }

  function startLoop() {
    if (frame || paused()) return;
    lastTime = 0;
    frame = requestAnimationFrame(tick);
  }

  function stopLoop() {
    window.clearTimeout(ambientTimer);
    ambientTimer = 0;
    ambientCredit = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  }

  function setTurnoutButton(uid: number, setting: TurnoutSetting) {
    const button = turnoutButtons.get(uid);
    if (!button) return;
    const branch = setting === "branch";
    const item = state.layout.items.find((candidate) => candidate.uid === uid);
    const where = item ? `pole ${item.x + 1}, ${item.y + 1}` : "";
    const name = branch ? "odnoga" : "na wprost";
    button.setAttribute("aria-pressed", String(branch));
    button.setAttribute("aria-label", `Zwrotnica, ${where} · ${name}`);
    button.title = `Zwrotnica · ${name}`;
    const path = branch ? "M4 13h4c3 0 3-8 8-8" : "M4 13h12";
    button.innerHTML = `<span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></span>`;
  }

  function showTurnoutControls() {
    turnoutLayer.replaceChildren();
    turnoutButtons.clear();
    const drive = state.drive;
    turnoutLayer.hidden = state.mode !== "drive" || !drive;
    if (!drive) return;
    for (const item of state.layout.items) {
      if (!item.defId.startsWith("turnout-")) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "turnout-control";
      button.addEventListener("click", () => {
        closeSlots();
        const next = drive.turnoutSetting(item.uid) === "branch" ? "straight" : "branch";
        drive.setTurnout(item.uid, next);
        setTurnoutButton(item.uid, next);
        announce(`Zwrotnica ustawiona: ${next === "branch" ? "odnoga" : "na wprost"}.`);
      });
      turnoutLayer.append(button);
      turnoutButtons.set(item.uid, button);
      setTurnoutButton(item.uid, drive.turnoutSetting(item.uid));
    }
    positionTurnoutControls();
  }

  function positionTurnoutControls() {
    if (turnoutLayer.hidden || !stage) return;
    // Read layout once: style writes below would otherwise force a layout per turnout per frame.
    const rect = game.getBoundingClientRect();
    const canvasRect = stage.canvas.getBoundingClientRect();
    // Keep turnout controls off the game's own buttons (mode, board actions, home, driving lamps),
    // so a tap near them never toggles a turnout by mistake.
    const keepOut = [...game.querySelectorAll<HTMLElement>(".top button, #driving, #camera button")]
      .filter((control) => !control.hidden && !control.closest("[hidden]"))
      .map((control) => control.getBoundingClientRect())
      .map((box) => ({
        left: box.left - rect.left - 24,
        right: box.right - rect.left + 24,
        top: box.top - rect.top - 24,
        bottom: box.bottom - rect.top + 24,
      }));
    const free = ([px, py]: [number, number]) =>
      !keepOut.some((box) => px > box.left && px < box.right && py > box.top && py < box.bottom);
    const taken: [number, number][] = [];
    const offsets = [
      [0, -26],
      [0, 26],
      [-28, -20],
      [28, -20],
      [-28, 20],
      [28, 20],
      [0, -58],
      [0, 58],
    ] as const;
    for (const [uid, button] of turnoutButtons) {
      const item = state.layout.items.find((candidate) => candidate.uid === uid);
      if (!item) continue;
      const projected = stage.toClient(item.x + 1, item.y + 1, 0, canvasRect);
      // Behind the camera the projection is mirrored: a focused control waits at the bottom edge.
      const anchor = projected.visible
        ? projected
        : { ...projected, x: rect.left + rect.width / 2, y: rect.bottom };
      // A turnout outside the close-up has no control until the camera brings it into view; a
      // focused control stays (clamped to the edge) so keyboard focus is never lost.
      const outside =
        !projected.visible ||
        anchor.x < rect.left ||
        anchor.x > rect.right ||
        anchor.y < rect.top ||
        anchor.y > rect.bottom;
      button.hidden = outside && document.activeElement !== button;
      if (button.hidden) continue;
      const placed = offsets.map(([dx, dy]): [number, number] => [
        Math.max(22, Math.min(rect.width - 22, anchor.x - rect.left + dx)),
        Math.max(22, Math.min(rect.height - 22, anchor.y - rect.top + dy)),
      ]);
      const open = placed.filter(free);
      // With no free spot the control waits until the camera moves the turnout clear. In the
      // still overview nothing would move it, so there it shows anyway (as does a focused one).
      if (open.length === 0 && stage.cameraEngaged && document.activeElement !== button) {
        button.hidden = true;
        continue;
      }
      const candidates = open.length > 0 ? open : placed;
      const clearance = ([px, py]: [number, number]) =>
        taken.reduce(
          (nearest, [ox, oy]) => Math.min(nearest, Math.hypot(ox - px, oy - py)),
          Infinity,
        );
      const point =
        candidates.find((candidate) => clearance(candidate) >= 46) ??
        candidates.reduce((best, candidate) =>
          clearance(candidate) > clearance(best) ? candidate : best,
        );
      taken.push(point);
      button.style.left = `${point[0]}px`;
      button.style.top = `${point[1]}px`;
    }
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
    game.dataset.view = mode;
    // Only the button for the other mode is shown.
    for (const button of modeButtons) button.hidden = button.dataset.mode === mode;
    const building = mode === "build";
    boardActions.hidden = !building;
    cameraBar.hidden = building;
    paletteBar.hidden = !building;
    consistBar.hidden = !building;
    drivingBar.hidden = building;
    stage?.setMode(mode);
    if (building) {
      showTurnoutControls();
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
      // The season chosen in Buduj decides the random events of the day.
      stage.setFigure(state.figure);
      state.ambient = reducedMotion.matches ? null : new AmbientDirector(random, state.season);
    }
    showTurnoutControls();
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
    stage?.clearAmbient();
    game.hidden = true;
    home.hidden = false;
    startButton.focus();
  });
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
    refreshLayout();
    announce("Wyczyszczono planszę.");
    paletteSlots[0]?.slot.opener.focus();
  });
  // ---- Camera mode selector (lower left in Jedź), chosen like a locomotive ----
  const cameraChoices = [
    { mode: "follow", label: "Śledzenie", spoken: "Kamera śledzi pociąg." },
    { mode: "cab", label: "Z lokomotywy", spoken: "Widok z lokomotywy." },
  ] as const satisfies readonly { mode: CameraMode; label: string; spoken: string }[];
  const cameraSlot = createSlot(
    cameraBar,
    "camera-modes",
    "Kamera",
    "",
    cameraChoices.map(({ mode, label }) => ({ label, picture: CAMERA_ICONS[mode] })),
    (choice) => {
      const picked = cameraChoices[choice];
      if (!picked) return;
      setCameraMode(picked.mode);
      announce(picked.spoken);
    },
  );
  function updateCameraSlot() {
    const current = cameraChoices.findIndex(({ mode }) => mode === state.cameraMode);
    const name = cameraChoices[current]?.label ?? "";
    cameraSlot.opener.innerHTML = CAMERA_ICONS[state.cameraMode];
    cameraSlot.opener.setAttribute("aria-label", `Kamera · ${name}`);
    cameraSlot.opener.title = `Kamera · ${name}`;
    cameraSlot.buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === current));
    });
  }
  updateCameraSlot();
  // The open options join the turnout keep-out, so controls move off them while it is open.
  cameraSlot.opener.addEventListener("click", () => {
    positionTurnoutControls();
  });

  function setCameraMode(mode: CameraMode) {
    if (mode === state.cameraMode) return;
    state.cameraMode = mode;
    updateCameraSlot();
    if (!stage) return;
    stage.setCameraMode(mode);
    const poses = state.drive?.poses() ?? [];
    stage.updateDriveCamera(0, consistCentre(poses), poses[0] ?? null, false);
    positionTurnoutControls();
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
    stage?.setHighlight(null);
    refreshLayout();
    announce(`Wylosowana mapa: ${map.name}. Zmień ją albo wybierz Jedź.`);
  });

  for (const arrow of arrows) {
    arrow.addEventListener("click", () => {
      // Driving controls close an open camera slot, as board actions close palettes in Buduj.
      closeSlots();
      const drive = state.drive;
      if (!drive || drive.lamps.locked) return;
      state.choice = Number(arrow.dataset.direction) < 0 ? -1 : 1;
      drive.pressArrow(state.choice);
      drawTrain();
      updateLamps();
      stage?.requestRender();
      announce(state.choice < 0 ? "Jazda w lewo." : "Jazda w prawo.");
      startLoop();
    });
  }
  toggle.addEventListener("click", () => {
    closeSlots();
    const drive = state.drive;
    if (!drive || drive.lamps.locked) return;
    drive.pressGo();
    updateLamps();
    announce(drive.lamps.running ? "Pociąg jedzie." : "Pociąg stoi.");
    if (drive.lamps.running) startLoop();
  });

  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || game.hidden) return;
    if (closeSlots(true)) return;
    if (state.mode === "build" && state.selected) {
      state.selected = null;
      updatePaletteState();
      stage?.setHighlight(null);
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
    positionTurnoutControls();
    if (state.drive) startLoop();
  };
  document.addEventListener("visibilitychange", resume);
  portrait.addEventListener("change", resume);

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
        ambient: () => stage?.ambientActive ?? null,
        free: (x: number, y: number) => !occupantAt(state.layout, x, y),
        toClient: (x: number, y: number) => stage?.toClient(x, y) ?? null,
      }),
    });
  }
}
