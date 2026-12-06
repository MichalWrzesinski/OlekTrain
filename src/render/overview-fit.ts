import * as THREE from "three";

/** A rectangle on the board (board units, y down). */
export interface BoardBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** The view of the Cała mapa camera: the aim on the board and the distance from it. */
export interface OverviewFit {
  target: { x: number; y: number };
  distance: number;
}

/** Share of the screen left free round the tracks, on each side (normalised device units). */
export const FIT_MARGIN = 0.05;

/** Where the middle of the tracks may sit on screen (normalised device units, up positive). */
export const CENTRE = 0.1;
export const CENTRE_TOLERANCE = 0.15;

/** Heights checked above the rails, so a train on an edge track stays in view. */
const HEIGHTS = [0, 0.35];

/**
 * Aim and distance for a camera at the Jedź overview angle (`pitch` radians down, no yaw) that
 * shows `bounds` as large as fits the screen (TASK-052): every corner stays inside the screen
 * less the margin, the middle of the tracks sits near the middle of the screen (`CENTRE`), and
 * the camera is as close as that allows. Across the board the aim is the middle of the bounds
 * (there is no yaw); along it the aim is searched for, each with the shortest distance that
 * keeps everything in view, since perspective makes the near edge wider than the far one.
 */
export function fitOverview(
  bounds: BoardBounds,
  pitch: number,
  fov: number,
  aspect: number,
): OverviewFit {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 500);
  camera.rotation.set(-pitch, 0, 0);
  const back = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
  const corners: THREE.Vector3[] = [];
  for (const x of [bounds.minX, bounds.maxX])
    for (const z of [bounds.minY, bounds.maxY])
      for (const y of HEIGHTS) corners.push(new THREE.Vector3(x, y, z));
  const x = (bounds.minX + bounds.maxX) / 2;
  const limit = 1 - FIT_MARGIN;
  const point = new THREE.Vector3();
  const fits = (y: number, distance: number) => {
    camera.position.set(x, 0, y).addScaledVector(back, distance);
    camera.updateMatrixWorld();
    return corners.every((corner) => {
      // In front of the camera first: points behind it project back onto the screen.
      if (point.copy(corner).applyMatrix4(camera.matrixWorldInverse).z > -0.1) return false;
      point.copy(corner).project(camera);
      return Math.abs(point.x) <= limit && Math.abs(point.y) <= limit;
    });
  };
  /** The shortest distance that shows everything when aiming at board row `y`. */
  const closest = (y: number) => {
    let near = 0.5;
    let far = 200;
    if (!fits(y, far)) return Infinity;
    for (let step = 0; step < 40; step++) {
      const middle = (near + far) / 2;
      if (fits(y, middle)) far = middle;
      else near = middle;
    }
    return far;
  };
  /** Middle of the tracks on screen, vertically, seen from `distance` aiming at row `y`. */
  const middle = (y: number, distance: number) => {
    camera.position.set(x, 0, y).addScaledVector(back, distance);
    camera.updateMatrixWorld();
    let bottom = Infinity;
    let top = -Infinity;
    for (const corner of corners) {
      const height = point.copy(corner).project(camera).y;
      bottom = Math.min(bottom, height);
      top = Math.max(top, height);
    }
    return (bottom + top) / 2;
  };
  // The closest view whose tracks sit near the middle of the screen, a little high so the
  // driving controls at the bottom corners cover less of them.
  let best = { y: (bounds.minY + bounds.maxY) / 2, distance: Infinity, miss: Infinity };
  const low = bounds.minY - 10;
  const high = bounds.maxY + 10;
  for (let step = 0; step <= 240; step++) {
    const y = low + ((high - low) * step) / 240;
    const distance = closest(y);
    if (!Number.isFinite(distance)) continue;
    const miss = Math.max(0, Math.abs(middle(y, distance) - CENTRE) - CENTRE_TOLERANCE);
    if (miss < best.miss - 1e-9 || (miss <= best.miss + 1e-9 && distance < best.distance)) {
      best = { y, distance, miss };
    }
  }
  // Nothing fits only for bounds far larger than the board; keep a finite view anyway.
  if (!Number.isFinite(best.distance)) return { target: { x, y: best.y }, distance: 200 };
  return { target: { x, y: best.y }, distance: best.distance };
}

/**
 * Vertical field of view (degrees) of the Cała mapa camera on a screen of `aspect`: `fov` on
 * screens at least as wide as `reference`, widened on narrower ones so the width seen stays.
 */
export function overviewFov(fov: number, aspect: number, reference: number): number {
  const halfTan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const fitted = aspect < reference ? halfTan * (reference / aspect) : halfTan;
  return THREE.MathUtils.radToDeg(2 * Math.atan(fitted));
}
