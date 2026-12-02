"use strict";

const trainModels = (() => {
  function face(mesh, vertices, color) {
    const [a, b, c] = vertices;
    const u = b.map((coordinate, i) => coordinate - a[i]);
    const v = c.map((coordinate, i) => coordinate - a[i]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...cross);
    if (!length) return;
    mesh.push({
      vertices,
      normal: cross.map((coordinate) => coordinate / length),
      color: [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16)),
    });
  }

  function prism(mesh, profile, left, right, color) {
    const near = profile.map(([x, z]) => [x, left, z]);
    const far = profile.map(([x, z]) => [x, right, z]);
    face(mesh, near, color);
    face(mesh, [...far].reverse(), color);
    for (let i = 0; i < near.length; i++) {
      const next = (i + 1) % near.length;
      face(mesh, [near[next], near[i], far[i], far[next]], color);
    }
  }

  function box(mesh, x0, x1, y0, y1, z0, z1, color) {
    prism(mesh, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color);
  }

  function cylinder(mesh, axis, center, radius, length, color, sides = 8) {
    function ring(offset) {
      return Array.from({length: sides}, (_, i) => {
        const angle = 2 * Math.PI * i / sides;
        const vertex = [...center];
        vertex[axis] += offset;
        vertex[(axis + 1) % 3] += radius * Math.cos(angle);
        vertex[(axis + 2) % 3] += radius * Math.sin(angle);
        return vertex;
      });
    }
    const start = ring(-length / 2);
    const end = ring(length / 2);
    face(mesh, [...start].reverse(), color);
    face(mesh, end, color);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      face(mesh, [start[i], start[next], end[next], end[i]], color);
    }
  }

  function chassis(mesh, axles, accent, length = .394, radius = .058) {
    const half = length / 2;
    box(mesh, -half, half, -.128, .128, .069, .103, "#272a2c");
    box(mesh, -half, half, -.135, .135, .1, .123, accent);
    for (const x of axles) {
      for (const side of [-1, 1]) {
        cylinder(mesh, 1, [x, side * .116, radius], radius, .033, "#292d2e", 7);
        cylinder(mesh, 1, [x, side * .136, radius], radius * .57, .009, "#929694", 6);
      }
    }
    for (const x of [-half, half]) {
      box(mesh, x - .012, x + .012, -.025, .025, .067, .092, "#5a5148");
    }
  }

  function sideAccent(mesh, x0, x1, width, z0, z1, color) {
    for (const side of [-1, 1]) {
      const y = side * width;
      box(mesh, x0, x1, y - .004, y + .004, z0, z1, color);
    }
  }

  function steam() {
    const mesh = [];
    chassis(mesh, [-.143, 0, .142], "#a12619", .438, .064);
    box(mesh, -.219, -.073, -.129, .129, .121, .309, "#c72d1e");
    sideAccent(mesh, -.188, -.1, .13, .221, .28, "#355d78");
    sideAccent(mesh, -.196, -.092, .133, .284, .292, "#edb64a");
    prism(mesh, [[-.235,.302],[-.058,.302],[-.073,.33],[-.215,.33]], -.149, .149, "#382b2b");
    cylinder(mesh, 0, [.053, 0, .202], .088, .255, "#df4027", 12);
    for (const x of [-.04, .08]) cylinder(mesh, 0, [x, 0, .202], .091, .009, "#c79641", 10);
    cylinder(mesh, 0, [.183, 0, .202], .081, .025, "#403739", 10);
    cylinder(mesh, 0, [.201, 0, .21], .039, .015, "#eeb04c", 9);
    cylinder(mesh, 0, [.211, 0, .21], .025, .008, "#fff0a0", 8);
    cylinder(mesh, 2, [.127, 0, .311], .028, .084, "#413132", 8);
    cylinder(mesh, 2, [.127, 0, .357], .041, .018, "#a76c3d", 8);
    cylinder(mesh, 2, [.003, 0, .296], .033, .035, "#e9ab40", 8);
    prism(mesh, [[.149,.049],[.23,.049],[.185,.127],[.15,.127]], -.139, .139, "#c32d22");
    sideAccent(mesh, -.15, .16, .149, .053, .071, "#c89948");
    return {mesh, smoke: {source: [.127, 0, .371], rgb: "250,249,245", active: 29, idle: 12, life: 1.65, radius: .102, opacity: .76}};
  }

  function electric() {
    const mesh = [];
    chassis(mesh, [-.143, .143], "#1c4868", .417);
    prism(mesh, [[-.219,.113],[.23,.113],[.225,.166],[.147,.281],[-.195,.281],[-.219,.243]], -.131, .131, "#287ec3");
    prism(mesh, [[-.182,.276],[.14,.276],[.118,.302],[-.153,.302]], -.121, .121, "#c3d8df");
    sideAccent(mesh, -.2, .212, .134, .143, .164, "#dceef6");
    sideAccent(mesh, -.158, .068, .132, .216, .258, "#23475b");
    for (const x of [-.126, -.055, .02]) sideAccent(mesh, x, x + .012, .136, .216, .257, "#6aadc8");
    prism(mesh, [[.156,.267],[.212,.182],[.196,.199],[.148,.269]], -.104, .104, "#243f54");
    box(mesh, .212, .227, -.091, .091, .13, .149, "#f7eac0");
    box(mesh, -.09, .04, -.055, .055, .304, .323, "#4e646d");
    prism(mesh, [[-.071,.321],[-.056,.321],[.017,.369],[.002,.369]], -.021, .021, "#64777b");
    prism(mesh, [[-.069,.365],[-.056,.365],[.015,.321],[.001,.321]], -.022, .022, "#7f8e93");
    box(mesh, -.066, .019, -.101, .101, .361, .372, "#363d40");
    return {mesh};
  }

  function diesel() {
    const mesh = [];
    chassis(mesh, [-.144, .139], "#375129", .414);
    box(mesh, -.212, .221, -.122, .122, .119, .176, "#688d36");
    box(mesh, -.218, .076, -.114, .114, .174, .249, "#64833a");
    box(mesh, .078, .198, -.136, .136, .176, .313, "#759344");
    box(mesh, .067, .206, -.145, .145, .307, .328, "#3b4e2f");
    sideAccent(mesh, -.216, .197, .139, .147, .171, "#e3bd51");
    sideAccent(mesh, .095, .176, .137, .233, .294, "#4e7883");
    box(mesh, .197, .204, -.101, .101, .233, .292, "#456b79");
    box(mesh, .21, .229, -.089, .089, .145, .169, "#d5c48d");
    for (let i = 0; i < 6; i++) {
      const x = -.173 + i * .031;
      sideAccent(mesh, x, x + .014, .116, .191, .235, "#364a30");
    }
    box(mesh, -.093, -.04, -.034, .034, .246, .28, "#383c37");
    const faceForward = ([x, y, z]) => [-x, -y, z];
    return {
      mesh: mesh.map(({vertices, normal, color}) => ({
        vertices: vertices.map(faceForward), normal: faceForward(normal), color,
      })),
      smoke: {source: faceForward([-.067, 0, .286]), rgb: "32,30,29", active: 4.5, idle: 1.35,
        life: 1.08, radius: .069, opacity: .78},
    };
  }

  function passenger() {
    const mesh = [];
    chassis(mesh, [-.134, .134], "#205979");
    box(mesh, -.201, .201, -.123, .123, .119, .263, "#286fa8");
    prism(mesh, [[-.206,.256],[.206,.256],[.189,.292],[-.19,.292]], -.134, .134, "#c4d2d7");
    sideAccent(mesh, -.199, .199, .126, .151, .164, "#e5bd5b");
    for (const x of [-.16, -.08, 0, .08]) {
      sideAccent(mesh, x, x + .059, .126, .188, .24, "#a7dae6");
      sideAccent(mesh, x + .005, x + .05, .13, .227, .238, "#e0f6ef");
    }
    sideAccent(mesh, .149, .189, .125, .165, .248, "#224e75");
    return {mesh};
  }

  function tank() {
    const mesh = [];
    chassis(mesh, [-.134, .134], "#775028");
    for (const x of [-.124, .124]) box(mesh, x - .028, x + .028, -.1, .1, .116, .16, "#836239");
    cylinder(mesh, 0, [0, 0, .191], .1, .36, "#e8ac36", 12);
    for (const x of [-.139, .139]) cylinder(mesh, 0, [x, 0, .191], .103, .023, "#a17b36", 10);
    cylinder(mesh, 2, [.019, 0, .298], .034, .025, "#b2712a", 9);
    cylinder(mesh, 2, [.019, 0, .314], .038, .012, "#f4ce63", 9);
    for (const side of [-1, 1]) {
      const y = side * .106;
      for (const x of [-.046, .032]) box(mesh, x - .004, x + .004, y - .004, y + .004, .109, .264, "#674d32");
      for (const z of [.145, .186, .227]) box(mesh, -.046, .032, y - .004, y + .004, z, z + .008, "#8c7046");
    }
    return {mesh};
  }

  function coal() {
    const mesh = [];
    chassis(mesh, [-.133, .133], "#485b35");
    prism(mesh, [[-.171,.115],[.171,.115],[.2,.229],[-.2,.229]], -.128, .128, "#5a803b");
    box(mesh, -.21, .21, -.137, .137, .222, .239, "#3e5630");
    prism(mesh, [[-.192,.239],[.193,.239],[.153,.283],[.073,.269],[.011,.301],[-.057,.278],[-.141,.288]], -.109, .109, "#414548");
    for (const x of [-.14, -.05, .04, .13]) sideAccent(mesh, x, x + .014, .131, .133, .221, "#35552d");
    const lumps = [[-.125,-.038,.269],[-.06,.051,.269],[.01,-.05,.282],[.093,.037,.27],[.136,-.039,.264]];
    for (const [x, y, z] of lumps) cylinder(mesh, 2, [x, y, z], .04, .035, "#696765", 5);
    return {mesh};
  }

  return {steam: steam(), modern: electric(), diesel: diesel(), passenger: passenger(), tank: tank(), coal: coal()};
})();

function createTrainRenderer(surface, project, depth, width, height) {
  const ctx = surface.getContext("2d");
  let particles = [];
  let emission = 0;

  const world = ({x, y, tx, ty}, [along, side, z]) =>
    [x + along * tx - side * ty, y + along * ty + side * tx, z];

  function resize() {
    const box = surface.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = Math.max(1, Math.round(box.width * scale));
    surface.height = Math.max(1, Math.round(box.height * scale));
    ctx.setTransform(surface.width / width, 0, 0, surface.height / height, 0, 0);
  }

  function paintModels(cars) {
    const faces = [];
    for (const {kind, pose} of cars) {
      for (const {vertices, normal, color} of trainModels[kind].mesh) {
        const transformed = vertices.map((vertex) => world(pose, vertex));
        const projected = transformed.map(([x, y, z]) => project(x, y, z));
        let area = 0, distance = 0;
        for (let i = 0; i < projected.length; i++) {
          const [x, y] = projected[i];
          const next = projected[(i + 1) % projected.length];
          area += x * next[1] - next[0] * y;
          distance += depth(...transformed[i]);
        }
        if (area <= .004) continue;
        const [nx, ny, nz] = [
          normal[0] * pose.tx - normal[1] * pose.ty,
          normal[0] * pose.ty + normal[1] * pose.tx,
          normal[2],
        ];
        const intensity = .7 + .31 * Math.max(0, -.38 * nx - .49 * ny + .78 * nz);
        faces.push({projected, distance: distance / projected.length,
          fill: `rgb(${color.map((channel) => Math.round(channel * intensity)).join(",")})`});
      }
    }
    faces.sort((a, b) => a.distance - b.distance);
    for (const {projected, fill} of faces) {
      ctx.beginPath();
      ctx.moveTo(...projected[0]);
      for (const [x, y] of projected.slice(1)) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  function paintSmoke(car, elapsed, moving) {
    const style = trainModels[car.kind].smoke;
    if (!style) return;
    emission += elapsed * (moving ? style.active : style.idle);
    const origin = world(car.pose, style.source);
    while (emission >= 1) {
      emission--;
      particles.push({
        x: origin[0], y: origin[1], z: origin[2], age: 0,
        vx: (Math.random() - .28) * .32, vy: (Math.random() - .5) * .21,
        vz: .39 + Math.random() * .5, life: style.life * (.8 + Math.random() * .4),
        radius: style.radius * (.85 + Math.random() * .45),
      });
    }

    for (const particle of particles) particle.age += elapsed;
    particles = particles.filter(({age, life}) => age < life);
    for (const {x, y, z, age, life, vx, vy, vz, radius} of particles) {
      const px = x + vx * age, py = y + vy * age, pz = z + vz * age;
      const [cx, cy] = project(px, py, pz);
      const [right] = project(px + radius + age * .14, py, pz);
      const r = right - cx;
      const alpha = style.opacity * (1 - age / life) ** 1.35;
      const gradient = ctx.createRadialGradient(cx, cy, r * .12, cx, cy, r);
      gradient.addColorStop(0, `rgba(${style.rgb},${alpha})`);
      gradient.addColorStop(.59, `rgba(${style.rgb},${alpha * .69})`);
      gradient.addColorStop(1, `rgba(${style.rgb},0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    resize,
    reset() {
      particles = [];
      emission = 0;
      ctx.clearRect(0, 0, width, height);
    },
    draw(cars, elapsed, moving) {
      ctx.clearRect(0, 0, width, height);
      paintModels(cars);
      paintSmoke(cars[0], elapsed, moving);
    },
  };
}
