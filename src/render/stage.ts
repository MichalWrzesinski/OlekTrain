import * as THREE from "three";
import { BOARD_COLUMNS, BOARD_ROWS, type Layout } from "../game/board";
import { definition } from "../game/catalogue";
import { CabCamera, type LocomotivePose } from "./cab-camera";
import { FOLLOW, FollowCamera } from "./follow-camera";
import { createGirl } from "./girl";
import { createSnowman } from "./snowman";
import type { AmbientKind, Season } from "../game/ambient";
import { AmbientView, type AmbientStart } from "./ambient";
import { createIsland, setIslandWinter } from "./island";
import { createSceneryMeshes, disposeScenery, flockOf, setSceneryWinter } from "./scenery";
import type { SheepFlock } from "./sheep";
import { createTrackMeshes } from "./tracks";
import { TrainView } from "./train";
import { basePixelRatio, drawnPixelRatio } from "./resolution";
import { fitOverview, overviewFov, type BoardBounds } from "./overview-fit";

export type ViewMode = "build" | "drive";

/** Opacity of the placement preview. */
const GHOST_OPACITY = 0.55;

/** Frees a placement preview: its own geometry buffers and its material copies. */
function disposeGhost(group: THREE.Object3D): void {
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    // Scenery instancing keeps shared template geometry; tracks build their own.
    if (object instanceof THREE.InstancedMesh) object.dispose();
    else (object.geometry as THREE.BufferGeometry).dispose();
    const material = object.material as THREE.Material | THREE.Material[];
    const materials = Array.isArray(material) ? material : [material];
    for (const material of materials) material.dispose();
  });
}

/** Jedź camera: following the train from above, or first person from the locomotive. */
export type CameraMode = "overview" | "follow" | "cab";

/**
 * The Cała mapa camera (TASK-050, TASK-052): the overview angle, placed so that all the tracks
 * fill the screen (`fitOverview`). Tracks smaller than `OVERVIEW_SMALLEST` (board units) are
 * framed as if they were that big, so a short line does not fill the screen.
 */
export const OVERVIEW_SMALLEST = { w: 8, h: 4 };

/**
 * Cała mapa looks a little steeper and through a longer lens than the overview: at the
 * overview's wide angle the near edge of the board spans the screen long before the tracks
 * fill it, so only a narrower field of view lets them come closer (TASK-052). Vertical field of
 * view at the reference aspect, widened like the overview's on narrower screens.
 */
export const OVERVIEW_PITCH_DEG = 45;
export const OVERVIEW_FOV = 30;

/**
 * Reference composition from the prototype: a 1000 × 562.8 frame. Build shows the board at
 * 35.5 px per cell centred on (10, 5); Drive is a pinhole camera fitted to the prototype's
 * trapezoid (far edge 510 px wide at y 130, near edge 876 px at y 282).
 */
export const COMPOSITION = {
  aspect: 1000 / 562.8,
  build: { width: 1000 / 35.5, centre: new THREE.Vector3(10, 0, 5) },
  drive: {
    fov: 59.7,
    position: new THREE.Vector3(10, 6.673, 10 + 8.989),
    pitchDeg: 36.54,
  },
} as const;

/** Returns true when WebGL 2 is available. */
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly buildCamera = new THREE.OrthographicCamera();
  readonly driveCamera = new THREE.PerspectiveCamera();
  private mode: ViewMode = "build";
  private readonly grid: THREE.Group;
  private tracks: THREE.Group | null = null;
  private scenery: THREE.Group | null = null;
  readonly train = new TrainView();
  private readonly girl = createGirl();
  private readonly snowman = createSnowman();
  private readonly island = createIsland();
  private readonly ambient = new AmbientView();
  private seasonNow: Season = "summer";
  private ghost: THREE.Group | null = null;
  /** The locomotive's board position on the last camera update (the low sky route, TASK-054). */
  private locomotive: { x: number; y: number } | null = null;
  /** The sheep of the board's pens, animated in Jedź (TASK-054). */
  private flock: SheepFlock | null = null;
  private ghostKey = "";
  private readonly highlight = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }),
  );
  private flashTimer = 0;
  private frameRequested = false;
  /** The frame governor's share of the base pixel ratio (TASK-047). */
  private resolutionScale = 1;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** Unit vector from the Jedź aim point back to the camera, and the overview distance. */
  private readonly driveBack: THREE.Vector3;
  private readonly driveDistance: number;
  private readonly follow: FollowCamera;
  private readonly overviewAim: { x: number; y: number };
  /** Where the tracks lie, for the Cała mapa camera; the whole board without track. */
  private trackBounds: BoardBounds = { minX: 0, maxX: BOARD_COLUMNS, minY: 0, maxY: BOARD_ROWS };
  /** Cała mapa: aim, distance (board units), pitch (radians) and field of view (degrees). */
  private overviewView: {
    target: { x: number; y: number };
    distance: number;
    pitch: number;
    fov: number;
  } = {
    target: { x: 0, y: 0 },
    distance: 1,
    pitch: THREE.MathUtils.degToRad(OVERVIEW_PITCH_DEG),
    fov: OVERVIEW_FOV,
  };
  /** True when the tracks or the screen changed since `overviewView` was fitted. */
  private overviewStale = true;
  /** The Jedź field of view for the screen shape, for Śledzenie and Z lokomotywy. */
  private driveFov: number = COMPOSITION.drive.fov;
  private readonly cab = new CabCamera();
  private cameraMode: CameraMode = "follow";
  /**
   * The Jedź overview camera, never moved. Arrows are resolved against it, so the same arrow
   * keeps the same meaning whichever camera mode is on screen (OT-08).
   */
  private readonly referenceCamera = new THREE.PerspectiveCamera();
  private readonly drivePitch: number;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene.add(new THREE.HemisphereLight(0xf4fbff, 0x6b8a3a, 1.6));
    const sun = new THREE.DirectionalLight(0xfff2d6, 1.9);
    sun.position.set(-6, 14, 10);
    this.scene.add(sun);
    this.scene.add(this.island);
    this.grid = createGrid();
    this.scene.add(this.grid);
    this.highlight.visible = false;
    this.highlight.renderOrder = 2;
    this.scene.add(this.highlight);
    this.train.hide();
    this.scene.add(this.train.group);
    this.girl.group.visible = false;
    this.scene.add(this.girl.group);
    this.snowman.visible = false;
    this.scene.add(this.snowman);
    this.scene.add(this.ambient.group);

    const { position, pitchDeg, fov } = COMPOSITION.drive;
    this.driveCamera.fov = fov;
    this.driveCamera.position.copy(position);
    this.driveCamera.rotation.set(-THREE.MathUtils.degToRad(pitchDeg), 0, 0);
    const pitch = THREE.MathUtils.degToRad(pitchDeg);
    this.drivePitch = pitch;
    this.driveBack = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    this.driveDistance = position.y / Math.sin(pitch);
    const aim = position.clone().addScaledVector(this.driveBack, -this.driveDistance);
    this.overviewAim = { x: aim.x, y: aim.z };
    this.follow = new FollowCamera(this.overviewAim);
    this.driveCamera.near = 0.2;
    this.driveCamera.far = 100;
    this.referenceCamera.copy(this.driveCamera);
    // The sky carrier (TASK-054) reads its view matrix: set it now, not on a first projection.
    this.referenceCamera.updateMatrixWorld();

    this.buildCamera.position.set(COMPOSITION.build.centre.x, 30, COMPOSITION.build.centre.z);
    this.buildCamera.up.set(0, 0, -1);
    this.buildCamera.lookAt(COMPOSITION.build.centre);
    this.buildCamera.near = 1;
    this.buildCamera.far = 60;
  }

  get camera(): THREE.Camera {
    return this.mode === "build" ? this.buildCamera : this.driveCamera;
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    this.grid.visible = mode === "build";
    this.highlight.visible = false;
    this.setGhost(null);
    if (mode === "build") {
      this.train.hide();
      this.girl.group.visible = false;
      this.snowman.visible = false;
      // Buduj is calm: no random events.
      this.ambient.clear();
    }
    this.follow.reset();
    this.cab.reset();
    // A new session: the last locomotive position belongs to the old one.
    this.locomotive = null;
    this.placeDriveCamera();
    this.requestRender();
  }

  /** Summer (green) or winter (snowy meadow and trees, the girl in a coat and hat). */
  setSeason(season: Season): void {
    if (season === this.seasonNow) return;
    this.seasonNow = season;
    const winter = season === "winter";
    setIslandWinter(this.island, winter);
    setSceneryWinter(winter);
    tintGrid(season);
    this.girl.setWinter(winter);
    this.requestRender();
  }

  get season(): Season {
    return this.seasonNow;
  }

  /** Advance the sheep's gentle motion by `seconds`. */
  animateSheep(seconds: number): void {
    this.flock?.update(seconds);
  }

  /** Board positions of the sheep (for tests). */
  get sheepPositions(): { x: number; y: number; heading: number }[] {
    return this.flock?.positions ?? [];
  }

  /** Start an ambient event in Jedź (replaces any event still showing). */
  startAmbient(event: AmbientStart): void {
    if (this.mode !== "drive") return;
    this.ambient.start(event);
  }

  /** Advance the ambient event by `seconds`. */
  animateAmbient(seconds: number): void {
    this.ambient.update(seconds);
  }

  clearAmbient(): void {
    this.ambient.clear();
  }

  /** The ambient event showing with its age and fly-by crossing time, or null. */
  get ambientTiming(): AmbientView["timing"] {
    return this.ambient.timing;
  }

  /** Where the ambient event now showing is on the page (for tests), or null. */
  get ambientClient(): { x: number; y: number; visible: boolean } | null {
    const at = this.ambient.position(new THREE.Vector3());
    if (!at) return null;
    return project(this.camera, at.x, at.z, at.y, this.canvas.getBoundingClientRect());
  }

  /** The ambient event now showing, or null. */
  get ambientActive(): AmbientKind | null {
    return this.ambient.active;
  }

  /** The girl stands on `cell` in Jedź; null hides her (board full). */
  setFigure(cell: { x: number; y: number } | null): void {
    this.girl.group.visible = cell !== null && this.mode === "drive";
    this.girl.rest();
    if (cell) this.girl.group.position.set(cell.x + 0.5, 0, cell.y + 0.5);
    this.requestRender();
  }

  /** The snowman stands on `cell` in a winter Jedź; null hides him. */
  setSnowman(cell: { x: number; y: number } | null): void {
    this.snowman.visible = cell !== null && this.mode === "drive";
    if (cell) this.snowman.position.set(cell.x + 0.5, 0, cell.y + 0.5);
    this.requestRender();
  }

  /** Where the snowman stands, or null when he is hidden; for tests. */
  get snowmanCell(): { x: number; y: number } | null {
    if (!this.snowman.visible) return null;
    return { x: Math.floor(this.snowman.position.x), y: Math.floor(this.snowman.position.z) };
  }

  /** Turn the girl to face the locomotive (board point); she keeps her heading without one. */
  faceFigureTowards(point: { x: number; y: number } | null): void {
    if (!point) return;
    const at = this.girl.group.position;
    const dx = point.x - at.x;
    const dz = point.y - at.z;
    if (Math.hypot(dx, dz) < 1e-6) return;
    // The model faces +Z; yaw θ turns +Z towards (sin θ, cos θ).
    this.girl.group.rotation.y = Math.atan2(dx, dz);
  }

  /** Girl's heading (radians about the vertical axis); for tests. */
  get figureYaw(): number {
    return this.girl.group.rotation.y;
  }

  animateFigure(seconds: number): void {
    if (this.girl.group.visible) this.girl.animate(seconds);
  }

  /** Greeting pose for when the Jedź loop stops (no mid-wave freeze). */
  restFigure(): void {
    this.girl.rest();
  }

  get figureVisible(): boolean {
    return this.girl.group.visible;
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.follow.reset();
    this.cab.reset();
    this.placeDriveCamera();
  }

  /**
   * Jedź camera. Overview (Cała mapa): the laid tracks fitted to the screen, never moving. Follow: close-up on
   * the locomotive while it runs, holding its view when it stops. Cab: first person from the
   * locomotive, moving or not. Returns true while the camera still moves
   * on its own (zooming or turning).
   */
  updateDriveCamera(seconds: number, locomotive: LocomotivePose | null, follow: boolean): boolean {
    this.locomotive = locomotive ? { x: locomotive.x, y: locomotive.y } : null;
    const moving =
      this.cameraMode === "cab"
        ? this.cab.update(seconds, locomotive)
        : this.cameraMode === "overview"
          ? false
          : this.follow.update(seconds, locomotive, follow);
    this.placeDriveCamera();
    return moving;
  }

  /** Jump the Jedź camera straight back to the overview (reduced motion turned on mid-drive). */
  resetDriveCamera(): void {
    this.follow.reset();
    this.placeDriveCamera();
  }

  /** True when the Jedź camera is away from the overview, so screen positions shift. */
  get cameraEngaged(): boolean {
    if (this.cameraMode === "overview") return true;
    return this.cameraMode === "cab" ? this.cab.view !== null : this.follow.engaged;
  }

  private placeDriveCamera(): void {
    const cab = this.cameraMode === "cab" ? this.cab.view : null;
    // The cab eye sits a few centimetres above the rails, so it needs a much closer near plane.
    // A shorter far plane keeps depth precision for the rails over the ground.
    const near = cab ? 0.03 : 0.2;
    const far = cab ? 40 : 100;
    if (this.driveCamera.near !== near || this.driveCamera.far !== far) {
      this.driveCamera.near = near;
      this.driveCamera.far = far;
      this.driveCamera.updateProjectionMatrix();
    }
    // Share of the overview distance, for the sky events (none in the cab, which shows them).
    let share: number | null = null;
    if (cab) {
      this.driveCamera.position.set(...cab.eye);
      this.driveCamera.lookAt(...cab.target);
    } else {
      const overview = this.cameraMode === "overview" ? this.currentOverview() : null;
      const { target, distance } = overview ?? this.follow.view;
      const pitch = overview?.pitch ?? this.drivePitch;
      this.driveCamera.rotation.set(-pitch, 0, 0);
      this.driveCamera.position
        .set(target.x, 0, target.y)
        .addScaledVector(
          new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)),
          overview ? distance : this.driveDistance * distance,
        );
      share = overview ? distance / this.driveDistance : distance;
    }
    const fov = cab
      ? this.driveFov
      : this.cameraMode === "overview"
        ? this.overviewView.fov
        : this.driveFov;
    if (this.driveCamera.fov !== fov) {
      this.driveCamera.fov = fov;
      this.driveCamera.updateProjectionMatrix();
    }
    this.driveCamera.updateMatrixWorld();
    const locomotive = this.locomotive ?? this.follow.view.target;
    this.ambient.setSkyView(
      share === null || this.cameraMode === "cab"
        ? null
        : this.cameraMode === "follow"
          ? {
              kind: "low",
              locomotive,
              engagement: (1 - share) / (1 - FOLLOW.closeUp),
            }
          : {
              kind: "carried",
              camera: this.driveCamera,
              reference: this.referenceCamera,
              distance: share,
            },
    );
  }

  setLayout(layout: Layout): void {
    if (this.tracks) {
      this.scene.remove(this.tracks);
      this.tracks.traverse((object) => {
        if (object instanceof THREE.Mesh) (object.geometry as THREE.BufferGeometry).dispose();
      });
    }
    if (this.scenery) {
      this.scene.remove(this.scenery);
      disposeScenery(this.scenery);
    }
    this.tracks = createTrackMeshes(layout);
    this.trackBounds = trackBounds(layout);
    this.refitOverview();
    this.scenery = createSceneryMeshes(layout);
    this.flock = flockOf(this.scenery);
    this.scene.add(this.tracks, this.scenery);
    this.requestRender();
  }

  /** Placement preview or removal target in Buduj; null hides it. */
  setHighlight(area: { x: number; y: number; w: number; h: number; valid: boolean } | null): void {
    window.clearTimeout(this.flashTimer);
    this.showArea(area);
  }

  /** The placement preview now shown, or null. */
  get ghostItem(): { defId: string; x: number; y: number } | null {
    const [defId, x, y] = this.ghostKey.split(":");
    return defId ? { defId, x: Number(x), y: Number(y) } : null;
  }

  /**
   * Placement preview in Buduj (owner request 2026-12-05): the item itself, see-through, where a
   * click would put it. Built from a one-item layout with the normal renderers, then given
   * transparent copies of its materials. Null removes it.
   */
  setGhost(ghost: { defId: string; x: number; y: number } | null): void {
    const key = ghost && this.mode === "build" ? `${ghost.defId}:${ghost.x}:${ghost.y}` : "";
    if (key === this.ghostKey) return;
    this.ghostKey = key;
    if (this.ghost) {
      this.scene.remove(this.ghost);
      disposeGhost(this.ghost);
      this.ghost = null;
    }
    if (ghost && key) {
      const layout: Layout = { items: [{ uid: 0, ...ghost }], nextUid: 1 };
      const group =
        definition(ghost.defId).category === "track"
          ? createTrackMeshes(layout)
          : createSceneryMeshes(layout);
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const see = (material: THREE.Material) => {
          const copy = material.clone();
          copy.transparent = true;
          copy.opacity = GHOST_OPACITY;
          copy.depthWrite = false;
          return copy;
        };
        object.material = Array.isArray(object.material)
          ? object.material.map(see)
          : see(object.material as THREE.Material);
        object.renderOrder = 3;
      });
      this.ghost = group;
      this.scene.add(group);
    }
    this.requestRender();
  }

  /** Brief feedback on the field after a placement or removal. */
  flash(area: { x: number; y: number; w: number; h: number }, kind: "placed" | "removed"): void {
    window.clearTimeout(this.flashTimer);
    this.showArea({ ...area, valid: kind === "placed" });
    this.flashTimer = window.setTimeout(() => {
      this.showArea(null);
    }, 350);
  }

  private showArea(area: { x: number; y: number; w: number; h: number; valid: boolean } | null) {
    this.highlight.visible = area !== null && this.mode === "build";
    if (area) {
      const material = this.highlight.material;
      material.color.set(area.valid ? 0xdfff75 : 0xff716c);
      this.highlight.scale.set(area.w, 1, area.h);
      this.highlight.position.set(area.x + area.w / 2, 0.09, area.y + area.h / 2);
    }
    this.requestRender();
  }

  /** Fit the reference composition inside the canvas ("contain"), preserving its aspect. */
  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    // The pixel budget is for computers; touch screens ran smoothly at their full ratio.
    const budgeted = !window.matchMedia("(pointer: coarse)").matches;
    const base = basePixelRatio(window.devicePixelRatio || 1, width, height, budgeted);
    this.renderer.setPixelRatio(drawnPixelRatio(base, this.resolutionScale));
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    const reference = COMPOSITION.aspect;

    const buildWidth = COMPOSITION.build.width * Math.max(1, aspect / reference);
    const buildHeight = buildWidth / aspect;
    Object.assign(this.buildCamera, {
      left: -buildWidth / 2,
      right: buildWidth / 2,
      top: buildHeight / 2,
      bottom: -buildHeight / 2,
    });
    this.buildCamera.updateProjectionMatrix();

    const halfTan = Math.tan(THREE.MathUtils.degToRad(COMPOSITION.drive.fov / 2));
    const fitted = aspect < reference ? halfTan * (reference / aspect) : halfTan;
    this.driveFov = THREE.MathUtils.radToDeg(2 * Math.atan(fitted));
    this.driveCamera.fov = this.driveFov;
    this.driveCamera.aspect = aspect;
    this.driveCamera.updateProjectionMatrix();
    this.referenceCamera.fov = this.driveCamera.fov;
    this.referenceCamera.aspect = aspect;
    this.referenceCamera.updateProjectionMatrix();
    this.refitOverview();
    this.requestRender();
  }

  /** Ground-plane point under a client point, picked with the active camera. */
  pickGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this.ground, new THREE.Vector3());
  }

  /**
   * Project a board point to client coordinates with the active camera. `visible` is false for
   * points behind the camera or beyond its depth range (first person sees only ahead).
   */
  toClient(
    x: number,
    y: number,
    height = 0,
    rect: DOMRect = this.canvas.getBoundingClientRect(),
  ): { x: number; y: number; visible: boolean } {
    return project(this.camera, x, y, height, rect);
  }

  /** Project with the fixed Jedź overview camera; used to resolve screen-relative arrows. */
  toReferenceClient(x: number, y: number): { x: number; y: number } {
    return project(this.referenceCamera, x, y, 0, this.canvas.getBoundingClientRect());
  }

  /**
   * The tracks or the screen shape changed: the Cała mapa view is fitted again when next shown
   * (not on every Buduj edit or resize step), at once if it is showing now.
   */
  private refitOverview(): void {
    this.overviewStale = true;
    if (this.mode === "drive" && this.cameraMode === "overview") this.placeDriveCamera();
  }

  /** The Cała mapa view, aimed and zoomed at the tracks for the current screen shape. */
  private currentOverview(): typeof this.overviewView {
    if (!this.overviewStale) return this.overviewView;
    const aspect = this.driveCamera.aspect;
    const fov = overviewFov(OVERVIEW_FOV, aspect, COMPOSITION.aspect);
    const pitch = THREE.MathUtils.degToRad(OVERVIEW_PITCH_DEG);
    const fit = fitOverview(atLeast(this.trackBounds, OVERVIEW_SMALLEST), pitch, fov, aspect);
    this.overviewView = { ...fit, pitch, fov };
    this.overviewStale = false;
    return this.overviewView;
  }

  /** Draw at `scale` of the base pixel ratio (the frame governor lowers it on slow screens). */
  setResolutionScale(scale: number): void {
    if (scale === this.resolutionScale) return;
    this.resolutionScale = scale;
    this.resize();
  }

  /** The pixel ratio the canvas draws at now. */
  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  /** Render now (used by the animation loop). */
  renderNow(): void {
    this.renderer.render(this.scene, this.camera);
  }

  requestRender(): void {
    if (this.frameRequested) return;
    this.frameRequested = true;
    requestAnimationFrame(() => {
      this.frameRequested = false;
      this.renderer.render(this.scene, this.camera);
    });
  }

  dispose(): void {
    this.renderer.dispose();
  }
}

function project(
  camera: THREE.Camera,
  x: number,
  y: number,
  height: number,
  rect: DOMRect,
): { x: number; y: number; visible: boolean } {
  // A camera that has not been rendered yet has a stale world matrix.
  camera.updateMatrixWorld();
  const v = new THREE.Vector3(x, height, y).project(camera);
  return {
    x: rect.left + ((v.x + 1) / 2) * rect.width,
    y: rect.top + ((1 - v.y) / 2) * rect.height,
    visible: v.z > -1 && v.z < 1,
  };
}

/** Build-grid tints: light and dark cells and lines, for the green meadow and for snow. */
const GRID_TINTS = {
  summer: { light: 0xf1ff75, dark: 0x365e18, line: 0xf8ffac },
  winter: { light: 0xffffff, dark: 0x5f7f9c, line: 0x8fa9c0 },
} as const;
const gridLight = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.17 });
const gridDark = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.12 });
const gridLine = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.45 });

function tintGrid(season: Season): void {
  const tint = GRID_TINTS[season];
  gridLight.color.setHex(tint.light);
  gridDark.color.setHex(tint.dark);
  gridLine.color.setHex(tint.line);
}
tintGrid("summer");

function createGrid(): THREE.Group {
  const group = new THREE.Group();
  group.name = "grid";
  const light = gridLight;
  const dark = gridDark;
  const cell = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // A checkerboard as two instanced meshes (light and dark cells): two draw calls, not 200.
  const half = (BOARD_COLUMNS * BOARD_ROWS) / 2;
  const lightCells = new THREE.InstancedMesh(cell, light, half);
  const darkCells = new THREE.InstancedMesh(cell, dark, half);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < BOARD_COLUMNS * BOARD_ROWS; i++) {
    const x = i % BOARD_COLUMNS;
    const y = Math.floor(i / BOARD_COLUMNS);
    matrix.makeTranslation(x + 0.5, 0.004, y + 0.5);
    // Cells alternate along each row, so every pair of consecutive cells holds one of each.
    ((x + y) % 2 ? darkCells : lightCells).setMatrixAt(Math.floor(i / 2), matrix);
  }
  for (const mesh of [lightCells, darkCells]) {
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  const points: THREE.Vector3[] = [];
  for (let x = 0; x <= BOARD_COLUMNS; x++) {
    points.push(new THREE.Vector3(x, 0.006, 0), new THREE.Vector3(x, 0.006, BOARD_ROWS));
  }
  for (let y = 0; y <= BOARD_ROWS; y++) {
    points.push(new THREE.Vector3(0, 0.006, y), new THREE.Vector3(BOARD_COLUMNS, 0.006, y));
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), gridLine));
  return group;
}

/** Board units from a track footprint's edge to where its sleepers end, about. */
const RAIL_INSET = 0.25;

/** The rectangle the layout's tracks cover; the whole board when there is none. */
function trackBounds(layout: Layout): BoardBounds {
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const item of layout.items) {
    const def = definition(item.defId);
    if (def.category !== "track") continue;
    // Rails run through the middle of the outer cells: the outer half-cell holds only the
    // sleeper ends, so the bounds keep RAIL_INSET of it.
    bounds.minX = Math.min(bounds.minX, item.x + RAIL_INSET);
    bounds.maxX = Math.max(bounds.maxX, item.x + def.w - RAIL_INSET);
    bounds.minY = Math.min(bounds.minY, item.y + RAIL_INSET);
    bounds.maxY = Math.max(bounds.maxY, item.y + def.h - RAIL_INSET);
  }
  return Number.isFinite(bounds.minX)
    ? bounds
    : { minX: 0, maxX: BOARD_COLUMNS, minY: 0, maxY: BOARD_ROWS };
}

/** `bounds` grown about their middle to at least `size`. */
function atLeast(bounds: BoardBounds, size: { w: number; h: number }): BoardBounds {
  const grow = (min: number, max: number, least: number) => {
    const extra = Math.max(0, least - (max - min)) / 2;
    return [min - extra, max + extra] as const;
  };
  const [minX, maxX] = grow(bounds.minX, bounds.maxX, size.w);
  const [minY, maxY] = grow(bounds.minY, bounds.maxY, size.h);
  return { minX, maxX, minY, maxY };
}
