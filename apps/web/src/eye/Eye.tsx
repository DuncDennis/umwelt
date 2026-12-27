import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import {
  ROOT, commonName, isSpecies, lineage, presentChildren, settle, shortName, speciesBelow, type AreaView,
} from "../data/country";
import { tilesOf, type Tile } from "../hex/FacetPhoto";
import { CORNERS, cellOf, keyOf, traceHex } from "../hex/grid";
import { HexIcon } from "../hex/HexShape";
import { useAtlas } from "../ui/atlas";
import { between, frame, middleOf, type Camera } from "./camera";
import type { Layout } from "./layout";
import { FOUND, glowOf, huesOf, shade } from "./light";

interface Props {
  view: AreaView;
  layout: Layout;
  /** The group that fills the eye. */
  focus: number;
  /** Unlocked taxa, as positions. */
  unlocked: ReadonlySet<number>;
  /** Found species at or below each taxon. */
  found: ReadonlyMap<number, number>;
  /** How finely the player sees a species. */
  rings: number;
  onFocus: (taxon: number) => void;
  /** Opens a branch of the focus: zooms in, or shows a card. */
  onOpen: (taxon: number) => void;
}

const GROUND = "#190b26";
const ZOOM_MS = 620;
const WAVE_MS = 1100;
/** Hexagons with corners at least this many pixels from the middle show the picture of their species. */
const PICTURE_FROM = 11;
/** And from here on also its name. */
const NAME_FROM = 34;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const density = () => Math.min(3, devicePixelRatio || 1);

/** A finished drawing of one part of the map. */
interface Shot {
  canvas: HTMLCanvasElement;
  camera: Camera;
  glow: Uint8Array;
}

interface Label {
  taxon: number;
  /** Position in the eye, as a share of its width from the middle. */
  x: number;
  y: number;
  /** Radius of the area in pixels. */
  size: number;
}

/** The tree of life as an insect's eye. Every hexagon is one species, and every group is one connected area. */
export function Eye({ view, layout, focus, unlocked, found, rings, onFocus, onOpen }: Props) {
  const { country, photos, language, t } = useAtlas();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const shown = useRef<Shot | null>(null);
  const running = useRef(0);
  const pupil = useRef<readonly [number, number]>([-0.12, -0.17]);
  const pictures = useRef(new Map<string, Tile[] | null>());
  const [loaded, setLoaded] = useState(0);

  const hues = useMemo(() => huesOf(country, view), [country, view]);
  const glow = useMemo(() => glowOf(country, unlocked), [country, unlocked]);

  /** The branches of the focus and their cells. */
  const scene = useMemo(() => {
    const branch = new Int32Array(layout.cells.length).fill(-1);
    const twig = new Int32Array(layout.cells.length).fill(-1);
    const children = presentChildren(country, view, focus);
    const areas = children.map((child) => {
      const area = speciesBelow(country, view, child).map((species) => layout.cellOf[species]!);
      for (const cell of area) branch[cell] = child;
      const inner = settle(country, view, child);
      if (!isSpecies(country, inner)) {
        for (const grandchild of presentChildren(country, view, inner)) {
          for (const species of speciesBelow(country, view, grandchild)) twig[layout.cellOf[species]!] = grandchild;
        }
      }
      return { taxon: child, area, middle: middleOf(layout, area) };
    });
    const camera = focus === ROOT
      ? { x: 0, y: 0, reach: layout.radius * 1.03 }
      : frame(layout, areas.flatMap(({ area }) => area));
    const single = children.every((child) => isSpecies(country, child));
    return { branch, twig, single, areas, camera };
  }, [country, view, layout, focus]);

  useLayoutEffect(() => {
    const target = canvas.current!;
    const resized = new ResizeObserver(() => setWidth(target.clientWidth));
    resized.observe(target);
    setWidth(target.clientWidth);
    return () => resized.disconnect();
  }, []);

  useEffect(() => {
    if (width === 0) return;
    const { camera, branch, twig, single } = scene;
    const target = canvas.current!;
    const side = Math.round(width * density());
    if (target.width !== side) target.width = target.height = side;
    const pixels = width / 2 / camera.reach;

    const wanted = pixels >= PICTURE_FROM ? Math.max(3, Math.min(rings, Math.round(pixels / 2.6))) : 0;
    const pictureOf = (species: number) => {
      if (wanted === 0) return null;
      const key = `${species}/${wanted}`;
      if (!pictures.current.has(key)) {
        pictures.current.set(key, null);
        tilesOf(country, photos, species, wanted).then(
          (tiles) => {
            pictures.current.set(key, tiles);
            setLoaded((count) => count + 1);
          },
          () => {},
        );
      }
      return pictures.current.get(key) ?? null;
    };

    const next: Shot = { canvas: document.createElement("canvas"), camera, glow };
    next.canvas.width = next.canvas.height = side;
    drawMap(next.canvas.getContext("2d")!, { layout, camera, pixels, glow, hues, branch, twig, single, pictureOf });

    const last = shown.current;
    shown.current = next;
    const same = last !== null && last.camera.x === camera.x && last.camera.y === camera.y && last.camera.reach === camera.reach;
    const fresh = same ? layout.speciesAt.findIndex((species) => glow[species] === FOUND && last.glow[species] !== FOUND) : -1;
    const length = last === null || calm() ? 0 : !same ? ZOOM_MS : fresh >= 0 ? WAVE_MS : 0;
    const context = target.getContext("2d")!;

    /** Draws a finished part of the map as seen from another camera. */
    const place = (shot: Shot, from: Camera) => {
      const scale = side / 2 / from.reach;
      const half = shot.camera.reach * scale;
      const [x, y] = [side / 2 + (shot.camera.x - from.x) * scale, side / 2 + (shot.camera.y - from.y) * scale];
      context.drawImage(shot.canvas, x - half, y - half, 2 * half, 2 * half);
    };

    const draw = (time: number) => {
      const done = length === 0 ? 1 : Math.min(1, time / length);
      context.globalAlpha = 1;
      context.clearRect(0, 0, side, side);
      context.save();
      context.beginPath();
      context.arc(side / 2, side / 2, side / 2, 0, 7);
      context.fillStyle = GROUND;
      context.fill();
      context.clip();
      if (done === 1) {
        place(next, camera);
      } else if (!same) {
        const t = ease(done);
        const now = between(last!.camera, camera, t);
        // The wider drawing stays underneath, so that nothing is missing at the edge.
        const inward = camera.reach < last!.camera.reach;
        place(inward ? last! : next, now);
        context.globalAlpha = inward ? t : 1 - t;
        place(inward ? next : last!, now);
      } else {
        // The light of a new find spreads from its hexagon.
        place(last!, camera);
        const { x, y } = layout.cells[fresh]!;
        const scale = side / 2 / camera.reach;
        context.beginPath();
        context.arc(side / 2 + (x - camera.x) * scale, side / 2 + (y - camera.y) * scale, done ** 1.6 * side * 1.05, 0, 7);
        context.clip();
        place(next, camera);
      }
      // Real compound eyes show a dark spot that follows the onlooker. This one does too.
      context.globalAlpha = 1;
      const [px, py] = [side * (0.5 + pupil.current[0]), side * (0.5 + pupil.current[1])];
      const spot = context.createRadialGradient(px, py, 0, px, py, side * 0.16);
      spot.addColorStop(0, "#190b2670");
      spot.addColorStop(1, "#190b2600");
      context.fillStyle = spot;
      context.fillRect(0, 0, side, side);
      context.restore();
      return done < 1;
    };

    let started = 0;
    const loop = (now: number) => {
      started ||= now;
      running.current = draw(now - started) ? requestAnimationFrame(loop) : 0;
    };
    cancelAnimationFrame(running.current);
    running.current = requestAnimationFrame(loop);
    const follow = (event: PointerEvent) => {
      if (calm()) return;
      const box = target.getBoundingClientRect();
      pupil.current = [(event.clientX - box.left) / box.width - 0.5, (event.clientY - box.top) / box.height - 0.5];
      if (running.current === 0) running.current = requestAnimationFrame(() => {
        running.current = 0;
        draw(Infinity);
      });
    };
    target.addEventListener("pointermove", follow);
    return () => {
      cancelAnimationFrame(running.current);
      running.current = 0;
      target.removeEventListener("pointermove", follow);
    };
  }, [country, photos, layout, scene, glow, hues, width, rings, loaded]);

  const labels = useMemo(() => {
    const scale = width / 2 / scene.camera.reach;
    const all = scene.areas.map(({ taxon, area, middle }): Label => {
      const size = Math.sqrt((area.length * 2.6) / Math.PI) * scale;
      const { x, y } = layout.cells[size < 25 || scene.single ? middle : clearSpot(layout, area, middle, glow, scene.camera, scale)]!;
      return { taxon, x: (x - scene.camera.x) / (2 * scene.camera.reach), y: (y - scene.camera.y) / (2 * scene.camera.reach), size };
    });
    // Species have equal hexagons with room for a name each. Groups differ in size, and the largest go first.
    if (scene.single) return all.filter(({ size }) => size >= NAME_FROM);
    return withoutOverlap(all.filter(({ size }) => size >= 25), width);
  }, [country, layout, scene, glow, width]);

  const click = (event: MouseEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    const { x, y, reach } = scene.camera;
    const scale = (2 * reach) / box.width;
    const { q, r } = cellOf(x + (event.clientX - box.left - box.width / 2) * scale, y + (event.clientY - box.top - box.height / 2) * scale);
    const cell = layout.at.get(keyOf(q, r));
    if (cell === undefined) return;
    if (scene.branch[cell]! >= 0) return onOpen(scene.branch[cell]!);
    // Outside the group: back out to the smallest group that holds both.
    const path = new Set(lineage(country, layout.speciesAt[cell]!));
    onFocus(lineage(country, focus).findLast((taxon) => path.has(taxon)) ?? ROOT);
  };

  return (
    <div className="eye">
      <canvas ref={canvas} onClick={click} />
      <div className="eye-labels" key={focus} aria-hidden="true">
        {labels.map(({ taxon, x, y, size }) => {
          const known = unlocked.has(taxon);
          const species = isSpecies(country, taxon);
          const style = { left: `${50 + x * 100}%`, top: `${50 + y * 100}%`, "--size": `${size}px` } as CSSProperties;
          return (
            <div key={taxon} className={`${known ? "known" : "locked"} ${species ? "species" : ""}`} style={style}>
              {!species && <HexIcon taxon={taxon} rows={size > 45 ? 17 : 15} />}
              {known && <b>{shortName(commonName(country, taxon, language), language)}</b>}
              {known && !species && <small>{t.outOf(found.get(taxon) ?? 0, view.species[taxon]!)}</small>}
              {!known && <i>?</i>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Half the width and height of a usual label, in pixels. */
const LABEL = [52, 38] as const;

/** The cell for a label: close to the middle of the area, but off the finds and off the border. */
function clearSpot(
  { cells, speciesAt, at }: Layout,
  area: readonly number[],
  middle: number,
  glow: Uint8Array,
  camera: Camera,
  scale: number,
): number {
  const [wide, high] = [LABEL[0] / scale, LABEL[1] / scale];
  const inside = new Set(area);
  const finds = area.filter((cell) => glow[speciesAt[cell]!] === FOUND).map((cell) => cells[cell]!);
  const cost = (cell: number) => {
    const { x, y } = cells[cell]!;
    const covered = finds.filter((find) => Math.abs(find.x - x) < wide && Math.abs(find.y - y) < high).length;
    let price = covered * 35;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const [cx, cy] = [x + dx * wide, y + dy * high];
      const corner = cellOf(cx, cy);
      // A name that crosses a border is a small flaw, but one that is cut off at the edge of the eye is useless.
      if (Math.hypot(cx - camera.x, cy - camera.y) > camera.reach) price += 400;
      else if (!inside.has(at.get(keyOf(corner.q, corner.r)) ?? -1)) price += 70;
    }
    return Math.hypot(x - cells[middle]!.x, y - cells[middle]!.y) * scale + price;
  };
  const step = Math.ceil(area.length / 200);
  let best = middle;
  let least = cost(middle);
  for (let i = 0; i < area.length; i += step) {
    const price = cost(area[i]!);
    if (price < least) [best, least] = [area[i]!, price];
  }
  return best;
}

/** Keeps the labels of the largest areas and drops those that would cover them. */
function withoutOverlap(labels: Label[], width: number): Label[] {
  const kept: Label[] = [];
  for (const label of labels.sort((a, b) => b.size - a.size)) {
    const free = kept.every(({ x, y, size }) => {
      const room = Math.min(48, size) + Math.min(48, label.size);
      return Math.abs(x - label.x) * width > room || Math.abs(y - label.y) * width > Math.min(56, room);
    });
    if (free) kept.push(label);
  }
  return kept;
}

interface Scene {
  layout: Layout;
  camera: Camera;
  /** Pixels per unit of the map. */
  pixels: number;
  glow: Uint8Array;
  hues: Float32Array;
  /** The branch of the focus that each cell belongs to, or -1 outside the focus. */
  branch: Int32Array;
  /** The next smaller group of each cell. */
  twig: Int32Array;
  /** Whether all branches are species. */
  single: boolean;
  pictureOf: (species: number) => Tile[] | null;
}

function drawMap(
  context: CanvasRenderingContext2D,
  { layout: { cells, speciesAt, beside }, camera, pixels, glow, hues, branch, twig, single, pictureOf }: Scene,
) {
  const side = context.canvas.width;
  const visible: number[] = [];
  cells.forEach(({ x, y }, i) => {
    if (Math.hypot(x - camera.x, y - camera.y) <= camera.reach + 1) visible.push(i);
  });
  context.fillStyle = GROUND;
  context.fillRect(0, 0, side, side);
  context.translate(side / 2, side / 2);
  context.scale(side / 2 / camera.reach, side / 2 / camera.reach);
  context.translate(-camera.x, -camera.y);

  // Cells of one colour are filled together, which is what makes 21,000 of them fast.
  const batches = new Map<string, { style: string; shine: string; cells: number[] }>();
  for (const cell of visible) {
    const species = speciesAt[cell]!;
    const hue = Math.round(hues[species]! / 4) * 4;
    const lift = (((cell * 7919) % 3) - 1) * 0.012 - (branch[cell]! < 0 ? 0.15 : 0);
    const key = `${glow[species]}/${hue}/${lift}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { style: shade(glow[species]!, hue, lift), shine: shade(glow[species]!, hue, lift + 0.05), cells: [] };
      batches.set(key, batch);
    }
    batch.cells.push(cell);
  }
  const fill = (style: string, batch: readonly number[], size: number, shift = 0) => {
    context.beginPath();
    for (const cell of batch) traceHex(context, cells[cell]!.x - shift * 0.75, cells[cell]!.y - shift, size);
    context.fillStyle = style;
    context.fill();
  };
  for (const { style, shine, cells: batch } of batches.values()) {
    fill(style, batch, pixels < 3 ? 0.9 : 0.93);
    if (pixels >= 5) fill(shine, batch, 0.4, 0.26);
  }

  const outline = (group: Int32Array, width: number) => {
    context.beginPath();
    for (const cell of visible) {
      for (let i = 0; i < 6; i++) {
        const other = beside[cell * 6 + i]!;
        if (group[cell]! < 0 || (other >= 0 && (group[other] === group[cell] || (group[other]! >= 0 && other < cell)))) continue;
        const [a, b] = [CORNERS[i]!, CORNERS[(i + 1) % 6]!];
        context.moveTo(cells[cell]!.x + a[0], cells[cell]!.y + a[1]);
        context.lineTo(cells[cell]!.x + b[0], cells[cell]!.y + b[1]);
      }
    }
    context.strokeStyle = GROUND;
    context.lineWidth = width;
    context.lineCap = "round";
    context.stroke();
  };
  outline(twig, Math.max(0.9 / pixels, 0.16));
  // Single species need no border between them, only one around their group.
  outline(branch, single ? 0.16 : Math.max(2.4 / pixels, 0.42));
  outline(branch.map((group) => Math.min(group, 0)), Math.max(2.4 / pixels, 0.42));

  // Finds come last. From afar they are drawn a little larger, or they would be too small to see.
  for (const cell of visible) {
    const species = speciesAt[cell]!;
    if (glow[species] !== FOUND) continue;
    const { x, y } = cells[cell]!;
    const tiles = pictureOf(species);
    if (!tiles) {
      if (pixels < 3) fill(shade(FOUND, hues[species]!, branch[cell]! < 0 ? -0.2 : 0), [cell], 2.7 / pixels);
      continue;
    }
    fill(GROUND, [cell], 0.97);
    const size = 0.9;
    const rings = (Math.sqrt(12 * tiles.length - 3) - 3) / 6;
    context.globalAlpha = branch[cell]! < 0 ? 0.35 : 1;
    for (const tile of tiles) {
      const reach = (size / (Math.sqrt(3) * (rings + 0.5))) * 1.02;
      context.beginPath();
      CORNERS.forEach(([dx, dy], i) => {
        const [px, py] = [x + tile.x * size - dy * reach, y + tile.y * size + dx * reach];
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.fillStyle = tile.ink;
      context.fill();
    }
    context.globalAlpha = 1;
  }
}
