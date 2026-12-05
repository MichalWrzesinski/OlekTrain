import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * A little girl figure in the toy style of the title-screen boy (docs/design/prototype assets):
 * a big round head, rosy cheeks, round eyes and chunky limbs. Fair hair pulled back into a bun
 * with loose wisps, a black T-shirt with green and gold sequins, denim leggings and white
 * trainers. Built from primitives, about 0.62 board units tall, facing +Z (the viewer), and
 * waving with one hand.
 */

const toy = (color: number, roughness = 0.72) =>
  new THREE.MeshStandardMaterial({ color, roughness });

const MATERIALS = {
  skin: toy(0xf4c7a1),
  cheek: new THREE.MeshStandardMaterial({
    color: 0xf08a7c,
    roughness: 0.8,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  }),
  hair: toy(0xe5bd73, 0.65),
  hairLight: toy(0xf2d596, 0.6),
  shirt: toy(0x1d1d22, 0.8),
  denim: toy(0x5d86c4, 0.75),
  trainer: toy(0xf7f4ee, 0.6),
  sole: toy(0xf08fb0, 0.6),
  eyeWhite: toy(0xffffff, 0.35),
  iris: toy(0x5f86a8, 0.3),
  pupil: toy(0x1c2530, 0.3),
  brow: toy(0xb98a4c),
  mouth: toy(0x9b2f36, 0.6),
  teeth: toy(0xfffdf6, 0.4),
  sequins: [0x2f9e5a, 0x6cc46a, 0xd9b54a, 0xc08a3e, 0x3c7d8f].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.6 }),
  ),
} as const;

const HEAD = { y: 0.47, radius: 0.13 } as const;

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(geometry, material);
}

/** Place a facial feature on the head surface at latitude/longitude (radians), facing out. */
function onHead(object: THREE.Object3D, lat: number, lon: number, lift = 0): THREE.Object3D {
  const r = HEAD.radius + lift;
  const normal = new THREE.Vector3(
    Math.sin(lon) * Math.cos(lat),
    Math.sin(lat),
    Math.cos(lon) * Math.cos(lat),
  );
  object.position.copy(normal).multiplyScalar(r);
  object.lookAt(normal.multiplyScalar(2 * r));
  return object;
}

function legs(): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.15, 12), MATERIALS.denim);
    leg.position.set(side * 0.042, 0.115, 0);
    const trainer = mesh(new THREE.SphereGeometry(0.045, 16, 10), MATERIALS.trainer);
    trainer.scale.set(0.85, 0.55, 1.35);
    trainer.position.set(side * 0.044, 0.03, 0.018);
    const sole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 16), MATERIALS.sole);
    sole.scale.set(0.95, 1, 1.5);
    sole.position.set(side * 0.044, 0.008, 0.018);
    group.add(leg, trainer, sole);
  }
  return group;
}

function torso(): THREE.Group {
  const group = new THREE.Group();
  // Loose T-shirt: wider at the hem, worn long over the hips.
  const shirt = mesh(new THREE.CylinderGeometry(0.078, 0.1, 0.19, 20), MATERIALS.shirt);
  shirt.position.y = 0.275;
  const shoulders = mesh(new THREE.SphereGeometry(0.08, 20, 12), MATERIALS.shirt);
  shoulders.scale.set(1.08, 0.45, 0.9);
  shoulders.position.y = 0.365;
  group.add(shirt, shoulders);

  // Sequin lettering on the chest, suggested by a band of small glittering scales.
  // Shirt radius at height y (the cone widens from 0.078 at the top to 0.1 at the hem).
  const shirtRadius = (y: number) => 0.078 + ((0.37 - y) / 0.19) * 0.022;
  const sequin = new THREE.CircleGeometry(0.011, 8);
  // One merged mesh per colour keeps the 30 sequins to five draw calls.
  const byColour = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const placer = new THREE.Object3D();
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 9; column++) {
      const material = MATERIALS.sequins[(row * 3 + column * 2) % MATERIALS.sequins.length];
      if (!material) continue;
      // Gaps between the "letters".
      if (column % 3 === 2 && row % 2 === 1) continue;
      const angle = (column - 4) * 0.2;
      const y = 0.325 - row * 0.024;
      const radius = shirtRadius(y) + 0.002;
      placer.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
      placer.rotation.set(-0.11, angle, 0);
      placer.updateMatrix();
      const dots = byColour.get(material) ?? [];
      dots.push(sequin.clone().applyMatrix4(placer.matrix));
      byColour.set(material, dots);
    }
  }
  for (const [material, dots] of byColour) {
    group.add(mesh(mergeGeometries(dots), material));
  }

  const neck = mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 12), MATERIALS.skin);
  neck.position.y = 0.39;
  group.add(neck);
  return group;
}

/** An arm hanging from the shoulder; `raise` swings it outwards (radians). */
function arm(side: -1 | 1, raise: number): THREE.Group {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.088, 0.355, 0);
  const sleeve = mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.07, 12), MATERIALS.shirt);
  sleeve.position.y = -0.03;
  const forearm = mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.1, 12), MATERIALS.skin);
  forearm.position.y = -0.105;
  const hand = mesh(new THREE.SphereGeometry(0.03, 14, 10), MATERIALS.skin);
  hand.position.y = -0.165;
  shoulder.add(sleeve, forearm, hand);
  shoulder.rotation.z = side * raise;
  // A raised arm also comes forward a little, so the wave shows in front of the head.
  if (raise > 1) shoulder.rotation.x = 0.45;
  return shoulder;
}

function head(): THREE.Group {
  const group = new THREE.Group();
  group.position.y = HEAD.y;
  group.add(mesh(new THREE.SphereGeometry(HEAD.radius, 32, 24), MATERIALS.skin));

  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.028, 12, 10), MATERIALS.skin);
    ear.scale.set(0.6, 1, 0.8);
    ear.position.set(side * HEAD.radius * 0.98, -0.01, -0.005);
    group.add(ear);

    // Large round eyes: white, blue-grey iris, dark pupil and a catch light.
    const eye = new THREE.Group();
    const white = mesh(new THREE.CircleGeometry(0.03, 20), MATERIALS.eyeWhite);
    white.scale.set(0.85, 1, 1);
    const iris = mesh(new THREE.CircleGeometry(0.021, 20), MATERIALS.iris);
    iris.position.set(0, -0.002, 0.001);
    const pupil = mesh(new THREE.CircleGeometry(0.011, 16), MATERIALS.pupil);
    pupil.position.set(0, -0.002, 0.002);
    const glint = mesh(new THREE.CircleGeometry(0.005, 10), MATERIALS.eyeWhite);
    glint.position.set(0.007 * side, 0.007, 0.003);
    eye.add(white, iris, pupil, glint);
    group.add(onHead(eye, 0.07, side * 0.36, 0.002));

    const brow = mesh(new THREE.CapsuleGeometry(0.005, 0.03, 4, 8), MATERIALS.brow);
    const browHolder = onHead(new THREE.Group(), 0.37, side * 0.36, 0.003);
    brow.rotation.z = Math.PI / 2 + side * 0.15;
    browHolder.add(brow);
    group.add(browHolder);

    const cheek = mesh(new THREE.CircleGeometry(0.026, 18), MATERIALS.cheek);
    group.add(onHead(cheek, -0.2, side * 0.6, 0.002));
  }

  const nose = mesh(new THREE.SphereGeometry(0.014, 12, 10), MATERIALS.skin);
  group.add(onHead(nose, -0.08, 0, 0.002));

  // Wide open smile with the top teeth showing.
  const smile = new THREE.Group();
  const mouth = mesh(new THREE.CircleGeometry(0.038, 24, Math.PI, Math.PI), MATERIALS.mouth);
  mouth.scale.set(1, 0.75, 1);
  const teeth = mesh(new THREE.CircleGeometry(0.03, 20, Math.PI, Math.PI), MATERIALS.teeth);
  teeth.scale.set(1, 0.3, 1);
  teeth.position.set(0, -0.001, 0.001);
  smile.add(mouth, teeth);
  group.add(onHead(smile, -0.36, 0, 0.003));

  // Hair: a cap over the top and back of the head leaving the forehead free, a bun at the back
  // and loose wisps around the face.
  const cap = mesh(
    new THREE.SphereGeometry(HEAD.radius + 0.012, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
    MATERIALS.hair,
  );
  cap.rotation.x = -0.55;
  cap.position.set(0, 0.006, -0.008);
  const bun = mesh(new THREE.SphereGeometry(0.05, 18, 14), MATERIALS.hair);
  bun.position.set(0, 0.07, -0.12);
  const band = mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 18), MATERIALS.hairLight);
  band.position.set(0, 0.055, -0.1);
  band.rotation.x = -0.9;
  group.add(cap, bun, band);
  const wisp = (points: [number, number, number][]) =>
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
        16,
        0.006,
        6,
      ),
      MATERIALS.hairLight,
    );
  for (const side of [-1, 1]) {
    group.add(
      wisp([
        [side * 0.1, 0.07, 0.06],
        [side * 0.128, 0.02, 0.05],
        [side * 0.135, -0.04, 0.03],
        [side * 0.12, -0.085, 0.035],
      ]),
      wisp([
        [side * 0.07, 0.11, 0.05],
        [side * 0.1, 0.12, 0.0],
        [side * 0.14, 0.08, -0.04],
      ]),
    );
  }
  return group;
}

export interface GirlFigure {
  readonly group: THREE.Group;
  /** Advance the wave by `seconds`. */
  animate(seconds: number): void;
  /** Hold the greeting pose (hand raised) while nothing animates. */
  rest(): void;
}

export function createGirl(): GirlFigure {
  const group = new THREE.Group();
  group.name = "girl";
  const waving = arm(1, 2.2);
  // Modelled at child scale next to the trains (0.62 tall), shown larger so she reads as a
  // figure from the overview: about as tall as a spruce.
  const body = new THREE.Group();
  body.add(legs(), torso(), arm(-1, 0.18), waving, head());
  body.scale.setScalar(1.4);
  group.add(body);
  let time = 0;
  return {
    group,
    animate(seconds) {
      time += seconds;
      waving.rotation.z = 2.2 + 0.3 * Math.sin(time * 6);
    },
    rest() {
      time = 0;
      waving.rotation.z = 2.2;
    },
  };
}
