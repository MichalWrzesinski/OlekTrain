"use strict";

const $ = (selector) => document.querySelector(selector);
const svgNS = "http://www.w3.org/2000/svg";
const dimensions = { columns: 20, rows: 10 };
const curves = [
  ["Łuk północ–wschód", [.5, 0], [2, 1.5], [.5, 1.5]],
  ["Łuk wschód–południe", [2, .5], [.5, 2], [.5, .5]],
  ["Łuk południe–zachód", [1.5, 2], [0, .5], [1.5, .5]],
  ["Łuk zachód–północ", [0, 1.5], [1.5, 0], [1.5, 1.5]],
].map(([label, from, to, control]) => ({label, from, to, control, w: 2, h: 2}));
const straights = [
  {label: "Tor poziomy", w: 2, h: 1, from: [0, .5], to: [2, .5]},
  {label: "Tor pionowy", w: 1, h: 2, from: [.5, 0], to: [.5, 2]},
];
const turnouts = [false, true].flatMap((vertical) =>
  [false, true].flatMap((reverse) => [false, true].map((flip) => {
    const orient = ([x, y]) => {
      const along = reverse ? 2 - x : x;
      const across = flip ? 2 - y : y;
      return vertical ? [across, along] : [along, across];
    };
    const entry = vertical ? (reverse ? "od dołu" : "od góry") : (reverse ? "od prawej" : "od lewej");
    const branch = vertical ? (flip ? "w lewo" : "w prawo") : (flip ? "w górę" : "w dół");
    return {
      label: `Zwrotnica ${vertical ? "pionowa" : "pozioma"}, ${entry}, odnoga ${branch}`,
      w: 2, h: 2, common: orient([0, .5]), straight: orient([2, .5]),
      branch: orient([1.5, 2]), control: orient([1.5, .5]),
    };
  })));
const sceneryOptions = [
  {label: "Choinka", kind: "pine", w: 1, h: 1},
  {label: "Drzewo liściaste", kind: "leaf", w: 1, h: 1},
  {label: "Dworzec z peronem poziomo", kind: "station", w: 3, h: 1},
  {label: "Dworzec z peronem pionowo", kind: "station", w: 1, h: 3},
];
const locomotives = [
  ["Czerwony parowóz", "#d93623", "steam"],
  ["Niebieski elektrowóz nowoczesny", "#2676c4", "modern"],
  ["Zielona lokomotywa spalinowa", "#538a31", "diesel"],
];
const wagons = [
  ["Niebieski wagon osobowy", "#2676c4", "passenger"],
  ["Żółta cysterna", "#eba62c", "tank"],
  ["Zielony wagon na węgiel", "#538a31", "coal"],
];

function node(tag, attrs, parent) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

function icon(content) {
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${content}</svg>`;
}

function vehicle(color, type) {
  const passenger = `<rect x="4" y="12" width="32" height="19" rx="4" fill="${color}" stroke="#512812" stroke-width="2"/><path d="M10 17h4v6h-4zm8 0h4v6h-4zm8 0h4v6h-4z" fill="#c6efff"/>`;
  const shells = {
    passenger,
    tank: `<path d="M7 27v4m26-4v4" stroke="#48301c" stroke-width="2.4"/><path d="M17 11h7v4h-7z" fill="#9d631a" stroke="#5b381d" stroke-width="1.5"/><rect x="3.5" y="14" width="33" height="14.5" rx="7.25" fill="${color}" stroke="#69431c" stroke-width="1.7"/><path d="M9 17h21" stroke="#ffe0a2" stroke-width="2" stroke-linecap="round"/><path d="M12 14.8v12.7m16-12.7v12.7" stroke="#8a5922" stroke-width="1.6"/><path d="M18 18v10m4-10v10m-4-7h4m-4 4h4" stroke="#695032" stroke-width="1"/>`,
    coal: `<path d="m6 19 3-4 4 1 4-5 5 2 3-1 4 4 4-1 3 4z" fill="#454b4d" stroke="#292f32" stroke-width="1.6" stroke-linejoin="round"/><path d="m10 17 2 1m5-4 2 .8m5 .4 2 1.5" stroke="#8a8e8d" stroke-width="1.5" stroke-linecap="round"/><path d="M3.5 18h33l-4 11h-25z" fill="${color}" stroke="#314323" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 19h31" stroke="#badd88" stroke-width="1.6"/><path d="M12 20l1 7m7-7v7m8-7-1 7" stroke="#33502b" stroke-width="1.7"/>`,
    steam: `<path d="M5 18h5v-6h5v6h6V9h12v22H5z" fill="${color}" stroke="#512812" stroke-width="2"/><path d="M24 13h6v7h-6z" fill="#b9ebff"/><path d="M8 12h9M19 9h16" stroke="#572d17" stroke-width="3"/><path d="M4 27h6" stroke="#ffdf86" stroke-width="3"/>`,
    modern: `<path d="M3 26c2-5 5-10 10-13 3-2 7-2 11-2h10c2 0 3 2 3 4v13c0 2-1 3-3 3H6c-3 0-5-2-3-5Z" fill="${color}" stroke="#163349" stroke-width="1.6"/><path d="M8 21c3-4 6-7 11-7l-4 7Z" fill="#163349"/><path d="M10 20c2-2 4-4 6-4" stroke="#8bd6fa" stroke-width="1.1"/><path d="M23 15h4v5h-4zm7 0h4v5h-4z" fill="#baf0fd"/><path d="M6 25c7-1 11-2 15-2h14" fill="none" stroke="#e9faff" stroke-width="2"/><path d="M5 27h3" stroke="#fff4af" stroke-width="1.6"/>`,
    diesel: `<path d="M3 29h3V18h8v-6h10v5h12v12h2v3H3z" fill="${color}" stroke="#26351c" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 12l2-3h10l2 3zM31 17v-3h3v3" fill="#37452d" stroke="#26351c" stroke-width="1.2"/><path d="M16 14h6v6h-6z" fill="#bce6ed" stroke="#293d38" stroke-width="1"/><path d="M26 19v5m2-5v5m2-5v5m2-5v5" stroke="#2f4727"/><path d="M6 26h30" stroke="#f9cf5a" stroke-width="2.3"/><path d="M6 22h3m22 8h4" stroke="#fff3ba" stroke-width="1.5"/>`,
  };
  return icon(shells[type] + '<path d="M4 30h32" stroke="#352d25" stroke-width="1.7"/><g fill="#28241f" stroke="#bca683" stroke-width="1.2"><circle cx="11" cy="31" r="3"/><circle cx="29" cy="31" r="3"/></g>');
}

function sceneryIcon(item) {
  const sprite = item.kind === "station" ? "station" : `${item.kind}-side`;
  const angle = item.h === 3 ? 90 : 0;
  return icon(`<use href="#scenery-${sprite}" width="40" height="40" transform="rotate(${angle} 20 20)"/>`);
}

const railSeparation = 3.2;
const railColors = {metal: "#b7c8d0", light: "#eef8f7"};

function railGraphic(sample, steps, sleepers, accent = false) {
  const point = (t, offset) => {
    const [x, y, nx, ny] = sample(t);
    return `${(x + nx * offset).toFixed(2)} ${(y + ny * offset).toFixed(2)}`;
  };
  const ties = Array.from({length: sleepers}, (_, index) => {
    const t = (index + .5) / sleepers;
    return `M${point(t, -6.5)}L${point(t, 6.5)}`;
  }).join("");
  const rails = [-railSeparation, railSeparation].map((offset) => {
    const segments = Array.from({length: steps + 1}, (_, index) => point(index / steps, offset));
    return `M${segments.join("L")}`;
  }).join("");
  const railLayer = (stroke, width) => `<path d="${rails}" stroke="${stroke}" stroke-width="${width}"/>`;
  return {
    ties: `<path d="${ties}" stroke="#593319" stroke-width="3.6"/><path d="${ties}" stroke="#a76432" stroke-width="2.3"/><path d="${ties}" stroke="#cf9250" stroke-width=".8"/>`,
    rails: railLayer("#353743", 3.1) + railLayer(accent ? "#ffd570" : railColors.metal, 1.8) + railLayer(accent ? "#fff2bc" : railColors.light, .55),
  };
}

function railIcon(piece) {
  const arc = curves.indexOf(piece);
  const corners = [
    [30, 10, Math.PI],
    [30, 30, 3 * Math.PI / 2],
    [10, 30, 2 * Math.PI],
    [10, 10, Math.PI / 2],
  ];
  function sample(t) {
    if (arc < 0) return piece.w === 2 ? [4 + 32 * t, 20, 0, 1] : [20, 4 + 32 * t, 1, 0];
    const [cx, cy, start] = corners[arc];
    const angle = start - Math.PI / 2 * t;
    const nx = Math.cos(angle), ny = Math.sin(angle);
    return [cx + 20 * nx, cy + 20 * ny, nx, ny];
  }
  const {ties, rails} = railGraphic(sample, arc < 0 ? 1 : 16, 7);
  return icon(`<g fill="none" stroke-linejoin="round">${ties}${rails}</g>`);
}

function turnoutIcon(piece) {
  const local = {...piece, x: 0, y: 0};
  const drawings = turnoutSections(local).map((section) => railGraphic((t) => {
    const {x, y, tx, ty} = section.sample(t);
    return [7.5 + x * 12.5, 7.5 + y * 12.5, -ty, tx];
  }, 24, 7));
  return icon(`<g fill="none" stroke-linejoin="round">${drawings.map(({ties}) => ties).join("")}${drawings.map(({rails}) => rails).join("")}</g>`);
}

function drawSwitch(mode) {
  function branch(sign) {
    return (t) => {
      const curve = Math.min(t / .72, 1);
      const rise = 1 - 3 * curve ** 2 + 2 * curve ** 3;
      const slope = sign * 18 * (6 * curve ** 2 - 6 * curve) / (94 * .72);
      const length = Math.hypot(slope, 1);
      return [7 + 94 * t, 31 + sign * 18 * rise, -slope / length, 1 / length];
    };
  }
  const upper = railGraphic(branch(-1), 32, 19, mode === "build");
  const lower = railGraphic(branch(1), 32, 19, mode === "drive");
  const dormant = mode === "build" ? lower : upper;
  const active = mode === "build" ? upper : lower;
  $("#switch-art").innerHTML = `<g fill="none" stroke-linejoin="round">${upper.ties}${lower.ties}${dormant.rails}${active.rails}</g>`;
}

const buttons = [];
const carSpacing = .49;
const locomotiveLength = .46;

const state = {
  mode: "build", direction: 1, directionChoice: 1, pieces: [], scenery: [], consist: [0, 0, 1, 2],
  selected: null, activeSlot: null, animation: 0, position: 0, route: null,
  lastPreset: -1, endLocked: false, connections: null, trail: [],
};
const game = $("#game");
const home = $("#home");
const status = $("#status");
const grid = $("#grid");
const tracks = $("#tracks");
const scenery = $("#scenery");
const turnoutControls = $("#turnout-controls");
const turnoutButtons = new Map();
const preview = $("#preview");
const trainSurface = $("#train-surface");
let trainFrame = 0;
const cells = $("#cells");

function square(label, picture) {
  const button = document.createElement("button");
  button.className = "wood square";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.innerHTML = picture;
  return button;
}

function closeOptions(returnFocus = false) {
  const current = state.activeSlot;
  if (!current) return;
  current.opener.setAttribute("aria-expanded", "false");
  current.options.hidden = true;
  state.activeSlot = null;
  if (returnFocus) current.opener.focus();
}

function slot(parent, id, label, initial, variants, commit) {
  const group = document.createElement("div");
  group.className = "slot";
  const opener = square(label, initial);
  opener.setAttribute("aria-expanded", "false");
  opener.setAttribute("aria-controls", id);
  const options = document.createElement("div");
  options.className = "options";
  options.id = id;
  options.hidden = true;
  options.setAttribute("role", "group");
  options.setAttribute("aria-label", label);
  const item = {opener, options};
  for (const [index, [name, picture]] of variants.entries()) {
    const button = square(name, picture);
    button.addEventListener("click", () => {
      commit(index, opener);
      closeOptions(true);
    });
    options.append(button);
  }
  opener.addEventListener("click", () => {
    const alreadyOpen = state.activeSlot === item;
    closeOptions();
    if (alreadyOpen) return;
    state.activeSlot = item;
    opener.setAttribute("aria-expanded", "true");
    options.hidden = false;
    options.firstElementChild.focus();
  });
  group.append(opener, options);
  parent.append(group);
  return item;
}

const trainSlots = state.consist.map((value, index) => {
  const variants = (index === 0 ? locomotives : wagons).map(([name, color, type]) => [name, vehicle(color, type)]);
  const label = index ? `Wagon ${index}` : "Lokomotywa";
  return {
    ...slot($("#consist"), `train-${index}`, label, variants[value][1], variants, (choice) => {
      state.consist[index] = choice;
      updateTrainSlots();
      status.textContent = `${label} · ${variants[choice][0]}`;
    }),
    variants, label,
  };
});

function updateTrainSlots() {
  for (const [index, {opener, options, variants, label}] of trainSlots.entries()) {
    const value = state.consist[index];
    opener.innerHTML = variants[value][1];
    opener.setAttribute("aria-label", `${label} · ${variants[value][0]}`);
    [...options.children].forEach((button, i) => button.setAttribute("aria-pressed", i === value));
  }
}

for (const [id, label, pieces, picture] of [
  ["curves", "Łuki", curves, railIcon],
  ["straights", "Tory proste", straights, railIcon],
  ["turnouts", "Zwrotnice", turnouts, turnoutIcon],
]) {
  slot($("#palette"), id, label, picture(pieces[0]),
    pieces.map((piece) => [`${piece.label} · ${piece.w} × ${piece.h}`, picture(piece)]),
    (choice, opener) => {
      state.selected = pieces[choice];
      opener.innerHTML = picture(state.selected);
      status.textContent = `${state.selected.label} · ${state.selected.w} × ${state.selected.h}. Wybierz pole.`;
    });
}

slot($("#palette"), "scenery-options", "Drzewa i dworce", sceneryIcon(sceneryOptions[0]),
  sceneryOptions.map((item) => [`${item.label} · ${item.w} × ${item.h}`, sceneryIcon(item)]),
  (choice) => {
    state.selected = sceneryOptions[choice];
    status.textContent = `${state.selected.label}. Wybierz wolne pole.`;
  });

const boardPerspective = {
  centerX: 500,
  farY: 130,
  nearY: 282,
  farWidth: 510,
  nearWidth: 876,
};

const plan = { left: 145, top: 103.9, cell: 35.5 };

const cameraSlope = boardPerspective.farWidth / boardPerspective.nearWidth;
const farTileWidth = boardPerspective.farWidth / dimensions.columns;
const cameraSin = (boardPerspective.nearY - boardPerspective.farY) * cameraSlope / dimensions.rows / farTileWidth;
const cameraCos = Math.sqrt(1 - cameraSin ** 2);

function projectDrive(x, y, height = 0) {
  const {centerX, farY, nearY, farWidth} = boardPerspective;
  // Ground and elevated vertices share the same perspective divisor.
  const depth = (y + height * cameraSin / cameraCos) / dimensions.rows;
  const scale = 1 / (1 - depth * (1 - cameraSlope));
  return [
    centerX + (x / dimensions.columns - .5) * farWidth * scale,
    farY + ((nearY - farY) * y / dimensions.rows * cameraSlope - height * farTileWidth * cameraCos) * scale,
  ];
}

const trainRenderer = createTrainRenderer(trainSurface, projectDrive,
  (_x, y, height) => y * cameraCos + height * cameraSin, 1000, 562.8);

function project(x, y, mode = state.mode) {
  if (mode === "build") return [plan.left + x * plan.cell, plan.top + y * plan.cell];
  return projectDrive(x, y);
}

function shape(x, y, w = 1, h = 1) {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
    .map(([column, row]) => project(column, row, "build"));
}

function points(vertices) {
  return vertices.map((pair) => pair.join(",")).join(" ");
}

for (let y = 0; y < dimensions.rows; y++) {
  for (let x = 0; x < dimensions.columns; x++) {
    const vertices = shape(x, y);
    node("polygon", {
      points: points(vertices), fill: (x + y) % 2 ? "#365e181f" : "#f1ff752c", stroke: "#f8ffac56",
    }, grid);
    const button = document.createElement("button");
    button.className = "cell";
    button.setAttribute("aria-label", `Pole ${x + 1}, ${y + 1}`);
    button.style.setProperty("--shape", `polygon(${vertices.map(([px, py]) => `${px / 10}% ${py / 5.628}%`).join(",")})`);
    button.tabIndex = buttons.length === 0 ? 0 : -1;
    button.addEventListener("click", () => place(x, y));
    button.addEventListener("pointerenter", () => highlight(x, y));
    button.addEventListener("focus", () => highlight(x, y));
    button.addEventListener("blur", () => preview.replaceChildren());
    button.addEventListener("keydown", (event) => {
      const shifts = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
      if (!(event.key in shifts)) return;
      event.preventDefault();
      const [dx, dy] = shifts[event.key];
      const nextX = x + dx, nextY = y + dy;
      if (nextX < 0 || nextX >= dimensions.columns || nextY < 0 || nextY >= dimensions.rows) return;
      const next = buttons[nextY * dimensions.columns + nextX];
      button.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    });
    cells.append(button);
    buttons.push(button);
  }
}
cells.addEventListener("pointerleave", () => preview.replaceChildren());

node("polygon", {
  points: points(shape(0, 0, dimensions.columns, dimensions.rows)),
  fill: "none", stroke: "#f7ffc593", "stroke-width": 1.5,
}, grid);

function layoutElements() {
  return [...state.pieces, ...state.scenery];
}

function occupant(x, y) {
  return layoutElements().find((item) => x >= item.x && y >= item.y && x < item.x + item.w && y < item.y + item.h);
}

function fits(x, y, item) {
  return x + item.w <= dimensions.columns && y + item.h <= dimensions.rows
    && !layoutElements().some((other) => x < other.x + other.w && x + item.w > other.x
      && y < other.y + other.h && y + item.h > other.y);
}

function highlight(x, y) {
  preview.replaceChildren();
  if (state.mode !== "build") return;
  const occupied = occupant(x, y);
  const item = occupied || state.selected;
  if (!item) return;
  const originX = occupied ? item.x : x;
  const originY = occupied ? item.y : y;
  const valid = !occupied && fits(x, y, item);
  node("polygon", {
    points: points(shape(originX, originY, Math.min(item.w, dimensions.columns - originX), Math.min(item.h, dimensions.rows - originY))),
    fill: valid ? "#dfff7575" : "#ff716c75", stroke: valid ? "#fcffd1" : "#fff3dd", "stroke-width": 2,
  }, preview);
}

function place(x, y) {
  closeOptions();
  const occupied = occupant(x, y);
  if (occupied) {
    const collection = occupied.kind ? state.scenery : state.pieces;
    collection.splice(collection.indexOf(occupied), 1);
    status.textContent = `Usunięto element. ${occupied.label}.`;
  } else {
    const item = state.selected;
    if (!item) return;
    if (!fits(x, y, item)) {
      status.textContent = "Element się tutaj nie mieści. Wybierz wolne pola.";
      return;
    }
    const collection = item.kind ? state.scenery : state.pieces;
    collection.push({...item, x, y});
    status.textContent = `Dodano element. ${item.label}.`;
  }
  preview.replaceChildren();
  drawLayout();
}

const trackDimensions = {
  gauge: .24,
  railWidth: .065,
  sleeperWidth: .47,
  sleeperLength: .105,
  sleeperSpacing: .23,
};

function trackSection(piece, reversed = false) {
  const [start, end] = reversed ? [piece.to, piece.from] : [piece.from, piece.to];
  const [dx, dy] = end.map((coordinate, i) => coordinate - start[i]);
  if (!piece.control) {
    const length = Math.hypot(dx, dy);
    return {
      length,
      sample: (t) => ({
        x: piece.x + start[0] + dx * t,
        y: piece.y + start[1] + dy * t,
        tx: dx / length, ty: dy / length,
      }),
    };
  }

  // The intersection of the end tangents is one corner of the radius square.
  const [cx, cy] = start.map((coordinate, i) => coordinate + end[i] - piece.control[i]);
  const [ax, ay] = [start[0] - cx, start[1] - cy];
  const [bx, by] = [end[0] - cx, end[1] - cy];
  const radius = Math.hypot(ax, ay);
  return {
    length: radius * Math.PI / 2,
    sample(t) {
      const angle = t * Math.PI / 2;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      return {
        x: piece.x + cx + ax * cos + bx * sin,
        y: piece.y + cy + ay * cos + by * sin,
        tx: (-ax * sin + bx * cos) / radius,
        ty: (-ay * sin + by * cos) / radius,
      };
    },
  };
}

function turnoutSection(piece, branch) {
  return trackSection({
    x: piece.x, y: piece.y, from: piece.common,
    to: branch ? piece.branch : piece.straight, control: branch ? piece.control : null,
  });
}

function turnoutSections(piece) {
  return [turnoutSection(piece, false), turnoutSection(piece, true)];
}

function trackOffset({x, y, tx, ty}, across, along = 0) {
  return [x - across * ty + along * tx, y + across * tx + along * ty];
}

function projectedPolygon(parent, vertices, fill) {
  return node("polygon", {
    points: points(vertices.map(([x, y]) => project(x, y))), fill,
  }, parent);
}

function drawTrackSection(section, sleepers, rails, skipSleeper = () => false) {
  const {gauge, railWidth, sleeperWidth, sleeperLength, sleeperSpacing} = trackDimensions;
  const count = Math.round(section.length / sleeperSpacing);
  const halfWidth = sleeperWidth / 2, halfLength = sleeperLength / 2;
  for (let i = 0; i < count; i++) {
    const frame = section.sample((i + .5) / count);
    if (skipSleeper(frame)) continue;
    projectedPolygon(sleepers, [
      trackOffset(frame, -halfWidth, -halfLength), trackOffset(frame, halfWidth, -halfLength),
      trackOffset(frame, halfWidth, halfLength), trackOffset(frame, -halfWidth, halfLength),
    ], "#895426");
  }

  const steps = Math.ceil(section.length / .075);
  const frames = Array.from({length: steps + 1}, (_, i) => section.sample(i / steps));
  for (const center of [-gauge / 2, gauge / 2]) {
    const strip = (width) => [
      ...frames.map((frame) => trackOffset(frame, center - width / 2)),
      ...frames.map((frame) => trackOffset(frame, center + width / 2)).reverse(),
    ];
    projectedPolygon(rails, strip(railWidth), "#514d43");
    projectedPolygon(rails, strip(railWidth * .6), "#e8d9b8");
  }
}

function drawTracks() {
  tracks.replaceChildren();
  if (!state.pieces.length) return;
  const sleepers = node("g", {}, tracks);
  const rails = node("g", {}, tracks);
  for (const piece of state.pieces) {
    if (!piece.common) {
      drawTrackSection(trackSection(piece), sleepers, rails);
      continue;
    }
    const [straight, branch] = turnoutSections(piece);
    const origin = straight.sample(0);
    drawTrackSection(straight, sleepers, rails);
    drawTrackSection(branch, sleepers, rails, ({x, y}) =>
      Math.abs((x - origin.x) * origin.ty - (y - origin.y) * origin.tx) < .22);
  }
}

function drawTree(item) {
  const x = item.x + .5;
  const y = item.y + .5;
  const [px, py] = project(x, y);
  const unit = project(x + 1, y)[0] - px;
  const perspective = state.mode === "drive";
  const size = unit * (perspective ? .97 : .91);
  node("use", {
    href: `#scenery-${item.kind}-${perspective ? "side" : "top"}`,
    x: px - size / 2, y: py - size * (perspective ? .93 : .5), width: size, height: size,
  }, scenery);
}

function sampleTrackLayout() {
  return state.pieces.flatMap((piece) => (piece.common ? turnoutSections(piece) : [trackSection(piece)])
    .flatMap((section) => {
      const steps = Math.ceil(section.length / .13);
      return Array.from({length: steps + 1}, (_, i) => section.sample(i / steps));
    }));
}

function trackEdges(item, nearby) {
  const vertical = item.h === 3;
  const [first, second] = vertical ? ["east", "west"] : ["north", "south"];
  const edges = new Set();
  for (const {x, y, tx, ty} of nearby) {
    const along = vertical ? y - item.y : x - item.x;
    const across = vertical ? item.x + 1 - x : y - item.y;
    const tangent = vertical ? ty : tx;
    if (along < .12 || along > 2.88 || Math.abs(tangent) < .75) continue;
    if (across >= -.88 && across < 0) edges.add(first);
    if (across > 1 && across <= 1.88) edges.add(second);
  }
  return edges;
}

function drawStation(item, nearby) {
  const {x, y, h} = item;
  const vertical = h === 3;
  const perspective = state.mode === "drive";
  const station = node("g", {"data-station-orientation": vertical ? "vertical" : "horizontal"}, scenery);
  const point = ([along, across, height = 0]) => {
    const wx = x + (vertical ? 1 - across : along);
    const wy = y + (vertical ? along : across);
    const [px, py] = project(wx, wy);
    const unit = project(wx + 1, wy)[0] - px;
    return [px, py - height * unit];
  };
  const face = (vertices, fill, attributes = {}) => node("polygon", {
    points: points(vertices.map(point)), fill, ...attributes,
  }, station);
  const rectangle = (a, b, near, far, height, fill, attributes) => face(
    [[a, near, height], [b, near, height], [b, far, height], [a, far, height]], fill, attributes);
  const line = (vertices, stroke, width) => node("polyline", {
    points: points(vertices.map(point)), fill: "none", stroke, "stroke-width": width,
  }, station);

  const base = perspective ? .055 : 0;
  const eave = perspective ? .33 : 0;
  const ridge = perspective ? .51 : 0;
  if (perspective) {
    face([[2.93, .07], [2.93, .93], [2.93, .93, base], [2.93, .07, base]], "#906547");
    face([[.07, .93], [2.93, .93], [2.93, .93, base], [.07, .93, base]], "#9a6d4b");
  }
  rectangle(.07, 2.93, .07, .93, base, "#946945");
  const deck = [[.1, .17, base], [.21, .1, base], [2.79, .1, base], [2.9, .17, base],
    [2.9, .83, base], [2.79, .9, base], [.21, .9, base], [.1, .83, base]];
  face(deck, "url(#scenery-sandstone)");
  for (let i = 1; i < 10; i++) {
    const at = .14 + i * .272;
    line([[at, .15, base], [at, .85, base]], "#986d4b80", .58);
  }
  const stationEdges = trackEdges(item, nearby);
  for (const [side, across] of (vertical ? [["east", .15], ["west", .85]] : [["north", .15], ["south", .85]])) {
    if (!stationEdges.has(side)) continue;
    rectangle(.23, 2.77, across - .033, across + .033, base, "#fffdf3", {"data-platform-edge": side});
  }

  if (perspective) {
    for (const [edge, color] of [[.33, "#bd8658"], [.67, "#e1b284"]]) {
      face([[.72, edge, base], [2.28, edge, base], [2.28, edge, eave], [.72, edge, eave]], color);
      for (const [from, to, floor, fill] of [[.93, 1.18, .16, "#4e7982"], [1.39, 1.63, base, "#775136"], [1.85, 2.09, .16, "#4e7982"]]) {
        face([[from, edge, floor], [to, edge, floor], [to, edge, .25], [from, edge, .25]], fill);
      }
    }
    for (const [end, color] of [[.72, "#a5744a"], [2.28, "#c59564"]]) {
      face([[end, .33, base], [end, .67, base], [end, .67, eave], [end, .5, ridge], [end, .33, eave]], color);
      face([[end, .43, .14], [end, .57, .14], [end, .57, .25], [end, .43, .25]], "#547f84");
    }
  }
  for (const [edge, color] of [[.27, "#d18852"], [.73, "url(#scenery-roof)"]]) {
    const roof = [[.63, edge, eave], [2.37, edge, eave], [2.37, .5, ridge], [.63, .5, ridge]];
    face(roof, color, {stroke: "#79452e", "stroke-width": .55});
    const middle = (edge + .5) / 2;
    line([[.67, middle, (eave + ridge) / 2], [2.33, middle, (eave + ridge) / 2]], "#edaa727d", .62);
  }
  line([[.64, .5, ridge], [2.36, .5, ridge]], "#f0ac70", 1.05);
}

function drawLayout() {
  $("#clear-layout").disabled = !state.pieces.length && !state.scenery.length;
  drawTracks();
  scenery.replaceChildren();
  const ordered = [...state.scenery].sort((a, b) => a.y + a.h - b.y - b.h);
  const nearby = ordered.some((item) => item.kind === "station") ? sampleTrackLayout() : [];
  for (const item of ordered) {
    if (item.kind === "station") drawStation(item, nearby);
    else drawTree(item);
  }
}

function railConnections() {
  const groups = new Map();
  const byPiece = new Map();
  const paired = new Map();
  for (const piece of state.pieces) {
    const names = piece.common ? ["common", "straight", "branch"] : ["from", "to"];
    const ports = {};
    for (const name of names) {
      const [x, y] = piece[name];
      const key = `${piece.x + x},${piece.y + y}`;
      const port = {piece, name};
      ports[name] = port;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(port);
    }
    byPiece.set(piece, ports);
  }
  for (const ports of groups.values()) {
    if (ports.length !== 2) continue;
    const [a, b] = ports;
    paired.set(a, b);
    paired.set(b, a);
  }
  return {byPiece, paired};
}

function exitPort(entry, connections, align = false) {
  const {piece, name} = entry;
  const ports = connections.byPiece.get(piece);
  if (!piece.common) return name === "from" ? ports.to : ports.from;
  if (name === "common") return piece.branchSelected ? ports.branch : ports.straight;
  if (align && Boolean(piece.branchSelected) !== (name === "branch")) {
    setTurnout(piece, name === "branch");
    status.textContent = "Zwrotnica dopasowała się do kierunku wjazdu.";
  }
  return ports.common;
}

function trackSpan(entry, exit, start = 0) {
  const piece = entry.piece;
  const reversed = entry.name === "to" || (piece.common && entry.name !== "common");
  const section = piece.common ? trackSection({
    x: piece.x, y: piece.y, from: piece.common,
    to: piece[reversed ? entry.name : exit.name],
    control: entry.name === "branch" || exit.name === "branch" ? piece.control : null,
  }, reversed) : trackSection(piece, reversed);
  return {entry, exit, start, end: start + section.length, section};
}

function findRoute(connections = railConnections()) {
  const ports = [...connections.byPiece.values()].flatMap(Object.values);
  function trace(first) {
    const visited = new Set();
    const spans = [];
    let length = 0;
    let entry = first;
    while (entry && !visited.has(entry)) {
      visited.add(entry);
      const exit = exitPort(entry, connections);
      const span = trackSpan(entry, exit, length);
      spans.push(span);
      length = span.end;
      entry = connections.paired.get(exit);
    }
    return {length, spans, closed: entry === first};
  }

  for (const port of ports) {
    const route = trace(port);
    if (route.closed) return route;
  }

  let longest = null;
  for (const port of ports) {
    if (connections.paired.has(port)) continue;
    const route = trace(port);
    if (!longest || route.length > longest.length) longest = route;
  }
  return longest || (ports.length ? trace(ports[0]) : null);
}

function setTurnout(piece, branch) {
  piece.branchSelected = branch;
  const button = turnoutButtons.get(piece);
  if (!button) return;
  const selected = branch ? "odnoga" : "na wprost";
  button.setAttribute("aria-pressed", branch);
  button.setAttribute("aria-label", `Zwrotnica, pole ${piece.x + 1}, ${piece.y + 1} · ${selected}`);
  button.title = `Zwrotnica · ${selected}`;
  const path = branch ? "M4 13h4c3 0 3-8 8-8" : "M4 13h12";
  button.innerHTML = `<span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></span>`;
}

function positionTurnoutControls() {
  if (turnoutControls.hidden) return;
  const {width, height} = turnoutControls.getBoundingClientRect();
  if (!width || !height) return;
  const occupied = [];
  const offsets = [[0,-24], [0,24], [-25,-18], [25,-18], [-25,18], [25,18], [0,-57], [0,57]];
  for (const [piece, button] of turnoutButtons) {
    const [x, y] = project(piece.x + 1, piece.y + 1);
    const anchorX = x * width / 1000, anchorY = y * height / 562.8;
    const candidates = offsets.map(([dx, dy]) => [
      Math.max(18, Math.min(width - 18, anchorX + dx)),
      Math.max(18, Math.min(height - 18, anchorY + dy)),
    ]);
    const score = ([px, py]) => occupied.reduce((nearest, [otherX, otherY]) =>
      Math.min(nearest, Math.hypot(otherX - px, otherY - py)), Infinity);
    const point = candidates.find((candidate) => score(candidate) >= 38)
      || candidates.reduce((best, candidate) => score(candidate) > score(best) ? candidate : best);
    occupied.push(point);
    button.style.left = `${point[0]}px`;
    button.style.top = `${point[1]}px`;
  }
}

function showTurnoutControls(building) {
  turnoutControls.hidden = building;
  turnoutControls.replaceChildren();
  turnoutButtons.clear();
  if (building) return;
  for (const piece of state.pieces) {
    if (!piece.common) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "turnout-control";
    turnoutControls.append(button);
    turnoutButtons.set(piece, button);
    setTurnout(piece, Boolean(piece.branchSelected));
    button.addEventListener("click", () => setTurnout(piece, !piece.branchSelected));
  }
  positionTurnoutControls();
}

function advanceAlongTrack() {
  const forward = state.direction > 0;
  let boundary = forward ? state.trail.at(-1) : state.trail[0];
  const crossed = () => forward ? state.position >= boundary.end : state.position <= boundary.start;
  while (crossed()) {
    const approaching = state.connections.paired.get(forward ? boundary.exit : boundary.entry);
    if (!approaching) {
      // Stop with the rear of the locomotive at the end of the last rail.
      const limit = forward ? boundary.end + locomotiveLength / 2 : boundary.start - locomotiveLength / 2;
      if ((state.position - limit) * state.direction < 0) return false;
      state.position = limit;
      return true;
    }
    const leaving = exitPort(approaching, state.connections, true);
    if (forward) {
      boundary = trackSpan(approaching, leaving, boundary.end);
      state.trail.push(boundary);
    } else {
      const span = trackSpan(leaving, approaching);
      span.end = boundary.start;
      span.start = span.end - span.section.length;
      state.trail.unshift(span);
      boundary = span;
    }
  }
  return false;
}

function trimTrail() {
  const tail = state.position - (state.consist.length - 1) * carSpacing * state.direction;
  const low = Math.min(tail, state.position), high = Math.max(tail, state.position);
  while (state.trail.length > 1 && state.trail[0].end < low) state.trail.shift();
  while (state.trail.length > 1 && state.trail.at(-1).start > high) state.trail.pop();
}

function stop() {
  cancelAnimationFrame(state.animation);
  state.animation = 0;
  updateDrivingLights();
}

function trailPoint(spans, distance) {
  const bounded = Math.max(spans[0].start, Math.min(distance, spans.at(-1).end));
  const {start, section} = spans.find(({end}) => bounded < end) ?? spans.at(-1);
  const frame = section.sample((bounded - start) / section.length);
  return trackOffset(frame, 0, distance - bounded);
}

function screenAxis(spans, distance) {
  const [beforeX, beforeY] = projectDrive(...trailPoint(spans, distance - .12));
  const [afterX, afterY] = projectDrive(...trailPoint(spans, distance + .12));
  const dx = afterX - beforeX;
  const dy = afterY - beforeY;
  // Near-vertical track uses screen up/down instead of small convergence differences.
  return Math.sign(Math.abs(dx) >= .2 * Math.abs(dy) ? dx : dy) || 1;
}

function startingTrack(route) {
  const offset = (state.consist.length - 1) * carSpacing + .21;
  const start = (span, direction) => ({
    span, direction, position: direction > 0 ? span.start + offset : span.end - offset,
  });
  const directionFor = (span) =>
    state.directionChoice * screenAxis([span], (span.start + span.end) / 2);
  if (route.closed) {
    const span = route.spans.find(({section}) => {
      const {tx, ty} = section.sample(.5);
      return Math.abs(tx) > .98 && Math.abs(ty) < .1;
    }) ?? route.spans[0];
    return start(span, directionFor(span));
  }

  const first = route.spans[0];
  const last = route.spans.at(-1);
  if (directionFor(first) > 0) return start(first, 1);
  if (directionFor(last) < 0) return start(last, -1);
  return start(first, -1);
}

function trainCars() {
  const direction = state.direction;
  return state.consist.map((value, index) => {
    const distance = state.position - index * carSpacing * direction;
    const [x, y] = trailPoint(state.trail, distance);
    const [frontX, frontY] = trailPoint(state.trail, distance + .14 * direction);
    const [rearX, rearY] = trailPoint(state.trail, distance - .14 * direction);
    const dx = frontX - rearX;
    const dy = frontY - rearY;
    const length = Math.hypot(dx, dy);
    const kind = (index === 0 ? locomotives : wagons)[value][2];
    return {kind, pose: {x, y, tx: dx / length, ty: dy / length}};
  });
}

function drawTrain(elapsed = 0) {
  if (state.route) trainRenderer.draw(trainCars(), elapsed, Boolean(state.animation));
}

function animateTrain() {
  if (trainFrame || !state.route || game.hidden) return;
  let previous = performance.now();
  function frame(now) {
    trainFrame = 0;
    drawTrain(Math.min(now - previous, 40) / 1000);
    previous = now;
    if (state.animation || trainModels[locomotives[state.consist[0]][2]].smoke) {
      trainFrame = requestAnimationFrame(frame);
    }
  }
  trainFrame = requestAnimationFrame(frame);
}

function stopTrainRendering() {
  cancelAnimationFrame(trainFrame);
  trainFrame = 0;
  trainRenderer.reset();
}

function setMode(mode) {
  if (state.mode === mode && !game.hidden && mode === "drive") return;
  closeOptions();
  stop();
  state.mode = mode;
  game.dataset.view = mode;
  drawSwitch(mode);
  state.selected = null;
  preview.replaceChildren();
  stopTrainRendering();
  trainSurface.hidden = true;
  state.route = null;
  state.connections = null;
  state.trail = [];
  state.endLocked = false;
  const building = mode === "build";
  grid.style.display = building ? "" : "none";
  cells.hidden = $("#palette").hidden = $("#consist").hidden = !building;
  $("#driving").hidden = building;
  $("#clear-layout").hidden = !building;
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.mode === mode);
  });
  drawLayout();
  showTurnoutControls(building);
  if (building) {
    status.textContent = "Wybierz tor z palety po prawej.";
    return;
  }
  state.connections = railConnections();
  const route = findRoute(state.connections);
  state.route = route;
  updateDrivingLights();
  status.textContent = route ? "" : "Ułóż co najmniej jeden odcinek toru, aby ruszyć.";
  if (!route) return;
  const {span, direction, position} = startingTrack(route);
  state.trail = [span];
  state.direction = direction;
  state.position = position;
  if (span.entry.piece.common) {
    setTurnout(span.entry.piece, span.entry.name === "branch" || span.exit.name === "branch");
  }
  trainSurface.hidden = false;
  trainRenderer.resize();
  drawTrain();
  animateTrain();
}

function preset(x, y, width, height) {
  const right = x + width - 2;
  const bottom = y + height - 2;
  const items = [[x, y, curves[1]], [right, y, curves[2]], [right, bottom, curves[3]], [x, bottom, curves[0]]];
  for (let col = x + 2; col < right; col += 2) {
    items.push([col, y, straights[0]], [col, bottom + 1, straights[0]]);
  }
  for (let row = y + 2; row < bottom; row += 2) {
    items.push([x, row, straights[1]], [right + 1, row, straights[1]]);
  }
  return items.map(([x, y, piece]) => ({...piece, x, y}));
}
const presets = [() => preset(3, 1, 14, 8), () => preset(1, 0, 18, 10), () => preset(5, 2, 10, 6)];

function startGame() {
  state.consist = [0, 0, 1, 2];
  updateTrainSlots();
  state.direction = 1;
  state.directionChoice = 1;
  updateDrivingLights();
  const available = presets.map((_, i) => i).filter((i) => i !== state.lastPreset);
  state.lastPreset = available[Math.floor(Math.random() * available.length)];
  state.pieces = presets[state.lastPreset]();
  state.scenery = [];
  home.hidden = true;
  game.hidden = false;
  setMode("build");
  status.textContent = "Gotowa trasa. Zmień ją albo wybierz Jedź.";
  $("[data-mode=build]").focus();
}

function updateDrivingLights() {
  const running = Boolean(state.animation);
  const drive = $("#toggle");
  drive.setAttribute("aria-pressed", running);
  drive.classList.toggle("is-lit", running);
  drive.disabled = !state.route || state.endLocked;
  if (state.endLocked) {
    drive.title = "Wróć do trybu Buduj, aby ponownie ruszyć";
  } else {
    drive.title = running ? "Zatrzymaj pociąg" : "Uruchom pociąg";
  }
  document.querySelectorAll("[data-direction]").forEach((button) => {
    const selected = Number(button.dataset.direction) === state.directionChoice;
    button.setAttribute("aria-pressed", selected);
    button.classList.toggle("is-lit", running && selected);
    button.disabled = state.endLocked;
  });
}

$("#start-game").addEventListener("click", startGame);
$("#back").innerHTML = icon('<path d="M5 19 20 7l15 12m-26-2v16h8v-9h6v9h8V17" fill="none" stroke="#612d11" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>');
$("#back").addEventListener("click", () => {
  stop();
  stopTrainRendering();
  closeOptions();
  game.hidden = true;
  home.hidden = false;
  $("#start-game").focus();
});
document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});
document.querySelectorAll("[data-direction]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!state.route || state.endLocked) return;
    state.directionChoice = Number(button.dataset.direction);
    const span = (state.consist.length - 1) * carSpacing;
    const center = state.position - span / 2 * state.direction;
    const direction = state.directionChoice * screenAxis(state.trail, center);
    if (direction !== state.direction) {
      // Keep the consist on the same portions of track when the direction changes.
      state.position -= span * state.direction;
      state.direction = direction;
      trimTrail();
      drawTrain();
    }
    if (state.animation) updateDrivingLights();
    else startDriving();
  });
});

$("#toggle").addEventListener("click", () => {
  if (state.animation) stop();
  else startDriving();
});

function startDriving() {
  if (!state.route || state.endLocked || state.animation) return;
  let previous = performance.now();
  function tick(now) {
    state.position += Math.min(now - previous, 40) * .00135 * state.direction;
    previous = now;
    if (advanceAlongTrack()) {
      state.endLocked = true;
      drawTrain();
      stop();
      status.textContent = "Koniec toru. Wróć do trybu Buduj, aby ponownie ruszyć.";
      return;
    }
    trimTrail();
    state.animation = requestAnimationFrame(tick);
  }
  state.animation = requestAnimationFrame(tick);
  updateDrivingLights();
  animateTrain();
}
function cancelPlacement() {
  state.selected = null;
  preview.replaceChildren();
  status.textContent = "Kliknij ułożony element, aby go usunąć.";
}
$("#clear-layout").addEventListener("click", () => {
  closeOptions();
  cancelPlacement();
  state.pieces = [];
  state.scenery = [];
  drawLayout();
  status.textContent = "Wyczyszczono planszę.";
  $("#palette .slot button").focus();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || game.hidden) return;
  if (state.activeSlot) {
    closeOptions(true);
  } else if (state.mode === "build" && state.selected) {
    cancelPlacement();
  } else {
    stop();
  }
});
matchMedia("(orientation: portrait)").addEventListener("change", (event) => {
  if (event.matches) {
    stop();
    stopTrainRendering();
  } else if (state.route && !game.hidden) {
    trainRenderer.resize();
    drawTrain();
    animateTrain();
  }
});

window.addEventListener("resize", () => {
  positionTurnoutControls();
  if (!trainSurface.hidden && !game.hidden) {
    trainRenderer.resize();
    drawTrain();
  }
});
