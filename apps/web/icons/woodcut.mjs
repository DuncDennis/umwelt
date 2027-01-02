/**
 * Prints the drawings in icons/woodcut as woodcuts made of hexagons: ink, paper and one colour per kingdom.
 * Run it after changing a drawing or woodcut.json:
 *   npm run woodcuts -w @umwelt/web
 * Names of groups after `--`, as in `-- Aves Mammalia`, print only those, which is quick while drawing.
 * The name `logo` prints the logo and the app icons.
 * The name `tags` prints the icons of the tags, whose drawings are in icons/woodcut/tags.
 * The name `logos` cuts all drawings for the logos that players make, see logos below.
 * It writes the icons of the groups and the lock to src/hex/woodcuts, those of the tags to src/tags/icons, the app icons
 * to public, the logo to art and the cells for the logos of players to src/challenges/prints.json.
 *
 * A drawing is flat. Its colours only name the surfaces, see SURFACES.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { Resvg } from "@resvg/resvg-js";

const here = new URL(".", import.meta.url);
const only = process.argv.slice(2);
const { groups, logo, tags } = JSON.parse(readFileSync(new URL("woodcut.json", here), "utf8"));

const INK = "#1b1420";
const PAPER = "#f4e8cc";
const COLOURS = { animals: "#e09a26", plants: "#4f8f45", fungi: "#c04a2c", locked: "#8f8f8a" };
/** In place of the colour in the dark prints: close to the ink, but the drawing stays readable. */
const DARK = "#3a2e44";

const SURFACES = {
  "#c98b3c": "body", "#7a4a24": "dark", "#f3e2bd": "light", "#ffd23a": "eye", "#1b1026": "black",
  // A hole: the ground shows through.
  "#000001": "",
  "#d23a1c": "coloured", "#8a5a35": "light", "#ffffff": "light", "#3f9a4c": "leaf", "#9a6fae": "feather",
};
/** How much of a surface is cut into lines, from 0 for plain paper to 1 for ink. */
const LINES = { body: 0.3, feather: 0.36, coloured: 0.2, leaf: 0.26 };

/** Rows of cells above the middle of a print. */
const HALF = 27;
const W = Math.sqrt(3);
const NEIGHBOURS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

const hash = (a, b, c) => {
  let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise from 0 to 1, so that the lines waver as if cut by hand. */
const noise = (x, y, seed) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  const mix = (a, b, t) => a * (1 - t) + b * t;
  return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v);
};
const fraction = (value) => value - Math.floor(value);

const drawings = new Map();
/** A drawing for all of its prints. */
function read(name, scale) {
  if (!drawings.has(name)) drawings.set(name, trace(name, scale));
  return drawings.get(name);
}

/** Pixels of a drawing by surface, with the distance to the edge of the surface and to the drawing. */
function trace(name, scale) {
  const svg = readFileSync(new URL(`woodcut/${name}.svg`, here), "utf8").replace("<svg ", '<svg shape-rendering="crispEdges" ');
  const image = new Resvg(svg, { fitTo: { mode: "zoom", value: scale } }).render();
  const { width, height, pixels } = image;
  const surface = new Array(width * height).fill("");
  for (let i = 0; i < surface.length; i++) {
    if (pixels[i * 4 + 3] < 128) continue;
    const colour = `#${[0, 1, 2].map((k) => pixels[i * 4 + k].toString(16).padStart(2, "0")).join("")}`;
    surface[i] = SURFACES[colour] ?? surface[i - 1] ?? "";
  }
  const edge = distances(width, height, (i, x, y) =>
    (x > 0 && surface[i - 1] !== surface[i]) || (y > 0 && surface[i - width] !== surface[i]) ||
    (x < width - 1 && surface[i + 1] !== surface[i]) || (y < height - 1 && surface[i + width] !== surface[i]));
  const away = distances(width, height, (i) => surface[i] !== "");
  let same = 0;
  for (let i = 0; i < surface.length; i++) {
    const x = i % width;
    // The drawing has its middle at 50 in a box that starts at -6 and is 112 wide.
    if (surface[i] === surface[i - x + (width - 1 - x)]) same += 1;
  }
  return { width, height, scale, surface, edge, away, symmetrical: same > surface.length * 0.97 };
}

function distances(width, height, starts) {
  const far = new Float32Array(width * height).fill(1e6);
  for (let i = 0; i < far.length; i++) if (starts(i, i % width, Math.floor(i / width))) far[i] = 0;
  const pull = (i, x, y, dx, dy, step) => {
    if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) return;
    const next = far[i + dy * width + dx] + step;
    if (next < far[i]) far[i] = next;
  };
  for (let i = 0; i < far.length; i++) {
    const [x, y] = [i % width, Math.floor(i / width)];
    pull(i, x, y, -1, 0, 1); pull(i, x, y, 0, -1, 1); pull(i, x, y, -1, -1, Math.SQRT2); pull(i, x, y, 1, -1, Math.SQRT2);
  }
  for (let i = far.length - 1; i >= 0; i--) {
    const [x, y] = [i % width, Math.floor(i / width)];
    pull(i, x, y, 1, 0, 1); pull(i, x, y, 0, 1, 1); pull(i, x, y, 1, 1, Math.SQRT2); pull(i, x, y, -1, 1, Math.SQRT2);
  }
  return far;
}

/** The surface that covers most of a cell, and a pixel in it. `at` finds the pixel for a place. */
function covering(art, at, x, y) {
  const votes = new Map();
  for (let k = 0; k < 19; k++) {
    const [turn, reach] = [k * 2.4, 0.85 * Math.sqrt(k / 19)];
    const i = at(x + reach * Math.cos(turn), y + reach * Math.sin(turn));
    const kind = i < 0 ? "" : art.surface[i];
    const vote = votes.get(kind) ?? { count: 0, i };
    vote.count += 1;
    votes.set(kind, vote);
  }
  const [kind, { i }] = [...votes].sort((a, b) => b[1].count - a[1].count)[0];
  return [kind, i];
}

/** How a cell of the figure is cut: as ink, as paper, or as the colour of its surface, which is "fill" or "body". X and Y are in units of the drawing, in which a cell is as large as `dot`. */
function carve(art, kind, i, X, Y, dot) {
  const inner = art.edge[i] / art.scale;
  if (kind === "black") return INK;
  if (kind === "dark") return inner > dot && fraction((X + 2 * Y + 200) / 5) < 0.32 ? PAPER : INK;
  if (kind === "eye") return PAPER;
  if (kind === "light") return PAPER;
  const light = (-X * 0.55 - Y * 0.8) / 60;
  const line = fraction((inner + noise(X / 12 + 50, Y / 12 + 50, 7) * 2) / 4.2);
  return inner > 1.6 * dot && line < LINES[kind] - light * 0.28 ? INK : kind === "coloured" || kind === "leaf" ? "fill" : "body";
}

/** One hexagon with a print, as cells [q, r, colour] around its middle. */
function print(name, colour, { size = 0.76, lift = 0, plain = false } = {}) {
  const radius = 1.5 * HALF + 1.2;
  const inside = (q, r) => {
    const [x, y] = [Math.abs(W * (q + r / 2)), Math.abs(1.5 * r)];
    return x <= (radius * W) / 2 && y <= radius - x / W;
  };
  const cells = [];
  for (let r = -HALF; r <= HALF; r++) for (let q = -2 * HALF; q <= 2 * HALF; q++) if (inside(q, r)) cells.push([q, r]);
  // The rim: rings of cells from the outside in.
  const ring = new Map();
  let front = cells.filter(([q, r]) => NEIGHBOURS.some(([a, b]) => !inside(q + a, r + b)));
  for (let depth = 0; front.length > 0; depth++) {
    for (const [q, r] of front) ring.set(`${q},${r}`, depth);
    const next = new Map();
    for (const [q, r] of front) for (const [a, b] of NEIGHBOURS) {
      const key = `${q + a},${r + b}`;
      if (inside(q + a, r + b) && !ring.has(key)) next.set(key, [q + a, r + b]);
    }
    front = [...next.values()];
  }
  const rim = [INK, PAPER, PAPER, INK];
  // One unit of the drawing in cells.
  const unit = (radius * size) / 50;
  const art = read(name, 6);
  const at = (x, y) => {
    const [u, v] = [Math.round((x / unit + 50 + 6) * art.scale), Math.round((y / unit + 50 + 10 + lift) * art.scale)];
    return u < 0 || v < 0 || u >= art.width || v >= art.height ? -1 : v * art.width + u;
  };
  const dot = 1 / unit;
  const paint = (q, r) => {
    const depth = ring.get(`${q},${r}`);
    if (depth < rim.length) return rim[depth];
    let x = W * (q + r / 2);
    const y = 1.5 * r;
    if (art.symmetrical) x = -Math.abs(x);
    const [kind, i] = covering(art, at, x, y);
    const [X, Y] = [x / unit, y / unit];
    if (kind === "") {
      // A dark seam around the figure, and rays behind it
      const away = i < 0 ? 99 : art.away[i] / art.scale;
      if (away < 1.35 * dot) return INK;
      if (plain) return colour;
      const turn = (Math.atan2(Y + 4, -Math.abs(X)) * 19.5) / Math.PI + noise(X / 9 + 50, Y / 9 + 50, 2) * 0.7;
      return fraction(turn) < 0.3 + Math.max(0, Math.hypot(X, Y + 4) - 14) / 130 ? INK : colour;
    }
    const cut = carve(art, kind, i, X, Y, dot);
    return cut === "fill" ? colour : cut === "body" ? PAPER : cut;
  };
  return cells.map(([q, r]) => [q, r, paint(q, r)]);
}

/** The radius of a logo, in the unit of a cell. */
const LOGO = 36;

/** The middle and the radius of the smallest circle around the figure, found by moving towards the farthest point again and again. */
function around(art) {
  const { width, height, surface } = art;
  const outline = [];
  for (let y = 0; y < height; y += 3) for (let x = 0; x < width; x += 3) {
    const i = y * width + x;
    const inner = x > 2 && y > 2 && x < width - 3 && y < height - 3 && surface[i - 3] && surface[i + 3] && surface[i - 3 * width] && surface[i + 3 * width];
    if (surface[i] && !inner) outline.push([x, y]);
  }
  let [x, y, far] = [width / 2, height / 2, 0];
  for (let step = 2; step < 300; step++) {
    let farthest = [x, y];
    far = 0;
    for (const [u, v] of outline) {
      const reach = Math.hypot(u - x, v - y);
      if (reach > far) [far, farthest] = [reach, [u, v]];
    }
    if (!art.symmetrical) x += (farthest[0] - x) / step;
    y += (farthest[1] - y) / step;
  }
  return [x, y, far];
}

/** The cells of a drawing in a circle. */
function forLogo(art, cells) {
  const [middle, centre, far] = around(art);
  // One unit of the drawing in cells. A dark seam still fits around the figure.
  const unit = Math.min(1, ((LOGO - 2.2) * art.scale) / far);
  const at = (x, y) => {
    const [u, v] = [Math.round(middle + (x / unit) * art.scale), Math.round(centre + (y / unit) * art.scale)];
    return u < 0 || v < 0 || u >= art.width || v >= art.height ? -1 : v * art.width + u;
  };
  const dot = 1 / unit;
  return cells.map(([q, r]) => {
    const [x, y] = [W * (q + r / 2), 1.5 * r];
    const [kind, i] = covering(art, at, art.symmetrical ? -Math.abs(x) : x, y);
    if (kind === "") return i >= 0 && art.away[i] / art.scale < 1.35 * dot ? 1 : 0;
    const cut = carve(art, kind, i, (art.symmetrical ? -Math.abs(x) : x) / unit, y / unit, dot);
    return { [INK]: 1, [PAPER]: 2, fill: 3, body: 4 }[cut];
  });
}

/** Cells as an SVG. The box is in units of a cell, with 0, 0 in the middle. */
function draw(cells, [left, top, width, height], ground) {
  const byColour = new Map();
  for (const [q, r, colour] of cells) {
    const [x, y] = [W * (q + r / 2), 1.5 * r];
    const corners = [0, 1, 2, 3, 4, 5].map((i) => {
      const angle = (Math.PI / 3) * i - Math.PI / 6;
      return `${(x + 1.03 * Math.cos(angle)).toFixed(2)} ${(y + 1.03 * Math.sin(angle)).toFixed(2)}`;
    });
    byColour.set(colour, `${byColour.get(colour) ?? ""}M${corners.join("L")}Z`);
  }
  const paths = [...byColour].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join("");
  const back = ground ? `<path fill="${ground}" d="M${left} ${top}h${width}v${height}h${-width}Z"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[left, top, width, height].join(" ")}">${back}${paths}</svg>`;
}

/**
 * A picture as a PNG with a table of its colours, which takes about a quarter of the space of a full one.
 * A print has four colours, and mixtures of them along the edges. Mixtures that are alike become one.
 * The table has room for 256. A small picture of fine cells has more mixtures, and `step` then rises until they fit.
 */
function png({ width, height, pixels }, step = 17) {
  const mixtures = new Map();
  const places = Array.from({ length: width * height }, (_, i) => {
    const [r, g, b, a] = pixels.subarray(i * 4, i * 4 + 4);
    // Colours come multiplied by their alpha.
    const colour = a === 0 ? [0, 0, 0, 0] : [...[r, g, b].map((v) => Math.min(255, Math.round((v * 255) / a))), a];
    const key = colour.map((v) => Math.round(v / step)).join();
    const alike = mixtures.get(key) ?? mixtures.set(key, new Map()).get(key);
    alike.set(colour.join(), (alike.get(colour.join()) ?? 0) + 1);
    return key;
  });
  if (mixtures.size > 256) return png({ width, height, pixels }, step + 4);
  // The most frequent of the colours that are alike, so that the four of the print stay exact
  const colours = [...mixtures.values()].map((alike) => [...alike].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number));
  const index = new Map([...mixtures.keys()].map((key, i) => [key, i]));
  const rows = Buffer.alloc((width + 1) * height);
  places.forEach((key, i) => (rows[Math.floor(i / width) * (width + 1) + 1 + (i % width)] = index.get(key)));
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head),
    chunk("PLTE", Buffer.from(colours.flatMap((colour) => colour.slice(0, 3)))),
    chunk("tRNS", Buffer.from(colours.map((colour) => colour[3]))),
    chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

const save = (url, svg, width) => writeFileSync(url, png(new Resvg(svg, { fitTo: { mode: "width", value: width } }).render()));

const folder = new URL("../src/hex/woodcuts/", here);
if (only.length === 0) rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
for (const [group, { drawing, kingdom, ...options }] of Object.entries(groups)) {
  if (only.length > 0 && !only.includes(group)) continue;
  const prints = [["", COLOURS[kingdom]]];
  // The level bar shows the groups that were passed in black.
  if (kingdom !== "locked") prints.push(["-dark", DARK]);
  const reach = 1.5 * HALF + 2.2;
  const box = [-reach * 0.88, -reach, reach * 1.76, reach * 2];
  for (const [suffix, colour] of prints) save(new URL(`${group}${suffix}.png`, folder), draw(print(drawing, colour, options), box), 330);
}

/** The tags have no rays behind the drawing, so that they do not look like groups. The colour tells their layer. */
if (only.length === 0 || only.includes("tags")) {
  const folder = new URL("../src/tags/icons/", here);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const reach = 1.5 * HALF + 2.2;
  const box = [-reach * 0.88, -reach, reach * 1.76, reach * 2];
  for (const { colour, drawings } of Object.values(tags)) {
    for (const name of drawings) save(new URL(`${name}.png`, folder), draw(print(`tags/${name}`, colour, { size: 0.7, plain: true }), box), 200);
  }
}

/**
 * The logos that players make are round and take their colours from the player, so they are cells in place of a picture.
 * Each drawing is as large as the circle allows. Its cells go row by row, as in logo.ts, and two of them are one letter:
 * 0 is the background, 1 ink, 2 paper, 3 and 4 the colour of the figure.
 */
if (only.length === 0 || only.includes("logos")) {
  const cells = [];
  for (let r = -LOGO; r <= LOGO; r++) for (let q = -2 * LOGO; q <= 2 * LOGO; q++) if (Math.hypot(W * (q + r / 2), 1.5 * r) <= LOGO) cells.push([q, r]);
  const names = [...new Set(Object.values(groups).map(({ drawing }) => drawing))];
  const files = [...Object.values(tags).flatMap(({ drawings }) => drawings.map((name) => [name, `tags/${name}`])), ...names.map((name) => [name, name])];
  const all = files.map(([name, file]) => {
    const kinds = forLogo(trace(file, 6), cells);
    if (kinds.length % 2) kinds.push(0);
    return `${JSON.stringify(name)}: "${Array.from({ length: kinds.length / 2 }, (_, i) => String.fromCharCode(65 + kinds[2 * i] * 5 + kinds[2 * i + 1])).join("")}"`;
  });
  writeFileSync(new URL("../src/challenges/prints.json", here), `{\n${all.join(",\n")}\n}\n`);
}

if (only.length > 0 && !only.includes("logo")) process.exit();

/** The three kingdoms in three hexagons that touch: one above, two below. */
function emblem() {
  const apart = Math.ceil(1.5 * HALF + 1.2);
  const places = [[0, 0], [-apart, apart], [0, apart]];
  return logo.flatMap((group, i) => {
    const { drawing, kingdom, ...options } = groups[group];
    const [right, down] = places[i];
    return print(drawing, COLOURS[kingdom], options).map(([q, r, colour]) => [q + right, r + down, colour]);
  });
}

/** The light background of the cards, --paper in game.css. */
const LIGHT = "#edf1da";
const square = (cells, room, ground) => {
  const [xs, ys] = [cells.map(([q, r]) => W * (q + r / 2)), cells.map(([, r]) => 1.5 * r)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const side = (Math.max(right - left, bottom - top) + 2) * room;
  return draw(cells, [(left + right - side) / 2, (top + bottom - side) / 2, side, side], ground);
};
const site = new URL("../public/", here);
const cells = emblem();
save(new URL("../../../art/logo.png", here), square(cells, 1.02), 960);
save(new URL("icon-512.png", site), square(cells, 1.16, LIGHT), 512);
save(new URL("icon-192.png", site), square(cells, 1.14, LIGHT), 192);
save(new URL("apple-touch-icon.png", site), square(cells, 1.16, LIGHT), 180);
save(new URL("icon-maskable-512.png", site), square(cells, 1.5, LIGHT), 512);
save(new URL("favicon.png", site), square(cells, 1), 256);
console.log(`${Object.keys(groups).length} woodcuts and the logo`);
