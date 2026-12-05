import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * A little girl figure in the toy style of the title-screen boy (docs/design/prototype assets):
 * a big round head, rosy cheeks, round eyes and chunky limbs. Long, loose, wavy fair hair parted
 * in the middle, a cream dress with small pink, orange and green flowers, puffed short sleeves and
 * a flared skirt, bare legs and pink shoes. Built from primitives, about 0.62 board units tall,
 * facing +Z, and waving with both hands. In winter: a blue coat, a red hat, black tights and brown boots.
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
  // The long hair is open shells, seen from both sides.
  hair: new THREE.MeshStandardMaterial({
    color: 0xe5bd73,
    roughness: 0.65,
    side: THREE.DoubleSide,
  }),
  hairLight: toy(0xf2d596, 0.6),
  dress: toy(0xf6ecd8, 0.8),
  shoe: toy(0xe98aa8, 0.5),
  eyeWhite: toy(0xffffff, 0.35),
  iris: toy(0x5f86a8, 0.3),
  pupil: toy(0x1c2530, 0.3),
  brow: toy(0xb98a4c),
  mouth: toy(0x9b2f36, 0.6),
  teeth: toy(0xfffdf6, 0.4),
  flowers: [0xec7fa6, 0xf09a45, 0x5fae74].map((color) => toy(color, 0.6)),
  flowerHeart: toy(0xf4d35e, 0.6),
  // Winter outfit (owner request 2026-12-05): a blue coat and a red bobble hat.
  coat: toy(0x2f6fc4, 0.75),
  coatButton: toy(0xf4d35e, 0.4),
  hat: toy(0xd93623, 0.8),
  hatCuff: toy(0xb52a1c, 0.85),
  pompom: toy(0xfffaf0, 0.95),
  tights: toy(0x1d1d22, 0.7),
  boot: toy(0x7a4a26, 0.6),
  bootCuff: toy(0x5e3519, 0.7),
} as const;

/** Display scale of the model (TASK-009: 40% smaller than the first 1.4). */
export const GIRL_SCALE = 0.84;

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

/** Bare legs and pink shoes for summer; black tights and brown boots for winter. */
function legs(summer: THREE.Object3D[], winter: THREE.Object3D[]): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.13, 12), MATERIALS.skin);
    leg.position.set(side * 0.04, 0.095, 0);
    // Rounded Mary Jane shoes.
    const shoe = mesh(new THREE.SphereGeometry(0.038, 16, 10), MATERIALS.shoe);
    shoe.scale.set(0.9, 0.6, 1.35);
    shoe.position.set(side * 0.042, 0.022, 0.014);
    group.add(leg, shoe);
    summer.push(leg, shoe);
    // Winter: the same leg in black tights, and an ankle boot with a rounded toe.
    const tights = mesh(new THREE.CylinderGeometry(0.0245, 0.0225, 0.13, 12), MATERIALS.tights);
    tights.position.copy(leg.position);
    const boot = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(0.029, 0.031, 0.06, 14), MATERIALS.boot);
    shaft.position.y = 0.05;
    const cuff = mesh(new THREE.TorusGeometry(0.029, 0.007, 8, 18), MATERIALS.bootCuff);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.08;
    const foot = mesh(new THREE.SphereGeometry(0.04, 16, 10), MATERIALS.boot);
    foot.scale.set(0.92, 0.62, 1.38);
    foot.position.set(0, 0.025, 0.014);
    boot.add(shaft, cuff, foot);
    boot.position.x = side * 0.042;
    group.add(tights, boot);
    winter.push(tights, boot);
  }
  return group;
}

/** Bodice from the waist (0.28) to the shoulders, and a flared skirt down to the knees (0.14). */
const BODICE = { bottom: 0.28, top: 0.37, waist: 0.074, chest: 0.07 } as const;
const SKIRT = { bottom: 0.14, top: 0.29, hem: 0.15, waist: 0.074 } as const;

/** Small five-petal flowers printed on the dress: one merged mesh per colour. */
function flowerPrint(): THREE.Mesh[] {
  const byColour = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (material: THREE.Material, geometry: THREE.BufferGeometry) => {
    const list = byColour.get(material) ?? [];
    list.push(geometry);
    byColour.set(material, list);
  };
  const petal = new THREE.CircleGeometry(0.0055, 7);
  const heart = new THREE.CircleGeometry(0.0035, 6).translate(0, 0, 0.0006);
  const placer = new THREE.Object3D();
  placer.rotation.order = "YXZ";
  const flower = (angle: number, y: number, radius: number, tilt: number, index: number) => {
    const material = MATERIALS.flowers[index % MATERIALS.flowers.length];
    if (!material) return;
    placer.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
    placer.rotation.set(tilt, angle, 0);
    placer.updateMatrix();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      add(
        material,
        petal
          .clone()
          .translate(Math.cos(a) * 0.006, Math.sin(a) * 0.006, 0)
          .applyMatrix4(placer.matrix),
      );
    }
    add(MATERIALS.flowerHeart, heart.clone().applyMatrix4(placer.matrix));
  };
  // Skirt: three staggered rows all round, following the flare.
  const flare = Math.atan((SKIRT.hem - SKIRT.waist) / (SKIRT.top - SKIRT.bottom));
  for (let row = 0; row < 3; row++) {
    const y = SKIRT.top - 0.035 - row * 0.042;
    const t = (SKIRT.top - y) / (SKIRT.top - SKIRT.bottom);
    const radius = SKIRT.waist + t * (SKIRT.hem - SKIRT.waist) + 0.002;
    const count = 9 + row * 3;
    for (let column = 0; column < count; column++) {
      const angle = ((column + (row % 2) * 0.5) / count) * Math.PI * 2;
      flower(angle, y, radius, flare, row + column);
    }
  }
  // Bodice: two rows.
  for (let row = 0; row < 2; row++) {
    const y = 0.345 - row * 0.04;
    for (let column = 0; column < 8; column++) {
      const angle = ((column + row * 0.5) / 8) * Math.PI * 2;
      const t = (BODICE.top - y) / (BODICE.top - BODICE.bottom);
      const radius = BODICE.chest + t * (BODICE.waist - BODICE.chest) + 0.002;
      flower(angle, y, radius, 0, row * 2 + column);
    }
  }
  return [...byColour].map(([material, parts]) => mesh(mergeGeometries(parts), material));
}

function dress(): THREE.Group {
  const group = new THREE.Group();
  const bodice = mesh(
    new THREE.CylinderGeometry(BODICE.chest, BODICE.waist, BODICE.top - BODICE.bottom, 20),
    MATERIALS.dress,
  );
  bodice.position.y = (BODICE.top + BODICE.bottom) / 2;
  const shoulders = mesh(new THREE.SphereGeometry(0.075, 20, 12), MATERIALS.dress);
  shoulders.scale.set(1.1, 0.42, 0.9);
  shoulders.position.y = 0.365;
  const skirt = mesh(
    new THREE.CylinderGeometry(SKIRT.waist, SKIRT.hem, SKIRT.top - SKIRT.bottom, 28),
    MATERIALS.dress,
  );
  skirt.position.y = (SKIRT.top + SKIRT.bottom) / 2;
  group.add(bodice, shoulders, skirt, ...flowerPrint());

  const neck = mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 12), MATERIALS.skin);
  neck.position.y = 0.39;
  group.add(neck);
  return group;
}

interface Arm {
  readonly shoulder: THREE.Group;
  readonly elbow: THREE.Group;
}

/**
 * An arm from the shoulder with an elbow joint, so the forearm can wave. `side` is +1 for the
 * figure's left (+X) and -1 for her right. The coat sleeve (winter) follows both joints.
 */
function arm(side: -1 | 1, winter: THREE.Object3D[]): Arm {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.085, 0.35, 0);
  // Puffed short sleeve.
  const sleeve = mesh(new THREE.SphereGeometry(0.04, 16, 12), MATERIALS.dress);
  sleeve.scale.set(1, 0.85, 1);
  sleeve.position.y = -0.018;
  const upper = mesh(new THREE.CylinderGeometry(0.022, 0.0215, 0.075, 12), MATERIALS.skin);
  upper.position.y = -0.055;
  const elbow = new THREE.Group();
  elbow.position.y = -0.09;
  const joint = mesh(new THREE.SphereGeometry(0.0215, 12, 8), MATERIALS.skin);
  const fore = mesh(new THREE.CylinderGeometry(0.0215, 0.02, 0.065, 12), MATERIALS.skin);
  fore.position.y = -0.0325;
  const hand = mesh(new THREE.SphereGeometry(0.028, 14, 10), MATERIALS.skin);
  hand.position.y = -0.07;
  elbow.add(joint, fore, hand);
  shoulder.add(sleeve, upper, elbow);
  // Winter: a long coat sleeve over the puff sleeve and the arm, down to the wrist.
  const coatShoulder = mesh(new THREE.SphereGeometry(0.044, 16, 12), MATERIALS.coat);
  coatShoulder.position.y = -0.015;
  const coatUpper = mesh(new THREE.CylinderGeometry(0.03, 0.031, 0.08, 12), MATERIALS.coat);
  coatUpper.position.y = -0.05;
  const coatElbow = mesh(new THREE.SphereGeometry(0.031, 12, 8), MATERIALS.coat);
  const coatFore = mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.05, 12), MATERIALS.coat);
  coatFore.position.y = -0.025;
  shoulder.add(coatShoulder, coatUpper);
  elbow.add(coatElbow, coatFore);
  winter.push(coatShoulder, coatUpper, coatElbow, coatFore);
  return { shoulder, elbow };
}

/**
 * The greeting: both arms up and out, forearms raised and leaning outwards, and both hands
 * waving together (mirrored) from the elbow, with a slight sway at the shoulder. `poseArm` at
 * time 0 is the rest pose.
 */
const WAVE = {
  shoulder: 2.25,
  elbow: 0.3,
  forward: 0.5,
  swing: 0.42,
  sway: 0.06,
  speed: 9,
} as const;

function poseArm({ shoulder, elbow }: Arm, side: -1 | 1, time: number) {
  const beat = Math.sin(time * WAVE.speed);
  shoulder.rotation.set(WAVE.forward, 0, side * (WAVE.shoulder + WAVE.sway * beat));
  elbow.rotation.z = side * (WAVE.elbow + WAVE.swing * beat);
}

/** A wavy tube of hair through the given points (head-local). */
function lock(points: [number, number, number][], radius: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return mesh(new THREE.TubeGeometry(curve, 24, radius, 8), material);
}

/**
 * Long loose hair, parted in the middle: a cap over the crown that leaves the forehead free, a
 * wavy curtain falling down the back to below the shoulder blades, and wavy locks framing the face
 * and falling over the shoulders. Coordinates are relative to the head centre.
 */
function hair(): THREE.Group {
  const group = new THREE.Group();
  const cap = mesh(
    new THREE.SphereGeometry(HEAD.radius + 0.01, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
    MATERIALS.hair,
  );
  cap.rotation.x = -0.45;
  group.add(cap);

  // Back curtain: an open half-cylinder from the ears round the back, rippled into waves.
  const length = 0.29;
  const curtain = new THREE.CylinderGeometry(
    HEAD.radius + 0.008,
    HEAD.radius - 0.01,
    length,
    28,
    12,
    true,
    Math.PI * 0.5,
    Math.PI,
  );
  const position = curtain.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(x, z);
    const depth = (length / 2 - y) / length; // 0 at the top, 1 at the ends
    const wave = 1 + 0.07 * depth * Math.sin(angle * 9 + y * 30);
    // Ragged ends: some strands hang a little longer.
    const ends = depth > 0.95 ? -0.02 * (0.5 + 0.5 * Math.sin(angle * 7)) : 0;
    position.setXYZ(i, x * wave, y + ends, z * wave * 0.92);
  }
  curtain.computeVertexNormals();
  const back = mesh(curtain, MATERIALS.hair);
  back.position.y = -length / 2 + 0.01;
  group.add(back);

  for (const side of [-1, 1]) {
    // Sweep from the parting over the temple.
    group.add(
      lock(
        [
          [side * 0.01, 0.138, 0.035],
          [side * 0.06, 0.12, 0.08],
          [side * 0.105, 0.065, 0.08],
          [side * 0.13, 0.0, 0.05],
        ],
        0.016,
        MATERIALS.hair,
      ),
    );
    // Wavy locks over the shoulders, in front and at the side.
    for (const [offset, z, radius] of [
      [0, 0.035, 0.02],
      [0.02, -0.01, 0.022],
    ] as const) {
      const x = side * (0.128 + offset);
      group.add(
        lock(
          [
            [side * 0.12, 0.03, z],
            [x, -0.04, z + 0.01],
            [x + side * 0.018, -0.1, z],
            [x, -0.16, z + 0.012],
            [x + side * 0.014, -0.22, z],
            [x - side * 0.004, -0.27, z + 0.008],
          ],
          radius,
          MATERIALS.hair,
        ),
      );
    }
    // Highlights in the waves.
    group.add(
      lock(
        [
          [side * 0.1, 0.07, 0.075],
          [side * 0.133, 0.0, 0.06],
          [side * 0.15, -0.08, 0.05],
          [side * 0.14, -0.15, 0.05],
        ],
        0.006,
        MATERIALS.hairLight,
      ),
    );
  }
  return group;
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

  group.add(hair());
  return group;
}

/** A blue knee-length coat over the dress, with gold buttons down the front. */
function coat(): THREE.Group {
  const group = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.084, 0.162, 0.25, 24), MATERIALS.coat);
  body.position.y = 0.255;
  const shoulders = mesh(new THREE.SphereGeometry(0.082, 20, 12), MATERIALS.coat);
  shoulders.scale.set(1.1, 0.45, 0.92);
  shoulders.position.y = 0.37;
  const collar = mesh(new THREE.TorusGeometry(0.036, 0.012, 8, 20), MATERIALS.coat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.395;
  group.add(body, shoulders, collar);
  for (let i = 0; i < 3; i++) {
    const y = 0.35 - i * 0.055;
    const radius = 0.084 + ((0.38 - y) / 0.25) * (0.162 - 0.084);
    const button = mesh(new THREE.SphereGeometry(0.011, 8, 6), MATERIALS.coatButton);
    button.position.set(0, y, radius + 0.002);
    group.add(button);
  }
  return group;
}

/** A red knitted hat with a turned-up cuff and a white pompom, sitting over the hair. */
function hat(): THREE.Group {
  const group = new THREE.Group();
  group.position.y = HEAD.y;
  group.rotation.x = -0.22;
  const crown = mesh(
    new THREE.SphereGeometry(HEAD.radius + 0.038, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42),
    MATERIALS.hat,
  );
  crown.scale.set(1, 1.08, 1);
  crown.position.y = 0.012;
  const cuff = mesh(
    new THREE.CylinderGeometry(HEAD.radius + 0.042, HEAD.radius + 0.044, 0.045, 28, 1, true),
    MATERIALS.hatCuff,
  );
  cuff.position.y = 0.045;
  const pompom = mesh(new THREE.IcosahedronGeometry(0.045, 1), MATERIALS.pompom);
  pompom.position.y = HEAD.radius + 0.075;
  group.add(crown, cuff, pompom);
  return group;
}

export interface GirlFigure {
  readonly group: THREE.Group;
  /** Advance the wave by `seconds`. */
  animate(seconds: number): void;
  /** Hold the greeting pose (both hands raised) while nothing animates. */
  rest(): void;
  /**
   * Dress for winter (coat, hat, black tights and brown boots) or summer (the floral dress, bare
   * legs and pink shoes). Every winter part has a summer counterpart that is hidden, and back.
   */
  setWinter(winter: boolean): void;
}

export function createGirl(): GirlFigure {
  const group = new THREE.Group();
  group.name = "girl";
  const summer: THREE.Object3D[] = [];
  const winter: THREE.Object3D[] = [];
  const left = arm(1, winter);
  const right = arm(-1, winter);
  const pose = (time: number) => {
    poseArm(left, 1, time);
    poseArm(right, -1, time);
  };
  pose(0);
  // Modelled at child scale next to the trains (0.62 tall) and shown a little smaller, about
  // half the height of a spruce.
  const body = new THREE.Group();
  const outerwear = [coat(), hat()];
  winter.push(...outerwear);
  body.add(legs(summer, winter), dress(), left.shoulder, right.shoulder, head(), ...outerwear);
  for (const part of winter) part.visible = false;
  body.scale.setScalar(GIRL_SCALE);
  group.add(body);
  let time = 0;
  return {
    group,
    animate(seconds) {
      time += seconds;
      pose(time);
    },
    rest() {
      time = 0;
      pose(0);
    },
    setWinter(on) {
      for (const part of winter) part.visible = on;
      for (const part of summer) part.visible = !on;
    },
  };
}
