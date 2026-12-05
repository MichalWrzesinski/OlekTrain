import * as THREE from "three";

/**
 * A snowman for winter in Jedź (owner request 2026-12-05): three snowballs, coal eyes, buttons
 * and smile, a carrot nose, twig arms, a red scarf and a black top hat. Built from primitives,
 * facing +Z. Short and stout (owner change 2026-12-05, was tall and thin): about 0.46 board units
 * tall and 0.27 wide, squat snowballs pressed into each other.
 */

const toy = (color: number, roughness = 0.72) =>
  new THREE.MeshStandardMaterial({ color, roughness });

const MATERIALS = {
  snow: toy(0xf7fbff, 0.95),
  coal: toy(0x22252b, 0.5),
  carrot: toy(0xf07f1e, 0.6),
  twig: toy(0x6b4423, 0.85),
  scarf: toy(0xd93623, 0.8),
  hat: toy(0x26282e, 0.6),
  band: toy(0xd93623, 0.7),
};

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material);
  result.castShadow = true;
  return result;
}

/** A coal lump on the surface of a ball of `radius` at `centre`, towards (x, y, 1). */
function coal(centre: THREE.Vector3, radius: number, x: number, y: number, size: number) {
  const normal = new THREE.Vector3(x, y, 1).normalize();
  const lump = mesh(new THREE.SphereGeometry(size, 8, 6), MATERIALS.coal);
  lump.position.copy(centre).addScaledVector(normal, radius);
  return lump;
}

export function createSnowman(): THREE.Group {
  const group = new THREE.Group();
  group.name = "snowman";
  // `squash` flattens each ball vertically; the bottom one sits on the ground.
  const balls = [
    { y: 0.11, r: 0.135, squash: 0.82 },
    { y: 0.235, r: 0.1, squash: 0.9 },
    { y: 0.34, r: 0.07, squash: 0.94 },
  ];
  for (const { y, r, squash } of balls) {
    const ball = mesh(new THREE.SphereGeometry(r, 24, 16), MATERIALS.snow);
    ball.position.y = y;
    ball.scale.y = squash;
    group.add(ball);
  }
  const [, middle, top] = balls;
  if (!middle || !top) return group;
  const head = new THREE.Vector3(0, top.y, 0);
  const chest = new THREE.Vector3(0, middle.y, 0);
  // Face: coal eyes and a smile, and a carrot nose.
  group.add(coal(head, top.r, -0.36, 0.28, 0.009), coal(head, top.r, 0.36, 0.28, 0.009));
  for (let i = -2; i <= 2; i++) {
    group.add(coal(head, top.r, i * 0.16, -0.3 - 0.06 * (2 - Math.abs(i)), 0.006));
  }
  const nose = mesh(new THREE.ConeGeometry(0.012, 0.07, 10), MATERIALS.carrot);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, top.y, top.r + 0.03);
  group.add(nose);
  // Buttons down the chest.
  for (const y of [0.35, 0, -0.35]) group.add(coal(chest, middle.r, 0, y, 0.011));
  // Twig arms reaching up and out, with a small fork near the end.
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    const stick = mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.16, 6), MATERIALS.twig);
    stick.position.y = 0.08;
    const finger = mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.045, 5), MATERIALS.twig);
    finger.position.set(side * 0.015, 0.14, 0);
    finger.rotation.z = side * -0.7;
    arm.add(stick, finger);
    arm.position.set(side * (middle.r - 0.01), middle.y + 0.02, 0);
    arm.rotation.z = side * -1.0;
    group.add(arm);
  }
  // A red scarf round the neck with one end hanging down the front.
  const neck = (middle.y + middle.r * middle.squash + top.y - top.r * top.squash) / 2;
  const scarf = mesh(new THREE.TorusGeometry(0.066, 0.018, 8, 20), MATERIALS.scarf);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = neck;
  const tail = mesh(new THREE.BoxGeometry(0.03, 0.08, 0.012), MATERIALS.scarf);
  // On the chest surface, its lower end tipped out over the bulge of the ball.
  tail.position.set(0.03, neck - 0.045, middle.r);
  tail.rotation.set(-0.35, 0, 0.12);
  group.add(scarf, tail);
  // A black top hat with a red band, tipped slightly.
  const hat = new THREE.Group();
  const brim = mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.008, 24), MATERIALS.hat);
  const crown = mesh(new THREE.CylinderGeometry(0.05, 0.053, 0.062, 24), MATERIALS.hat);
  crown.position.y = 0.034;
  const band = mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.014, 24), MATERIALS.band);
  band.position.y = 0.012;
  hat.add(brim, crown, band);
  hat.position.y = top.y + top.r * top.squash * 0.85;
  hat.rotation.z = -0.12;
  group.add(hat);
  return group;
}
