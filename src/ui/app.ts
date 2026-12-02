import { EMPTY_LAYOUT, clearLayout, type Layout } from "../game/board";
import { DEFAULT_CONSIST, type Consist } from "../game/catalogue";
import { PRESETS, choosePreset } from "../game/presets";
import { Stage, webglAvailable, type ViewMode } from "../render/stage";
import { switchArt } from "./switch-art";

interface AppState {
  layout: Layout;
  consist: Consist;
  mode: ViewMode;
  lastPreset: number | null;
}

function element<T extends HTMLElement>(root: Document, selector: string, type: new () => T): T {
  const found = root.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`Missing element ${selector}`);
  return found;
}

export function createApp(root: Document, random: () => number = Math.random): void {
  const home = element(root, "#home", HTMLElement);
  const game = element(root, "#game", HTMLElement);
  const noWebgl = element(root, "#no-webgl", HTMLElement);
  const status = element(root, "#status", HTMLElement);
  const canvas = element(root, "#stage", HTMLCanvasElement);
  const startButton = element(root, "#start-game", HTMLButtonElement);
  const clearButton = element(root, "#clear-layout", HTMLButtonElement);
  const switchSvg = root.querySelector<SVGSVGElement>("#switch-art");
  const modeButtons = [...root.querySelectorAll<HTMLButtonElement>("[data-mode]")];

  const state: AppState = {
    layout: EMPTY_LAYOUT,
    consist: DEFAULT_CONSIST,
    mode: "build",
    lastPreset: null,
  };
  let stage: Stage | null = null;

  const announce = (message: string) => {
    status.textContent = message;
  };

  function ensureStage(): Stage | null {
    if (stage) return stage;
    if (!webglAvailable()) {
      home.hidden = true;
      game.hidden = true;
      noWebgl.hidden = false;
      return null;
    }
    stage = new Stage(canvas);
    new ResizeObserver(() => stage?.resize()).observe(canvas);
    return stage;
  }

  function refreshLayout() {
    clearButton.disabled = state.layout.items.length === 0;
    stage?.setLayout(state.layout);
  }

  function setMode(mode: ViewMode) {
    state.mode = mode;
    game.dataset.view = mode;
    for (const button of modeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    }
    if (switchSvg) switchSvg.innerHTML = switchArt(mode);
    clearButton.hidden = mode !== "build";
    stage?.setMode(mode);
    announce(mode === "build" ? "Tryb Buduj." : "Tryb Jedź.");
  }

  function start() {
    const index = choosePreset(state.lastPreset, random);
    const preset = PRESETS[index];
    if (!preset) return;
    state.lastPreset = index;
    state.layout = preset();
    state.consist = DEFAULT_CONSIST;
    home.hidden = true;
    game.hidden = false;
    if (!ensureStage()) return;
    stage?.resize();
    refreshLayout();
    setMode("build");
    announce("Gotowa trasa. Zmień ją albo wybierz Jedź.");
    modeButtons[0]?.focus();
  }

  startButton.addEventListener("click", start);
  element(root, "#back", HTMLElement).addEventListener("click", () => {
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
    });
  }
  clearButton.addEventListener("click", () => {
    state.layout = clearLayout(state.layout);
    refreshLayout();
    announce("Wyczyszczono planszę.");
  });

  if (switchSvg) switchSvg.innerHTML = switchArt("build");
}
