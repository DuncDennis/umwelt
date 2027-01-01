import type { Camera } from "../world/camera";
import type { Cluster } from "./clusters";
import { LANDS, REGIONS, regionAt, type Point } from "./land";

/** The width of a badge and of a number, in pixels. */
export const BADGE = 46;
export const NUMBER = 36;
/** With more pixels per kilometre than this, states have names instead of countries, and challenges have theirs. */
const STATES_FROM = 0.52;
const TITLES_FROM = 1.1;
/** Land with a smaller radius in pixels has no name. */
const ROOM = { country: 15, state: 24 };
/** About the size of the letters, in pixels. */
const LETTER = 6.6;
const LINE = 14;
const WIDEST = 96;
/** The button in the lower right corner of the map, in pixels. */
const BUTTON = 64;

/** A name on the map. */
export interface Name extends Point {
  key: string;
  kind: "title" | "country" | "state";
  text: string;
  /** Its upper edge, its middle or its lower edge is this many pixels below that place. */
  below: number;
  edge: "top" | "middle" | "bottom";
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** How wide and tall a name is about, in pixels, if its words are put into lines. */
function sizeOf(text: string): [wide: number, tall: number] {
  const lines = [0];
  for (const word of text.split(/ |(?<=-)/)) {
    const longer = lines.at(-1)! + (lines.at(-1)! > 0 ? 1 : 0) + word.length;
    if (longer * LETTER > WIDEST && lines.at(-1)! > 0) lines.push(word.length);
    else lines[lines.length - 1] = longer;
  }
  return [Math.min(WIDEST, Math.max(...lines) * LETTER), lines.length * LINE];
}

/** The names that have room between the symbols: those of single challenges first, and then those of the land. */
export function namesOf(shown: readonly Cluster[], seen: Camera, width: number, height: number, titleOf: (challenge: number) => string, nameOf: (id: string) => string): Name[] {
  const scale = width / 2 / seen.reach;
  const at = ({ x, y }: Point) => [(x - seen.x) * scale + width / 2, (y - seen.y) * scale + height / 2] as const;
  const taken: Box[] = shown.map((cluster) => {
    const [x, y] = at(cluster);
    const half = (cluster.members.length > 1 ? NUMBER : BADGE) / 2;
    return { left: x - half, right: x + half, top: y - half, bottom: y + half };
  });
  taken.push({ left: width - BUTTON, right: width, top: height - BUTTON, bottom: height });
  const names: Name[] = [];
  /** Puts a name at the first of some places below its point that is free. */
  const put = (name: Omit<Name, "below" | "edge">, places: readonly Pick<Name, "below" | "edge">[], fits = (_below: number) => true) => {
    const [x, y] = at(name);
    const [wide, tall] = sizeOf(name.text);
    for (const { below, edge } of places) {
      const top = y + below - (edge === "top" ? 0 : edge === "middle" ? tall / 2 : tall);
      const box = { left: x - wide / 2, right: x + wide / 2, top, bottom: top + tall };
      if (box.left < 3 || box.right > width - 3 || box.top < 3 || box.bottom > height - 3 || taken.some((other) => meet(box, other)) || !fits(below)) continue;
      taken.push(box);
      names.push({ ...name, below, edge });
      return;
    }
  };
  if (scale >= TITLES_FROM) {
    for (const { x, y, members } of shown) {
      if (members.length > 1) continue;
      put({ key: `title ${members[0]}`, kind: "title", text: titleOf(members[0]!), x, y }, [{ below: BADGE / 2 + 2, edge: "top" }, { below: -BADGE / 2 - 2, edge: "bottom" }]);
    }
  }
  for (const { id, kind, size, x, y } of LANDS) {
    const alone = !LANDS.some((other) => other.id.startsWith(`${id}-`));
    if (kind === "country" ? scale >= STATES_FROM && !alone : scale < STATES_FROM) continue;
    if (Math.sqrt(size / Math.PI) * scale < ROOM[kind]) continue;
    // Beside a symbol, a name still has to be on its own land.
    put({ key: id, kind, text: nameOf(id), x, y }, [0, 28, -28, 42, -42].map((below) => ({ below, edge: "middle" })), (below) => below === 0 || (REGIONS[regionAt(x, y + below / scale)] ?? "").startsWith(id));
  }
  return names;
}
