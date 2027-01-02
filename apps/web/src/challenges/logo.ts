/**
 * The logos that players make for their challenges: a drawing of the game with two colours and a background, or dots that
 * they paint, which are then cut like a woodcut. Both become the same small cells as the icons of the game.
 * In a file, a logo is a few letters, see docs/challenges.md. What a letter means must never change, because links hold it.
 */

export const INK = "#1b1420";
export const PAPER = "#f4e8cc";
/** The colours by their letter: those of the kingdoms and tags, and some between them. */
export const COLOURS = {
  a: "#e09a26", b: "#f0c64a", c: "#d9b96a", d: "#a8683a", e: "#c04a2c", f: "#d9809a", g: "#8a5a94", h: "#4a3a56",
  i: "#3d6f94", j: "#7fb4c9", k: "#3f8f86", l: "#4f8f45", m: "#a9bf5a", n: "#8f8f8a", o: PAPER, p: INK,
} as const;
export type Colour = keyof typeof COLOURS;
export const ALL_COLOURS = Object.keys(COLOURS) as Colour[];
export const ALL_BACKS = ["a", "b", "c", "d", "e", "f", "g", "h", "i"] as const;
export type Back = (typeof ALL_BACKS)[number];
/** Without a mirror, with one from left to right, or with the six of a snowflake. */
export const MIRRORS = ["1", "2", "6"] as const;
export type Mirror = (typeof MIRRORS)[number];

interface Ground {
  ground: Colour;
  back: Back;
}
/** The drawing itself is the icon of the challenge. */
export interface Print extends Ground {
  kind: "print";
  colour: Colour;
}
export interface Painting extends Ground {
  kind: "paint";
  mirror: Mirror;
  /** The letter of a colour for each dot, or a full stop where the background shows. */
  dots: string;
}
export type Logo = Print | Painting;

type Cell = readonly [q: number, r: number];
type Point = readonly [x: number, y: number];
const W = Math.sqrt(3);
const SIDES: readonly Cell[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const keyOf = (q: number, r: number) => `${q},${r}`;
/** The cells in a circle, row by row. icons/woodcut.mjs goes through them in the same order. */
function round(reach: number): Cell[] {
  const cells: Cell[] = [];
  const most = Math.ceil(reach);
  for (let r = -most; r <= most; r++) for (let q = -2 * most; q <= 2 * most; q++) if (Math.hypot(W * (q + r / 2), 1.5 * r) <= reach) cells.push([q, r]);
  return cells;
}
/** For each cell those beside it. */
function besides(cells: readonly Cell[]): number[][] {
  const at = new Map(cells.map(([q, r], i) => [keyOf(q, r), i]));
  return cells.map(([q, r]) => SIDES.flatMap(([a, b]) => at.get(keyOf(q + a, r + b)) ?? []));
}

/** The radius of a logo, in the unit of a cell. */
export const RADIUS = 36;
const CELLS = round(RADIUS);
/** The middle of each cell. */
export const SPOTS: readonly Point[] = CELLS.map(([q, r]) => [W * (q + r / 2), 1.5 * r]);
const BESIDE = besides(CELLS);

/* The same noise as in icons/woodcut.mjs, so that lines waver as if cut by hand */
const hash = (a: number, b: number, c: number) => {
  let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x: number, y: number, seed: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [smooth(x - i), smooth(y - j)];
  const mix = (a: number, b: number, t: number) => a * (1 - t) + b * t;
  return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v);
};
const waver = (x: number, y: number, size: number, seed: number) => noise(x / size + 50, y / size + 50, seed);
const fraction = (value: number) => value - Math.floor(value);
/** How far around the middle a place is, mirrored from left to right, for `count` rays in all. */
const ray = (x: number, y: number, count: number) => (Math.atan2(y, -Math.abs(x)) * count) / 2 / Math.PI;

/** What is cut into the background at a place, or null where its colour stays. */
const CUTS: Record<Back, (x: number, y: number, cell: Cell) => string | null> = {
  /** Rays, as behind the icons of the groups */
  a: (x, y) => (fraction(ray(x, y, 39) + waver(x, y, 7, 2) * 0.7) < 0.3 + Math.max(0, Math.hypot(x, y) - 16) / 130 ? INK : null),
  /** Nothing */
  b: () => null,
  /** Water */
  c: (x, y) => (fraction(y / 6.2 + Math.sin(x / 3.6) * 0.2 + waver(x, y, 9, 4) * 0.35) < 0.27 ? INK : null),
  /** Rings */
  d: (x, y) => (fraction((Math.hypot(x, y) + waver(x, y, 6, 5) * 3) / 6) < 0.27 ? INK : null),
  /** Snow, or stars */
  e: (_x, _y, [q, r]) => ((q & 1) === 0 && (r & 1) === 0 && hash(q >> 1, r >> 1, 9) < 0.2 ? PAPER : null),
  /** The sun */
  f: (x, y) => {
    const far = Math.hypot(x, y + 3);
    return far < 25 ? PAPER : far < 27 || fraction(ray(x, y + 3, 24)) < 0.34 ? INK : null;
  },
  /** Hills */
  g: (x, y) => {
    const near = y - 11 + 4 * Math.sin(x / 6 - 1);
    const far = y + 3 + 5 * Math.sin(x / 8 + 1);
    return near > 0 ? (fraction(near / 4.6) < 0.62 ? INK : null) : far > 0 && (far < 1.6 || fraction((x + y * 0.6) / 4.4) < 0.25) ? INK : null;
  },
  /** Grass */
  h: (x, y) => {
    const blade = Math.round(x / 3.4);
    const lean = x - blade * 3.4 + (y - 20) * (hash(blade, 1, 3) - 0.5) * 0.22;
    const top = 25 - 20 * hash(blade, 7, 1);
    return y > top && Math.abs(lean) < 0.5 + (y - top) * 0.05 ? INK : null;
  },
  /** Dots */
  i: (_x, _y, [q, r]) => ((q - r) % 3 === 0 && (q + 2 * r) % 6 === 0 ? INK : null),
};
const groundAt = ({ ground, back }: Ground, cell: number) => CUTS[back](...SPOTS[cell]!, CELLS[cell]!) ?? COLOURS[ground];
/** The background alone. */
export const backgroundOf = (ground: Ground): string[] => CELLS.map((_, cell) => groundAt(ground, cell));

/** The colour of each cell for a drawing in `cells`, which are two to a letter, see icons/woodcut.mjs. */
export function printed(cells: string, print: Print): string[] {
  const fill = COLOURS[print.colour];
  return CELLS.map((_, i) => {
    const two = cells.charCodeAt(i >> 1) - 65;
    const kind = i % 2 ? two % 5 : Math.floor(two / 5);
    return kind === 0 ? groundAt(print, i) : kind === 1 ? INK : kind === 2 ? PAPER : fill;
  });
}

/** How far apart the dots are that a player paints, in the unit of a cell. They are large, so that a finger meets them. */
export const DOT = 2.45;
const DOTS = round((RADIUS / DOT) * 1.02);
export const DOT_SPOTS: readonly Point[] = DOTS.map(([q, r]) => [W * (q + r / 2) * DOT, 1.5 * r * DOT]);
export const DOTS_BESIDE: readonly (readonly number[])[] = besides(DOTS);
export const EMPTY_DOTS = ".".repeat(DOTS.length);

/** The dots that get the same colour as another one, and that one itself. */
const TWINS = Object.fromEntries(MIRRORS.map((mirror) => {
  const at = new Map(DOTS.map(([q, r], i) => [keyOf(q, r), i]));
  return [mirror, DOTS.map((dot) => {
    const turns: Cell[] = [dot];
    if (mirror === "6") for (let i = 0; i < 5; i++) turns.push([-turns[i]![1], turns[i]![0] + turns[i]![1]]);
    const all = mirror === "1" ? turns : [...turns, ...turns.map(([q, r]): Cell => [-q - r, r])];
    return [...new Set(all.map(([q, r]) => at.get(keyOf(q, r))!))];
  })];
})) as Record<Mirror, number[][]>;
export const twinsOf = (dot: number, mirror: Mirror): readonly number[] => TWINS[mirror][dot]!;
/** The dots that do not follow from others. Only these are in a file. */
const OWN = Object.fromEntries(MIRRORS.map((mirror) => [mirror, DOTS.flatMap((_, i) => (Math.min(...twinsOf(i, mirror)) === i ? i : []))])) as Record<Mirror, number[]>;

/** The dots with some of them in another colour, and their mirror images too. */
export function painted(dots: string, some: Iterable<number>, colour: Colour | ".", mirror: Mirror): string {
  const next = [...dots];
  for (const dot of some) for (const twin of twinsOf(dot, mirror)) next[twin] = colour;
  return next.join("");
}
/** All dots of one colour around a dot. */
export function patchOf(dots: string, start: number): Set<number> {
  const patch = new Set([start]);
  for (const dot of patch) for (const next of DOTS_BESIDE[dot]!) if (dots[next] === dots[start]) patch.add(next);
  return patch;
}
/** What is painted already gets the images of a new mirror. */
export function mirrored(dots: string, mirror: Mirror): string {
  const next = [...dots];
  for (const dot of OWN[mirror]) {
    const twins = twinsOf(dot, mirror);
    const colour = twins.map((twin) => dots[twin]!).find((one) => one !== ".") ?? ".";
    for (const twin of twins) next[twin] = colour;
  }
  return next.join("");
}

/** The dots close to each cell, and how much they count there. */
const CLOSE = SPOTS.map(([x, y]) => DOT_SPOTS.flatMap(([a, b], dot) => {
  const far = Math.hypot(x - a, y - b) / (DOT * W);
  return far < 1.5 ? [[dot, Math.exp(-far * far / 0.4)] as const] : [];
}));
/** Dots become shapes with smooth edges and a dark seam, and lines are cut along their edges, as in the drawings of the game. */
export function carved({ dots, ...ground }: Painting): string[] {
  const kinds = CLOSE.map((close) => {
    const votes = new Map<string, number>();
    for (const [dot, weight] of close) votes.set(dots[dot]!, (votes.get(dots[dot]!) ?? 0) + weight * (dots[dot] === "." ? 0.9 : 1));
    return [...votes].reduce((best, one) => (one[1] > best[1] ? one : best))[0];
  });
  // Between two colours, the seam lies on one side only. Ink needs none.
  const seam = kinds.map((kind, i) => BESIDE[i]!.some((n) => kinds[n] !== kind && (kind === "." || (kinds[n] !== "." && kinds[n] !== "p" && kind < kinds[n]!))));
  /** How many cells it is to the edge of the shape. */
  const depth = kinds.map((kind, i) => (seam[i] || BESIDE[i]!.some((n) => kinds[n] !== kind) ? 0 : Infinity));
  let front = depth.flatMap((one, i) => (one === 0 ? i : []));
  for (let at = 1; front.length > 0; at++) {
    front = front.flatMap((i) => BESIDE[i]!.filter((n) => {
      if (depth[n] !== Infinity) return false;
      depth[n] = at;
      return true;
    }));
  }
  return kinds.map((kind, i) => {
    if (seam[i]) return INK;
    if (kind === ".") return groundAt(ground, i);
    const [x, y] = SPOTS[i]!;
    const light = (-x * 0.55 - y * 0.8) / RADIUS;
    const isCut = kind !== "o" && kind !== "p" && depth[i]! > 1 && depth[i] !== Infinity && fraction((depth[i]! * 1.5 + waver(x, y, 7, 7) * 2.4) / 4.4) < 0.24 - light * 0.16;
    return isCut ? INK : COLOURS[kind as Colour];
  });
}

/** A logo from the letters in a file, or null for one that this version of the game does not know. */
export function parseLogo(code: string | undefined): Logo | null {
  const [, colour, ground, back] = /^([a-p])([a-p])([a-i])$/.exec(code ?? "") ?? [];
  if (colour) return { kind: "print", colour: colour as Colour, ground: ground as Colour, back: back as Back };
  const [, mirror, below, cut, own] = /^([126])([a-p])([a-i])([.a-p]+)$/.exec(code ?? "") ?? [];
  if (!mirror || own!.length !== OWN[mirror as Mirror].length) return null;
  const dots = [...EMPTY_DOTS];
  OWN[mirror as Mirror].forEach((dot, i) => {
    for (const twin of twinsOf(dot, mirror as Mirror)) dots[twin] = own![i]!;
  });
  return { kind: "paint", mirror: mirror as Mirror, ground: below as Colour, back: cut as Back, dots: dots.join("") };
}
export const codeOf = (logo: Logo): string =>
  (logo.kind === "print" ? logo.colour : logo.mirror) + (logo.kind === "print" ? logo.ground + logo.back : logo.ground + logo.back + OWN[logo.mirror].map((dot) => logo.dots[dot]).join(""));

/** Painted logos to start from: a ladybird, a mushroom, a cat, a whale, a snowflake and a flower. */
export const SAMPLES = [
  "2mb.....................pp....pop....poop.....ppp....eppep....eppee...eeeeep....eeeee...eeepep...eeppe...eepep...eeee....eee................",
  "2bh...............g...gggg..ggggg..ggoogg..gggogg...gogggo...googgo...gggggg.......oo.......oo......oo......oo.....oo.....oo....oo..........",
  "2aa.....h.....hh....hhh.....hhh....hhh......hhhhh...hhhhhh....hhmhh...hhmmhh....hhmhh...hhhhhf...hhhhf...hhooo...hooo....ooo................",
  "1jc.................................oo..oo........o.o.o...........oo..iiiii.......o...iiiii.............ii........iiiiii.ii.......ioiiiiiiiii......iioiiiiiiii......iiiiiiiiiiii.....iiiiiiiiii......ooooooooo......ooooooo.................................................",
  "6he....b.f.be.ooee.oofoffeoeebbb",
  "6jb.......llbbllbbaabbabbabddddp",
];

const any = <T>(all: readonly T[]): T => all[Math.floor(Math.random() * all.length)]!;
const brightness = (colour: Colour) => [0.3, 0.59, 0.11].reduce((sum, share, i) => sum + share * Number.parseInt(COLOURS[colour].slice(1 + 2 * i, 3 + 2 * i), 16), 0);
/** Two colours that can be told apart, and a background. */
export function anyColours(): Omit<Print, "kind"> {
  const colour = any(ALL_COLOURS.slice(0, 13));
  return { colour, ground: any(ALL_COLOURS.slice(0, 13).filter((other) => Math.abs(brightness(other) - brightness(colour)) > 32)), back: any(ALL_BACKS) };
}
/** Rings of dots around the middle, which always look like a flower or a snowflake. */
export function anyFlower(): Painting {
  const { colour, ground, back } = anyColours();
  const use = [colour, any(["o", "b", "f", "j"] as const), anyColours().colour, "."] as const;
  let dots = EMPTY_DOTS;
  for (const dot of OWN["6"]) {
    const [q, r] = DOTS[dot]!;
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
    dots = painted(dots, [dot], ring < 2 ? use[1] : Math.random() < 0.35 ? any(use) : use[(ring >> 1) % use.length]!, "6");
  }
  return { kind: "paint", mirror: "6", ground, back, dots };
}
